import { and, count, desc, eq, gt, ilike } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  db,
  districtsTable,
  jobSeekersTable,
  listingReportsTable,
  provincesTable,
} from "@workspace/db";
import {
  CreateJobSeekerBody,
  DeleteJobSeekerBody,
  DeleteJobSeekerParams,
  GetJobSeekerParams,
  GetJobSeekerResponse,
  ListJobSeekersQueryParams,
  ListJobSeekersResponse,
  SetJobSeekerVisibilityBody,
  SetJobSeekerVisibilityParams,
  SetJobSeekerVisibilityResponse,
  UpdateJobSeekerBody,
  UpdateJobSeekerParams,
  UpdateJobSeekerResponse,
  RenewJobSeekerBody,
  RenewJobSeekerParams,
  RenewJobSeekerResponse,
} from "@workspace/api-zod";
import {
  authorizePinMutation,
  getListingOwnerHash,
  hashPin,
  isAdminAuthenticated,
  releaseDailyPublishSlot,
  reserveDailyPublishSlot,
} from "../lib/security";
import {
  getListingExpiryDate,
  normalizeSyrianMobileNumber,
} from "../lib/syrian-phone";

const router: IRouter = Router();
const JOB_SEEKER_PIN_SCOPE = "job-seeker-pin";

function buildJobSeekerSelect() {
  return db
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
    );
}

router.get("/job-seekers", async (req, res): Promise<void> => {
  const parsed = ListJobSeekersQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const conditions = [
    eq(jobSeekersTable.isHidden, false),
    gt(jobSeekersTable.expiresAt, new Date()),
  ];
  const { profession, province, district, category, limit, offset } = parsed.data;
  if (profession?.trim()) {
    conditions.push(ilike(jobSeekersTable.profession, `%${profession.trim()}%`));
  }
  if (province?.trim()) {
    conditions.push(ilike(provincesTable.name, `%${province.trim()}%`));
  }
  if (district?.trim()) {
    conditions.push(ilike(districtsTable.name, `%${district.trim()}%`));
  }
  if (category) {
    conditions.push(eq(jobSeekersTable.category, category));
  }

  const jobSeekers = await buildJobSeekerSelect()
    .$dynamic()
    .where(and(...conditions))
    .orderBy(desc(jobSeekersTable.createdAt))
    .limit(limit)
    .offset(offset);
  const [totalRow] = await db
    .select({ count: count() })
    .from(jobSeekersTable)
    .innerJoin(
      districtsTable,
      eq(jobSeekersTable.districtId, districtsTable.id),
    )
    .innerJoin(
      provincesTable,
      eq(districtsTable.provinceId, provincesTable.id),
    )
    .where(and(...conditions));

  res.json(
    ListJobSeekersResponse.parse({
      jobSeekers,
      total: totalRow?.count ?? 0,
    }),
  );
});

router.post("/job-seekers", async (req, res): Promise<void> => {
  const parsed = CreateJobSeekerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { pin, honeypot, ...profileFields } = parsed.data;
  if (honeypot?.trim()) {
    req.log.warn("Rejected job seeker publication with a filled honeypot");
    res.status(400).json({ error: "تعذّر إتمام النشر. تحقق من البيانات." });
    return;
  }

  const [district] = await db
    .select({ id: districtsTable.id })
    .from(districtsTable)
    .where(eq(districtsTable.id, profileFields.districtId));
  if (!district) {
    res.status(400).json({ error: "المنطقة المحددة غير موجودة." });
    return;
  }

  if (profileFields.contactMethod === "whatsapp") {
    const normalizedContact = normalizeSyrianMobileNumber(profileFields.contact);
    if (!normalizedContact) {
      res.status(400).json({ error: "أدخل رقم واتساب سورياً صحيحاً." });
      return;
    }
    profileFields.contact = normalizedContact;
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

  let insertedId: number;
  try {
    const [inserted] = await db
      .insert(jobSeekersTable)
      .values({
        ...profileFields,
        ownerHash,
        expiresAt: getListingExpiryDate(),
        pinHash: await hashPin(pin),
        isHidden: false,
      })
      .returning({ id: jobSeekersTable.id });
    insertedId = inserted.id;
  } catch (error) {
    await releaseDailyPublishSlot(reservation.identityHash, reservation.utcDay);
    throw error;
  }

  const [jobSeeker] = await buildJobSeekerSelect().where(
    eq(jobSeekersTable.id, insertedId),
  );

  res.status(201).json(GetJobSeekerResponse.parse(jobSeeker));
});

router.get("/job-seekers/:id", async (req, res): Promise<void> => {
  const params = GetJobSeekerParams.safeParse({ id: req.params.id });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const isAdmin = isAdminAuthenticated(req);
  const [jobSeeker] = await buildJobSeekerSelect()
    .$dynamic()
    .where(
      isAdmin
        ? eq(jobSeekersTable.id, params.data.id)
        : and(
            eq(jobSeekersTable.id, params.data.id),
            eq(jobSeekersTable.isHidden, false),
            gt(jobSeekersTable.expiresAt, new Date()),
          ),
    );
  if (!jobSeeker) {
    res.status(404).json({ error: "الملف غير موجود." });
    return;
  }

  res.json(GetJobSeekerResponse.parse(jobSeeker));
});

router.patch(
  "/job-seekers/:id/renew",
  async (req, res): Promise<void> => {
    const params = RenewJobSeekerParams.safeParse({ id: req.params.id });
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const parsed = RenewJobSeekerBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const [existing] = await db
      .select({ pinHash: jobSeekersTable.pinHash })
      .from(jobSeekersTable)
      .where(eq(jobSeekersTable.id, params.data.id));
    if (!existing) {
      res.status(404).json({ error: "الملف غير موجود." });
      return;
    }

    if (
      !(await authorizePinMutation(
        req,
        res,
        JOB_SEEKER_PIN_SCOPE,
        params.data.id,
        existing.pinHash,
        parsed.data.pin,
      ))
    ) {
      return;
    }

    const [updated] = await db
      .update(jobSeekersTable)
      .set({ expiresAt: getListingExpiryDate() })
      .where(eq(jobSeekersTable.id, params.data.id))
      .returning({ id: jobSeekersTable.id });
    if (!updated) {
      res.status(404).json({ error: "الملف غير موجود." });
      return;
    }

    const [jobSeeker] = await buildJobSeekerSelect().where(
      eq(jobSeekersTable.id, updated.id),
    );
    res.json(RenewJobSeekerResponse.parse(jobSeeker));
  },
);

router.patch("/job-seekers/:id", async (req, res): Promise<void> => {
  const params = UpdateJobSeekerParams.safeParse({ id: req.params.id });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateJobSeekerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db
    .select({ pinHash: jobSeekersTable.pinHash })
    .from(jobSeekersTable)
    .where(eq(jobSeekersTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "الملف غير موجود." });
    return;
  }

  if (
    !(await authorizePinMutation(
      req,
      res,
      JOB_SEEKER_PIN_SCOPE,
      params.data.id,
      existing.pinHash,
      parsed.data.pin,
    ))
  ) {
    return;
  }

  const { pin: _pin, ...profileFields } = parsed.data;
  if (profileFields.contactMethod === "whatsapp") {
    const normalizedContact = normalizeSyrianMobileNumber(profileFields.contact);
    if (!normalizedContact) {
      res.status(400).json({ error: "أدخل رقم واتساب سورياً صحيحاً." });
      return;
    }
    profileFields.contact = normalizedContact;
  }
  const [updated] = await db
    .update(jobSeekersTable)
    .set(profileFields)
    .where(eq(jobSeekersTable.id, params.data.id))
    .returning({ id: jobSeekersTable.id });
  if (!updated) {
    res.status(404).json({ error: "الملف غير موجود." });
    return;
  }

  const [jobSeeker] = await buildJobSeekerSelect().where(
    eq(jobSeekersTable.id, updated.id),
  );
  res.json(UpdateJobSeekerResponse.parse(jobSeeker));
});

router.delete("/job-seekers/:id", async (req, res): Promise<void> => {
  const params = DeleteJobSeekerParams.safeParse({ id: req.params.id });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = DeleteJobSeekerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db
    .select({ pinHash: jobSeekersTable.pinHash })
    .from(jobSeekersTable)
    .where(eq(jobSeekersTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "الملف غير موجود." });
    return;
  }

  if (
    !(await authorizePinMutation(
      req,
      res,
      JOB_SEEKER_PIN_SCOPE,
      params.data.id,
      existing.pinHash,
      parsed.data.pin,
    ))
  ) {
    return;
  }

  await db.transaction(async (tx) => {
    await tx.delete(jobSeekersTable).where(eq(jobSeekersTable.id, params.data.id));
    await tx
      .update(listingReportsTable)
      .set({
        status: "deleted",
        decision: "owner_delete",
        reviewedAt: new Date(),
      })
      .where(
        and(
          eq(listingReportsTable.listingType, "job_seeker"),
          eq(listingReportsTable.listingId, params.data.id),
          eq(listingReportsTable.status, "pending"),
        ),
      );
  });
  res.sendStatus(204);
});

router.patch(
  "/job-seekers/:id/visibility",
  async (req, res): Promise<void> => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ error: "يلزم تسجيل الدخول إلى لوحة الإدارة." });
      return;
    }

    const params = SetJobSeekerVisibilityParams.safeParse({
      id: req.params.id,
    });
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const parsed = SetJobSeekerVisibilityBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const [updated] = await db
      .update(jobSeekersTable)
      .set({ isHidden: parsed.data.isHidden })
      .where(eq(jobSeekersTable.id, params.data.id))
      .returning({ id: jobSeekersTable.id });
    if (!updated) {
      res.status(404).json({ error: "الملف غير موجود." });
      return;
    }

    const [jobSeeker] = await buildJobSeekerSelect().where(
      eq(jobSeekersTable.id, updated.id),
    );
    res.json(SetJobSeekerVisibilityResponse.parse(jobSeeker));
  },
);

export default router;
