import {
  createHash,
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response } from "express";
import { pool } from "@workspace/db";

const scryptAsync = promisify(scrypt);
const PIN_HASH_BYTES = 64;
const SESSION_LIFETIME_MS = 8 * 60 * 60 * 1000;
const ATTEMPT_WINDOW_SECONDS = 15 * 60;
const ATTEMPT_LOCKOUT_SECONDS = 15 * 60;
const MAX_FAILED_ATTEMPTS = 5;

export const ADMIN_SESSION_COOKIE = "admin_session";

type AttemptStatus = {
  blocked: boolean;
  retryAfterSeconds: number;
};

function getSessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

function getAttemptKeyHash(scope: string, identity: string): string | null {
  const secret = getSessionSecret();
  if (!secret) {
    return null;
  }

  return createHmac("sha256", secret)
    .update(`${scope}\0${identity}`)
    .digest("hex");
}

export async function hashPin(pin: string): Promise<string> {
  if (!/^\d{4}$/.test(pin)) {
    throw new Error("PIN must contain exactly four digits.");
  }

  const salt = randomBytes(16);
  const hash = (await scryptAsync(pin, salt, PIN_HASH_BYTES)) as Buffer;
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export async function verifyPin(
  pin: string | undefined,
  storedHash: string | null,
): Promise<boolean> {
  if (!pin || !storedHash) {
    return false;
  }

  const [algorithm, saltHex, hashHex, ...extra] = storedHash.split("$");
  if (
    algorithm !== "scrypt" ||
    !saltHex ||
    !hashHex ||
    extra.length > 0 ||
    !/^[a-f0-9]{32}$/i.test(saltHex) ||
    !/^[a-f0-9]{128}$/i.test(hashHex)
  ) {
    return false;
  }

  const expectedHash = Buffer.from(hashHex, "hex");
  const salt = Buffer.from(saltHex, "hex");
  const actualHash = (await scryptAsync(pin, salt, expectedHash.length)) as Buffer;

  return timingSafeEqual(actualHash, expectedHash);
}

export function verifyAdminPassword(candidate: string): boolean {
  const configuredPassword = process.env.ADMIN_PASSWORD;
  if (!configuredPassword) {
    return false;
  }

  const expected = createHash("sha256").update(configuredPassword).digest();
  const actual = createHash("sha256").update(candidate).digest();
  return timingSafeEqual(actual, expected);
}

export function hasRequiredSecuritySecrets(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && hasSessionSecret());
}

export function hasSessionSecret(): boolean {
  return Boolean(getSessionSecret());
}

export function setAdminSessionCookie(response: Response): void {
  const expiresAt = Date.now() + SESSION_LIFETIME_MS;
  const token = `${expiresAt}.${randomBytes(16).toString("base64url")}`;

  response.cookie(ADMIN_SESSION_COOKIE, token, {
    signed: true,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api",
    maxAge: SESSION_LIFETIME_MS,
  });
}

export function clearAdminSessionCookie(response: Response): void {
  response.clearCookie(ADMIN_SESSION_COOKIE, {
    signed: true,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api",
  });
}

export function isAdminAuthenticated(request: Request): boolean {
  const token = request.signedCookies?.[ADMIN_SESSION_COOKIE];
  if (typeof token !== "string") {
    return false;
  }

  const [expiresAtText, nonce, ...extra] = token.split(".");
  const expiresAt = Number(expiresAtText);
  return (
    extra.length === 0 &&
    Number.isSafeInteger(expiresAt) &&
    expiresAt > Date.now() &&
    expiresAt <= Date.now() + SESSION_LIFETIME_MS + 60_000 &&
    typeof nonce === "string" &&
    /^[A-Za-z0-9_-]{22}$/.test(nonce)
  );
}

export async function getAttemptStatus(
  scope: string,
  identity: string,
): Promise<AttemptStatus> {
  const keyHash = getAttemptKeyHash(scope, identity);
  if (!keyHash) {
    return { blocked: true, retryAfterSeconds: ATTEMPT_LOCKOUT_SECONDS };
  }

  const result = await pool.query<{ blocked_until: Date | null }>(
    `SELECT blocked_until
     FROM security_attempts
     WHERE scope = $1 AND key_hash = $2`,
    [scope, keyHash],
  );
  const blockedUntil = result.rows[0]?.blocked_until?.getTime() ?? 0;

  return {
    blocked: blockedUntil > Date.now(),
    retryAfterSeconds: Math.max(
      0,
      Math.ceil((blockedUntil - Date.now()) / 1000),
    ),
  };
}

export async function recordFailedAttempt(
  scope: string,
  identity: string,
): Promise<AttemptStatus> {
  const keyHash = getAttemptKeyHash(scope, identity);
  if (!keyHash) {
    return { blocked: true, retryAfterSeconds: ATTEMPT_LOCKOUT_SECONDS };
  }

  const result = await pool.query<{
    attempts: number;
    blocked_until: Date | null;
  }>(
    `INSERT INTO security_attempts
       (scope, key_hash, attempts, window_started_at, blocked_until)
     VALUES ($1, $2, 1, NOW(), NULL)
     ON CONFLICT (scope, key_hash) DO UPDATE SET
       attempts = CASE
         WHEN security_attempts.window_started_at
           <= NOW() - ($3::int * INTERVAL '1 second')
         THEN 1
         ELSE security_attempts.attempts + 1
       END,
       window_started_at = CASE
         WHEN security_attempts.window_started_at
           <= NOW() - ($3::int * INTERVAL '1 second')
         THEN NOW()
         ELSE security_attempts.window_started_at
       END,
       blocked_until = CASE
         WHEN security_attempts.window_started_at
           <= NOW() - ($3::int * INTERVAL '1 second')
         THEN NULL
         WHEN security_attempts.attempts + 1 >= $4
         THEN NOW() + ($5::int * INTERVAL '1 second')
         ELSE security_attempts.blocked_until
       END
     RETURNING attempts, blocked_until`,
    [
      scope,
      keyHash,
      ATTEMPT_WINDOW_SECONDS,
      MAX_FAILED_ATTEMPTS,
      ATTEMPT_LOCKOUT_SECONDS,
    ],
  );
  const row = result.rows[0];
  const blockedUntil = row?.blocked_until?.getTime() ?? 0;

  return {
    blocked: (row?.attempts ?? 0) >= MAX_FAILED_ATTEMPTS,
    retryAfterSeconds: Math.max(
      0,
      Math.ceil((blockedUntil - Date.now()) / 1000),
    ),
  };
}

export async function clearFailedAttempts(
  scope: string,
  identity: string,
): Promise<void> {
  const keyHash = getAttemptKeyHash(scope, identity);
  if (!keyHash) {
    return;
  }

  await pool.query(
    `DELETE FROM security_attempts
     WHERE scope = $1 AND key_hash = $2`,
    [scope, keyHash],
  );
}

export function getRequestIdentity(request: Request): string {
  return request.ip || request.socket.remoteAddress || "unknown";
}

export function hashClientIdentity(
  request: Request,
  scope: string,
): string | null {
  const secret = getSessionSecret();
  if (!secret) {
    return null;
  }

  const userAgent = request.get("user-agent")?.slice(0, 512) ?? "";
  return createHmac("sha256", secret)
    .update(`${scope}\0${getRequestIdentity(request)}\0${userAgent}`)
    .digest("hex");
}

export function hashReportDeviceIdentity(
  request: Request,
  response: Response,
): string | null {
  const secret = getSessionSecret();
  if (!secret) {
    return null;
  }

  const cookieName = "listing_report_device";
  let deviceId = request.signedCookies?.[cookieName];
  if (typeof deviceId !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(deviceId)) {
    const userAgent = request.get("user-agent")?.slice(0, 512) ?? "";
    deviceId = createHmac("sha256", secret)
      .update(
        `listing-report-device-seed\0${getRequestIdentity(request)}\0${userAgent}`,
      )
      .digest("base64url");
    response.cookie(cookieName, deviceId, {
      signed: true,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api",
      maxAge: 365 * 24 * 60 * 60 * 1000,
    });
  }

  return createHmac("sha256", secret)
    .update(`listing-report\0device\0${deviceId}`)
    .digest("hex");
}

export function getListingOwnerHash(
  request: Request,
  response: Response,
): string | null {
  const secret = getSessionSecret();
  if (!secret) {
    return null;
  }

  const cookieName = "listing_owner_device";
  let deviceId = request.signedCookies?.[cookieName];
  if (typeof deviceId !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(deviceId)) {
    deviceId = randomBytes(32).toString("base64url");
    response.cookie(cookieName, deviceId, {
      signed: true,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api",
      maxAge: 365 * 24 * 60 * 60 * 1000,
    });
  }

  return createHmac("sha256", secret)
    .update(`listing-owner\0device\0${deviceId}`)
    .digest("hex");
}

export type DailyPublishReservation = {
  identityHash: string | null;
  utcDay: string;
  allowed: boolean;
};

export async function reserveDailyPublishSlot(
  request: Request,
  dailyLimit: number,
): Promise<DailyPublishReservation> {
  const identityHash = hashClientIdentity(request, "daily-publish");
  const utcDay = new Date().toISOString().slice(0, 10);
  if (!identityHash) {
    return { identityHash: null, utcDay, allowed: false };
  }

  const current = await pool.query<{ publish_count: number }>(
    `SELECT publish_count
     FROM daily_publish_limits
     WHERE identity_hash = $1 AND utc_day = $2::date`,
    [identityHash, utcDay],
  );
  if ((current.rows[0]?.publish_count ?? 0) >= dailyLimit) {
    return { identityHash, utcDay, allowed: false };
  }

  const reservation = await pool.query<{ publish_count: number }>(
    `INSERT INTO daily_publish_limits
       (identity_hash, utc_day, publish_count, updated_at)
     VALUES ($1, $2::date, 1, NOW())
     ON CONFLICT (identity_hash, utc_day) DO UPDATE SET
       publish_count = daily_publish_limits.publish_count + 1,
       updated_at = NOW()
     WHERE daily_publish_limits.publish_count < $3
     RETURNING publish_count`,
    [identityHash, utcDay, dailyLimit],
  );

  return {
    identityHash,
    utcDay,
    allowed: reservation.rows.length > 0,
  };
}

export async function releaseDailyPublishSlot(
  identityHash: string,
  utcDay: string,
): Promise<void> {
  await pool.query(
    `UPDATE daily_publish_limits
     SET publish_count = GREATEST(publish_count - 1, 0), updated_at = NOW()
     WHERE identity_hash = $1 AND utc_day = $2::date`,
    [identityHash, utcDay],
  );
}

function sendRateLimitResponse(
  response: Response,
  retryAfterSeconds: number,
): void {
  response.setHeader("Retry-After", String(retryAfterSeconds));
  response.status(429).json({ error: "محاولات كثيرة. حاول مرة أخرى لاحقاً." });
}

export async function authorizePinMutation(
  request: Request,
  response: Response,
  scope: string,
  resourceId: number,
  pinHash: string | null,
  submittedPin: string | undefined,
): Promise<boolean> {
  if (isAdminAuthenticated(request)) {
    return true;
  }

  if (!hasSessionSecret()) {
    response.status(503).json({ error: "إعدادات الحماية غير مكتملة." });
    return false;
  }

  const identity = `${getRequestIdentity(request)}:${resourceId}`;
  const attemptStatus = await getAttemptStatus(scope, identity);
  if (attemptStatus.blocked) {
    sendRateLimitResponse(response, attemptStatus.retryAfterSeconds);
    return false;
  }

  if (await verifyPin(submittedPin, pinHash)) {
    await clearFailedAttempts(scope, identity);
    return true;
  }

  const failureStatus = await recordFailedAttempt(scope, identity);
  if (failureStatus.blocked) {
    sendRateLimitResponse(response, failureStatus.retryAfterSeconds);
    return false;
  }

  response
    .status(403)
    .json({ error: "رمز PIN غير صحيح أو غير متوفر لهذا الإعلان." });
  return false;
}
