import { and, desc, eq, inArray } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  db,
  districtsTable,
  jobsTable,
  jobSeekersTable,
  listingReportsTable,
  provincesTable,
} from "@workspace/db";
import {
  CreateListingReportBody,
  ListAdminReportsResponse,
  ReviewAdminReportBody,
  ReviewAdminReportParams,
  ReviewAdminReportResponse,
} from "@workspace/api-zod";
import { hashReportDeviceIdentity, isAdminAuthenticated } from "../lib/security";

const router: IRouter = Router();

router.post("/reports", async (req, res): Promise<void> => {
  const parsed = CreateListingReportBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const reporterHash = hashReportDeviceIdentity(req, res);
  if (!reporterHash) {
    res.status(503).json({ error: "إعدادات الحماية غير مكتملة." });
    return;
  }

  const { listingType, listingId, reason } = parsed.data;
  const [target] =
    listingType === "job"
      ? await db
          .select({ id: jobsTable.id })
          .from(jobsTable)
          .where(eq(jobsTable.id, listingId))
      : await db
          .select({ id: jobSeekersTable.id })
          .from(jobSeekersTable)
          .where(eq(jobSeekersTable.id, listingId));

  if (!target) {
    res.status(404).json({ error: "الإعلان غير موجود." });
    return;
  }

  const [report] = await db
    .insert(listingReportsTable)
    .values({ listingType, listingId, reason, reporterHash })
    .onConflictDoNothing()
    .returning({ id: listingReportsTable.id });

  if (!report) {
    res.status(409).json({ error: "سبق أن أبلغت عن هذا الإعلان من هذا الجهاز." });
    return;
  }

  const pendingReports = await db
    .select({ id: listingReportsTable.id })
    .from(listingReportsTable)
    .where(
      and(
        eq(listingReportsTable.listingType, listingType),
        eq(listingReportsTable.listingId, listingId),
        eq(listingReportsTable.status, "pending"),
      ),
    );
  const isHidden = pendingReports.length >= 3;

  if (isHidden) {
    if (listingType === "job") {
      await db
        .update(jobsTable)
        .set({ isHidden: true })
        .where(eq(jobsTable.id, listingId));
    } else {
      await db
        .update(jobSeekersTable)
        .set({ isHidden: true })
        .where(eq(jobSeekersTable.id, listingId));
    }
  }

  res.status(201).json({
    reportId: report.id,
    listingType,
    listingId,
    reportCount: pendingReports.length,
    isHidden,
  });
});

router.get("/admin/reports", async (req, res): Promise<void> => {
  if (!isAdminAuthenticated(req)) {
    res.status(401).json({ error: "يلزم تسجيل الدخول إلى لوحة الإدارة." });
    return;
  }

  const pending = await db
    .select({
      id: listingReportsTable.id,
      listingType: listingReportsTable.listingType,
      listingId: listingReportsTable.listingId,
      reason: listingReportsTable.reason,
      createdAt: listingReportsTable.createdAt,
    })
    .from(listingReportsTable)
    .where(eq(listingReportsTable.status, "pending"))
    .orderBy(desc(listingReportsTable.createdAt));

  const jobIds = [
    ...new Set(
      pending
        .filter((report) => report.listingType === "job")
        .map((report) => report.listingId),
    ),
  ];
  const seekerIds = [
    ...new Set(
      pending
        .filter((report) => report.listingType === "job_seeker")
        .map((report) => report.listingId),
    ),
  ];

  const [jobs, seekers] = await Promise.all([
    jobIds.length
      ? db
          .select({
            id: jobsTable.id,
            title: jobsTable.title,
            isHidden: jobsTable.isHidden,
            districtName: districtsTable.name,
            provinceName: provincesTable.name,
          })
          .from(jobsTable)
          .innerJoin(districtsTable, eq(jobsTable.districtId, districtsTable.id))
          .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id))
          .where(inArray(jobsTable.id, jobIds))
      : Promise.resolve([]),
    seekerIds.length
      ? db
          .select({
            id: jobSeekersTable.id,
            name: jobSeekersTable.name,
            profession: jobSeekersTable.profession,
            isHidden: jobSeekersTable.isHidden,
            districtName: districtsTable.name,
            provinceName: provincesTable.name,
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
          .where(inArray(jobSeekersTable.id, seekerIds))
      : Promise.resolve([]),
  ]);

  const jobById = new Map(jobs.map((job) => [job.id, job]));
  const seekerById = new Map(seekers.map((seeker) => [seeker.id, seeker]));
  const groups = new Map<string, (typeof pending)>();

  for (const report of pending) {
    const key = `${report.listingType}:${report.listingId}`;
    const group = groups.get(key) ?? [];
    group.push(report);
    groups.set(key, group);
  }

  const reports = [...groups.values()].map((group) => {
    const first = group[0]!;
    const listingType = first.listingType as "job" | "job_seeker";
    const listingId = first.listingId;
    const target =
      listingType === "job" ? jobById.get(listingId) : seekerById.get(listingId);
    const latestReportAt = group.reduce(
      (latest, report) =>
        report.createdAt > latest ? report.createdAt : latest,
      first.createdAt,
    );

    return {
      listingType,
      listingId,
      listingTitle: target
        ? listingType === "job"
          ? (target as (typeof jobs)[number]).title
          : `${(target as (typeof seekers)[number]).name} — ${(target as (typeof seekers)[number]).profession}`
        : "إعلان محذوف",
      provinceName: target?.provinceName ?? null,
      districtName: target?.districtName ?? null,
      totalReports: group.length,
      reports: group.map((report) => ({
        id: report.id,
        reason: report.reason as
          | "fraud"
          | "money_request"
          | "abusive_content"
          | "incorrect_information"
          | "duplicate",
        createdAt: report.createdAt,
      })),
      isHidden: target?.isHidden ?? false,
      targetExists: Boolean(target),
      latestReportAt,
    };
  });

  res.json(ListAdminReportsResponse.parse({ reports, total: reports.length }));
});

router.patch(
  "/admin/reports/:listingType/:listingId",
  async (req, res): Promise<void> => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ error: "يلزم تسجيل الدخول إلى لوحة الإدارة." });
      return;
    }

    const params = ReviewAdminReportParams.safeParse({
      listingType: req.params.listingType,
      listingId: req.params.listingId,
    });
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const body = ReviewAdminReportBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }

    const { listingType, listingId } = params.data;
    const { action } = body.data;

    const result = await db.transaction(async (tx) => {
      const activeReports = await tx
        .select({ id: listingReportsTable.id })
        .from(listingReportsTable)
        .where(
          and(
            eq(listingReportsTable.listingType, listingType),
            eq(listingReportsTable.listingId, listingId),
            eq(listingReportsTable.status, "pending"),
          ),
        );
      if (!activeReports.length) {
        return { error: "لا توجد بلاغات بانتظار المراجعة لهذا الإعلان." } as const;
      }

      if (listingType === "job") {
        if (action === "restore") {
          const [updated] = await tx
            .update(jobsTable)
            .set({ isHidden: false })
            .where(eq(jobsTable.id, listingId))
            .returning({ id: jobsTable.id });
          if (!updated) return { error: "الإعلان غير موجود ولا يمكن استعادته." } as const;
        } else {
          await tx.delete(jobsTable).where(eq(jobsTable.id, listingId));
        }
      } else if (action === "restore") {
        const [updated] = await tx
          .update(jobSeekersTable)
          .set({ isHidden: false })
          .where(eq(jobSeekersTable.id, listingId))
          .returning({ id: jobSeekersTable.id });
        if (!updated) return { error: "الإعلان غير موجود ولا يمكن استعادته." } as const;
      } else {
        await tx.delete(jobSeekersTable).where(eq(jobSeekersTable.id, listingId));
      }

      await tx
        .update(listingReportsTable)
        .set({
          status: action === "restore" ? "restored" : "deleted",
          decision: action,
          reviewedAt: new Date(),
        })
        .where(
          and(
            eq(listingReportsTable.listingType, listingType),
            eq(listingReportsTable.listingId, listingId),
            eq(listingReportsTable.status, "pending"),
          ),
        );

      return { resolvedReports: activeReports.length } as const;
    });

    if ("error" in result) {
      res.status(404).json({ error: result.error });
      return;
    }

    res.json(
      ReviewAdminReportResponse.parse({
        listingType,
        listingId,
        action,
        resolvedReports: result.resolvedReports,
      }),
    );
  },
);

export default router;
