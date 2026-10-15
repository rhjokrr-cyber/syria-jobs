import { Router, type IRouter, type Response } from "express";
import { desc, eq } from "drizzle-orm";
import {
  db,
  districtsTable,
  jobsTable,
  provincesTable,
} from "@workspace/db";
import {
  AdminLoginBody,
  AdminLoginResponse,
  GetAdminSessionResponse,
  ListAdminJobsResponse,
} from "@workspace/api-zod";
import {
  clearAdminSessionCookie,
  clearFailedAttempts,
  getAttemptStatus,
  getRequestIdentity,
  hasRequiredSecuritySecrets,
  isAdminAuthenticated,
  recordFailedAttempt,
  setAdminSessionCookie,
  verifyAdminPassword,
} from "../lib/security";

const router: IRouter = Router();
const ADMIN_LOGIN_SCOPE = "admin-login";

function sendRateLimitResponse(
  res: Response,
  retryAfterSeconds: number,
): void {
  res.setHeader("Retry-After", String(retryAfterSeconds));
  res.status(429).json({ error: "محاولات كثيرة. حاول مرة أخرى لاحقاً." });
}

router.post("/admin/login", async (req, res): Promise<void> => {
  const parsed = AdminLoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "كلمة المرور مطلوبة." });
    return;
  }

  if (!hasRequiredSecuritySecrets()) {
    res.status(503).json({ error: "إعدادات لوحة الإدارة غير مكتملة." });
    return;
  }

  const identity = getRequestIdentity(req);
  const attemptStatus = await getAttemptStatus(ADMIN_LOGIN_SCOPE, identity);
  if (attemptStatus.blocked) {
    sendRateLimitResponse(res, attemptStatus.retryAfterSeconds);
    return;
  }

  if (!verifyAdminPassword(parsed.data.password)) {
    const failureStatus = await recordFailedAttempt(
      ADMIN_LOGIN_SCOPE,
      identity,
    );
    req.log.warn("Failed administrator sign-in");

    if (failureStatus.blocked) {
      sendRateLimitResponse(res, failureStatus.retryAfterSeconds);
      return;
    }

    res.status(401).json({ error: "كلمة المرور غير صحيحة." });
    return;
  }

  await clearFailedAttempts(ADMIN_LOGIN_SCOPE, identity);
  setAdminSessionCookie(res);
  res.json(AdminLoginResponse.parse({ authenticated: true }));
});

router.post("/admin/logout", (_req, res): void => {
  clearAdminSessionCookie(res);
  res.sendStatus(204);
});

router.get("/admin/session", (req, res): void => {
  res.json(
    GetAdminSessionResponse.parse({
      authenticated: isAdminAuthenticated(req),
    }),
  );
});

router.get("/admin/jobs", async (req, res): Promise<void> => {
  if (!isAdminAuthenticated(req)) {
    res.status(401).json({ error: "يلزم تسجيل الدخول إلى لوحة الإدارة." });
    return;
  }

  const jobs = await db
    .select({
      id: jobsTable.id,
      title: jobsTable.title,
      description: jobsTable.description,
      contact: jobsTable.contact,
      districtId: jobsTable.districtId,
      districtName: districtsTable.name,
      provinceId: provincesTable.id,
      provinceName: provincesTable.name,
      salary: jobsTable.salary,
      jobType: jobsTable.jobType,
      createdAt: jobsTable.createdAt,
      isHidden: jobsTable.isHidden,
    })
    .from(jobsTable)
    .innerJoin(districtsTable, eq(jobsTable.districtId, districtsTable.id))
    .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id))
    .orderBy(desc(jobsTable.createdAt));

  res.json(ListAdminJobsResponse.parse({ jobs, total: jobs.length }));
});

export default router;
