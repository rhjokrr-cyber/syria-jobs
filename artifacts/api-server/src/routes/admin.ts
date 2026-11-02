import { Router, type IRouter, type Response } from "express";
import { desc, eq } from "drizzle-orm";
import {
  db,
  districtsTable,
  jobsTable,
  jobSeekersTable,
  provincesTable,
} from "@workspace/db";
import {
  AdminLoginBody,
  AdminLoginResponse,
  GetAdminSessionResponse,
  ListAdminJobsResponse,
  ListAdminJobSeekersResponse,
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
      whatsappNumber: jobsTable.whatsappNumber,
      districtId: jobsTable.districtId,
      districtName: districtsTable.name,
      provinceId: provincesTable.id,
      provinceName: provincesTable.name,
      salary: jobsTable.salary,
      jobType: jobsTable.jobType,
      category: jobsTable.category,
      createdAt: jobsTable.createdAt,
      expiresAt: jobsTable.expiresAt,
      isHidden: jobsTable.isHidden,
    })
    .from(jobsTable)
    .innerJoin(districtsTable, eq(jobsTable.districtId, districtsTable.id))
    .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id))
    .orderBy(desc(jobsTable.createdAt));

  res.json(ListAdminJobsResponse.parse({ jobs, total: jobs.length }));
});

router.get("/admin/job-seekers", async (req, res): Promise<void> => {
  if (!isAdminAuthenticated(req)) {
    res.status(401).json({ error: "يلزم تسجيل الدخول إلى لوحة الإدارة." });
    return;
  }

  const jobSeekers = await db
    .select({
      id: jobSeekersTable.id,
      name: jobSeekersTable.name,
      profession: jobSeekersTable.profession,
      provinceId: provincesTable.id,
      provinceName: provincesTable.name,
      districtId: jobSeekersTable.districtId,
      districtName: districtsTable.name,
      experienceYears: jobSeekersTable.experienceYears,
      skills: jobSeekersTable.skills,
      bio: jobSeekersTable.bio,
      desiredJobType: jobSeekersTable.desiredJobType,
      contactMethod: jobSeekersTable.contactMethod,
      contact: jobSeekersTable.contact,
      category: jobSeekersTable.category,
      createdAt: jobSeekersTable.createdAt,
      expiresAt: jobSeekersTable.expiresAt,
      isHidden: jobSeekersTable.isHidden,
    })
    .from(jobSeekersTable)
    .innerJoin(
      districtsTable,
      eq(jobSeekersTable.districtId, districtsTable.id),
    )
    .innerJoin(
      provincesTable,
      eq(districtsTable.provinceId, provincesTable.id),
    )
    .orderBy(desc(jobSeekersTable.createdAt));

  res.json(
    ListAdminJobSeekersResponse.parse({
      jobSeekers,
      total: jobSeekers.length,
    }),
  );
});

export default router;
