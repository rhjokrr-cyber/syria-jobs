import { Router, type IRouter } from "express";
import { db, jobsTable, provincesTable, districtsTable } from "@workspace/db";
import {
  CreateJobBody,
  GetJobParams,
  GetJobResponse,
  DeleteJobParams,
  ListJobsResponse,
  GetJobStatsResponse,
  ListRecentJobsResponse,
  ListJobsQueryParams,
  ListRecentJobsQueryParams,
} from "@workspace/api-zod";
import { eq, ilike, or, desc, count, sql } from "drizzle-orm";

const router: IRouter = Router();

function buildJobSelect() {
  return db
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
    })
    .from(jobsTable)
    .innerJoin(districtsTable, eq(jobsTable.districtId, districtsTable.id))
    .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id));
}

router.get("/jobs/stats", async (req, res): Promise<void> => {
  const [totalJobsRow] = await db.select({ count: count() }).from(jobsTable);
  const [totalProvincesRow] = await db.select({ count: count() }).from(provincesTable);

  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  const [recentCountRow] = await db
    .select({ count: count() })
    .from(jobsTable)
    .where(sql`${jobsTable.createdAt} >= ${oneWeekAgo}`);

  const jobsByProvinceRaw = await db
    .select({
      provinceName: provincesTable.name,
      count: count(),
    })
    .from(jobsTable)
    .innerJoin(districtsTable, eq(jobsTable.districtId, districtsTable.id))
    .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id))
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

  const jobs = await buildJobSelect().orderBy(desc(jobsTable.createdAt)).limit(limit);

  res.json(ListRecentJobsResponse.parse(jobs));
});

router.get("/jobs", async (req, res): Promise<void> => {
  const queryParams = ListJobsQueryParams.safeParse(req.query);

  let query = buildJobSelect();
  const conditions = [];

  if (queryParams.success) {
    const { province, district, search } = queryParams.data;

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
  }

  const baseQuery = conditions.length > 0
    ? query.where(conditions.length === 1 ? conditions[0] : sql`${conditions[0]}`)
    : query;

  const limitVal = (queryParams.success && queryParams.data.limit) ? queryParams.data.limit : 50;
  const offsetVal = (queryParams.success && queryParams.data.offset) ? queryParams.data.offset : 0;

  const jobs = await buildJobSelect()
    .$dynamic()
    .where(conditions.length > 0 ? (conditions.length === 1 ? conditions[0] : sql`${conditions.reduce((a, b) => sql`${a} AND ${b}`)}`) : undefined)
    .orderBy(desc(jobsTable.createdAt))
    .limit(limitVal)
    .offset(offsetVal);

  const [totalRow] = await db
    .select({ count: count() })
    .from(jobsTable)
    .innerJoin(districtsTable, eq(jobsTable.districtId, districtsTable.id))
    .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id))
    .where(
      conditions.length > 0
        ? conditions.length === 1
          ? conditions[0]
          : sql`${conditions.reduce((a, b) => sql`${a} AND ${b}`)}`
        : undefined
    );

  res.json(ListJobsResponse.parse({ jobs, total: totalRow?.count ?? 0 }));
});

router.post("/jobs", async (req, res): Promise<void> => {
  const parsed = CreateJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [inserted] = await db
    .insert(jobsTable)
    .values(parsed.data)
    .returning();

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

  const [job] = await buildJobSelect().where(eq(jobsTable.id, params.data.id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json(GetJobResponse.parse(job));
});

router.delete("/jobs/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteJobParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(jobsTable)
    .where(eq(jobsTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
