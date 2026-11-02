import { Router, type IRouter } from "express";
import {
  db,
  jobsTable,
  provincesTable,
  districtsTable,
  listingReportsTable,
} from "@workspace/db";
import {
  CreateJobBody,
  GetJobParams,
  GetJobResponse,
  DeleteJobParams,
  DeleteJobBody,
  UpdateJobParams,
  UpdateJobBody,
  UpdateJobResponse,
  SetJobVisibilityParams,
  SetJobVisibilityBody,
  SetJobVisibilityResponse,
  ListJobsResponse,
  GetJobStatsResponse,
  ListRecentJobsResponse,
  ListJobsQueryParams,
  ListRecentJobsQueryParams,
} from "@workspace/api-zod";
import { and, eq, gt, ilike, or, desc, count, sql } from "drizzle-orm";
import {
  authorizePinMutation,
  getListingOwnerHash,
  hashPin,
  isAdminAuthenticated,
  releaseDailyPublishSlot,
  reserveDailyPublishSlot,
} from "../lib/security";
import {
  RenewJobBody,
  RenewJobParams,
  RenewJobResponse,
} from "@workspace/api-zod";
import {
  getListingExpiryDate,
  normalizeSyrianMobileNumber,
} from "../lib/syrian-phone";

const router: IRouter = Router();

function buildJobSelect() {
  return db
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
    .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id));
}

router.get("/jobs/stats", async (req, res): Promise<void> => {
  const [totalJobsRow] = await db
    .select({ count: count() })
    .from(jobsTable)
    .where(and(eq(jobsTable.isHidden, false), gt(jobsTable.expiresAt, new Date())));
  const [totalProvincesRow] = await db.select({ count: count() }).from(provincesTable);

  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  const [recentCountRow] = await db
    .select({ count: count() })
    .from(jobsTable)
    .where(
      and(
        eq(jobsTable.isHidden, false),
        gt(jobsTable.expiresAt, new Date()),
        sql`${jobsTable.createdAt} >= ${oneWeekAgo}`,
      ),
    );

  const jobsByProvinceRaw = await db
    .select({
      provinceName: provincesTable.name,
      count: count(),
    })
    .from(jobsTable)
    .innerJoin(districtsTable, eq(jobsTable.districtId, districtsTable.id))
    .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id))
    .where(and(eq(jobsTable.isHidden, false), gt(jobsTable.expiresAt, new Date())))
    .groupBy(provincesTable.name)
    .orderBy(desc(count()));

  const stats = {
    totalJobs: totalJobsRow?.count ?? 0,
    totalProvinces: totalProvincesRow?.count ?? 0,
    jobsByProvince: jobsByProvinceRaw.map((r) => ({
      provinceName: r.provinceName,
      count: r.count,
    })),
    recentCount: recentCountRow?.count ?? 0,
  };

  res.json(GetJobStatsResponse.parse(stats));
});

router.get("/jobs/recent", async (req, res): Promise<void> => {
  const queryParams = ListRecentJobsQueryParams.safeParse(req.query);
  const limit = queryParams.success ? (queryParams.data.limit ?? 10) : 10;

  const jobs = await buildJobSelect()
    .where(and(eq(jobsTable.isHidden, false), gt(jobsTable.expiresAt, new Date())))
    .orderBy(desc(jobsTable.createdAt))
    .limit(limit);

  res.json(ListRecentJobsResponse.parse(jobs));
});

router.get("/jobs", async (req, res): Promise<void> => {
  const queryParams = ListJobsQueryParams.safeParse(req.query);

  const conditions = [
    eq(jobsTable.isHidden, false),
    gt(jobsTable.expiresAt, new Date()),
  ];

  if (queryParams.success) {
    const { province, district, search, profession, category } = queryParams.data;

    if (province) {
      conditions.push(ilike(provincesTable.name, `%${province}%`));
    }
    if (district) {
      conditions.push(ilike(districtsTable.name, `%${district}%`));
    }
    if (search) {
      conditions.push(
        or(
          ilike(jobsTable.title, `%${search}%`),
          ilike(jobsTable.description, `%${search}%`)
        )!
      );
    }
    if (profession) {
      conditions.push(
        or(
          ilike(jobsTable.title, `%${profession}%`),
          ilike(jobsTable.description, `%${profession}%`),
          ilike(jobsTable.jobType, `%${profession}%`),
        )!,
      );
    }
    if (category) {
      conditions.push(eq(jobsTable.category, category));
    }
  }

  const limitVal = (queryParams.success && queryParams.data.limit) ? queryParams.data.limit : 50;
  const offsetVal = (queryParams.success && queryParams.data.offset) ? queryParams.data.offset : 0;

  const jobs = await buildJobSelect()
    .$dynamic()
    .where(and(...conditions))
    .orderBy(desc(jobsTable.createdAt))
    .limit(limitVal)
    .offset(offsetVal);

  const [totalRow] = await db
    .select({ count: count() })
    .from(jobsTable)
    .innerJoin(districtsTable, eq(jobsTable.districtId, districtsTable.id))
    .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id))
    .where(and(...conditions));

  res.json(ListJobsResponse.parse({ jobs, total: totalRow?.count ?? 0 }));
});

router.post("/jobs", async (req, res): Promise<void> => {
  const parsed = CreateJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { pin, honeypot, ...jobFields } = parsed.data;
  if (honeypot?.trim()) {
    req.log.warn("Rejected job publication with a filled honeypot");
    res.status(400).json({ error: "تعذّر إتمام النشر. تحقق من البيانات." });
    return;
  }

  const [district] = await db
    .select({ id: districtsTable.id })
    .from(districtsTable)
    .where(eq(districtsTable.id, jobFields.districtId));
  if (!district) {
    res.status(400).json({ error: "المنطقة المحددة غير موجودة." });
    return;
  }

  const whatsappNumber = normalizeSyrianMobileNumber(jobFields.whatsappNumber);
  if (!whatsappNumber) {
    res.status(400).json({ error: "أدخل رقم واتساب سورياً صحيحاً." });
    return;
  }

  const reservation = await reserveDailyPublishSlot(req, 5);
  if (!reservation.identityHash) {
    res.status(503).json({ error: "إعدادات الحماية غير مكتملة." });
    return;
  }
  if (!reservation.allowed) {
    res.status(429).json({
      error: "وصلت إلى الحد اليومي لنشر الإعلانات (5 إعلانات). حاول مجدداً غداً.",
    });
    return;
  }
  const ownerHash = getListingOwnerHash(req, res);
  if (!ownerHash) {
    await releaseDailyPublishSlot(reservation.identityHash, reservation.utcDay);
    res.status(503).json({ error: "إعدادات الحماية غير مكتملة." });
    return;
  }

  let inserted: typeof jobsTable.$inferSelect;
  try {
    [inserted] = await db
      .insert(jobsTable)
      .values({
        ...jobFields,
        whatsappNumber,
        ownerHash,
        expiresAt: getListingExpiryDate(),
        pinHash: await hashPin(pin),
        isHidden: false,
      })
      .returning();
  } catch (error) {
    await releaseDailyPublishSlot(reservation.identityHash, reservation.utcDay);
    throw error;
  }

  const [job] = await buildJobSelect().where(eq(jobsTable.id, inserted.id));

  res.status(201).json(GetJobResponse.parse(job));
});

router.get("/jobs/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetJobParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const isAdmin = isAdminAuthenticated(req);
  const [job] = await buildJobSelect()
    .$dynamic()
    .where(
      isAdmin
        ? eq(jobsTable.id, params.data.id)
        : and(
            eq(jobsTable.id, params.data.id),
            eq(jobsTable.isHidden, false),
              gt(jobsTable.expiresAt, new Date()),
          ),
    );
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json(GetJobResponse.parse(job));
});

router.patch("/jobs/:id/renew", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = RenewJobParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = RenewJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db
    .select({ pinHash: jobsTable.pinHash })
    .from(jobsTable)
    .where(eq(jobsTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  if (
    !(await authorizePinMutation(
      req,
      res,
      "job-pin",
      params.data.id,
      existing.pinHash,
      parsed.data.pin,
    ))
  ) {
    return;
  }

  const [updated] = await db
    .update(jobsTable)
    .set({ expiresAt: getListingExpiryDate() })
    .where(eq(jobsTable.id, params.data.id))
    .returning({ id: jobsTable.id });
  if (!updated) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const [job] = await buildJobSelect().where(eq(jobsTable.id, updated.id));
  res.json(RenewJobResponse.parse(job));
});

router.delete("/jobs/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteJobParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsedBody = DeleteJobBody.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: parsedBody.error.message });
    return;
  }

  const [existing] = await db
    .select({ pinHash: jobsTable.pinHash })
    .from(jobsTable)
    .where(eq(jobsTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  if (
    !(await authorizePinMutation(
      req,
      res,
      "job-pin",
      params.data.id,
      existing.pinHash,
      parsedBody.data.pin,
    ))
  ) {
    return;
  }

  const deleted = await db.transaction(async (tx) => {
    const [removed] = await tx
      .delete(jobsTable)
      .where(eq(jobsTable.id, params.data.id))
      .returning({ id: jobsTable.id });
    if (removed) {
      await tx
        .update(listingReportsTable)
        .set({
          status: "deleted",
          decision: "owner_delete",
          reviewedAt: new Date(),
        })
        .where(
          and(
            eq(listingReportsTable.listingType, "job"),
            eq(listingReportsTable.listingId, params.data.id),
            eq(listingReportsTable.status, "pending"),
          ),
        );
    }
    return removed;
  });

  if (!deleted) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.sendStatus(204);
});

router.patch("/jobs/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateJobParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsedBody = UpdateJobBody.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: parsedBody.error.message });
    return;
  }

  const [existing] = await db
    .select({ pinHash: jobsTable.pinHash })
    .from(jobsTable)
    .where(eq(jobsTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  if (
    !(await authorizePinMutation(
      req,
      res,
      "job-pin",
      params.data.id,
      existing.pinHash,
      parsedBody.data.pin,
    ))
  ) {
    return;
  }

  const { pin: _pin, ...jobFields } = parsedBody.data;
  if (jobFields.whatsappNumber) {
    const normalized = normalizeSyrianMobileNumber(jobFields.whatsappNumber);
    if (!normalized) {
      res.status(400).json({ error: "أدخل رقم واتساب سورياً صحيحاً." });
      return;
    }
    jobFields.whatsappNumber = normalized;
  }
  const [updated] = await db
    .update(jobsTable)
    .set(jobFields)
    .where(eq(jobsTable.id, params.data.id))
    .returning({ id: jobsTable.id });

  if (!updated) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const [job] = await buildJobSelect().where(eq(jobsTable.id, updated.id));
  res.json(UpdateJobResponse.parse(job));
});

router.patch("/jobs/:id/visibility", async (req, res): Promise<void> => {
  if (!isAdminAuthenticated(req)) {
    res.status(401).json({ error: "يلزم تسجيل الدخول إلى لوحة الإدارة." });
    return;
  }

  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = SetJobVisibilityParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsedBody = SetJobVisibilityBody.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: parsedBody.error.message });
    return;
  }

  const [updated] = await db
    .update(jobsTable)
    .set({ isHidden: parsedBody.data.isHidden })
    .where(eq(jobsTable.id, params.data.id))
    .returning({ id: jobsTable.id });

  if (!updated) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const [job] = await buildJobSelect().where(eq(jobsTable.id, updated.id));
  res.json(SetJobVisibilityResponse.parse(job));
});

export default router;
