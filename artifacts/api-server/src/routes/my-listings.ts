import { and, desc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  db,
  districtsTable,
  jobsTable,
  jobSeekersTable,
  provincesTable,
} from "@workspace/db";
import { ListMyListingsResponse } from "@workspace/api-zod";
import { getListingOwnerHash } from "../lib/security";

const router: IRouter = Router();

router.get("/my/listings", async (req, res): Promise<void> => {
  const ownerHash = getListingOwnerHash(req, res);
  if (!ownerHash) {
    res.status(503).json({ error: "إعدادات الحماية غير مكتملة." });
    return;
  }

  const [jobs, jobSeekers] = await Promise.all([
    db
      .select({
        id: jobsTable.id,
        title: jobsTable.title,
        provinceName: provincesTable.name,
        districtName: districtsTable.name,
        category: jobsTable.category,
        createdAt: jobsTable.createdAt,
        expiresAt: jobsTable.expiresAt,
        isHidden: jobsTable.isHidden,
      })
      .from(jobsTable)
      .innerJoin(districtsTable, eq(jobsTable.districtId, districtsTable.id))
      .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id))
      .where(eq(jobsTable.ownerHash, ownerHash))
      .orderBy(desc(jobsTable.createdAt)),
    db
      .select({
        id: jobSeekersTable.id,
        name: jobSeekersTable.name,
        profession: jobSeekersTable.profession,
        provinceName: provincesTable.name,
        districtName: districtsTable.name,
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
      .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id))
      .where(eq(jobSeekersTable.ownerHash, ownerHash))
      .orderBy(desc(jobSeekersTable.createdAt)),
  ]);

  const listings = [
    ...jobs.map((job) => ({
      listingType: "job" as const,
      id: job.id,
      title: job.title,
      subtitle: null,
      provinceName: job.provinceName,
      districtName: job.districtName,
      category: job.category,
      createdAt: job.createdAt,
      expiresAt: job.expiresAt,
      isHidden: job.isHidden,
    })),
    ...jobSeekers.map((seeker) => ({
      listingType: "job_seeker" as const,
      id: seeker.id,
      title: seeker.name,
      subtitle: seeker.profession,
      provinceName: seeker.provinceName,
      districtName: seeker.districtName,
      category: seeker.category,
      createdAt: seeker.createdAt,
      expiresAt: seeker.expiresAt,
      isHidden: seeker.isHidden,
    })),
  ].sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());

  res.setHeader("Cache-Control", "private, no-store");
  res.json(ListMyListingsResponse.parse({ listings }));
});

export default router;
