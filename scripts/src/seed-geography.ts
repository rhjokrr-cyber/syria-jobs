import { pool } from "@workspace/db";

const geography = [
  { province: "دمشق", districts: ["دمشق"] },
  {
    province: "ريف دمشق",
    districts: [
      "دوما",
      "مركز ريف دمشق",
      "التل",
      "يبرود",
      "النبك",
      "القطيفة",
      "قطنا",
      "داريا",
      "الزبداني",
      "قدسيا",
    ],
  },
  {
    province: "حلب",
    districts: [
      "جبل سمعان",
      "عفرين",
      "عين العرب",
      "أعزاز",
      "الباب",
      "جرابلس",
      "منبج",
      "السفيرة",
      "دير حافر",
      "الأتارب",
    ],
  },
  {
    province: "حمص",
    districts: ["حمص", "الرستن", "القصير", "تلكلخ", "المخرم", "تدمر", "الحولة"],
  },
  {
    province: "حماة",
    districts: ["حماة", "مصياف", "محردة", "السلمية", "السقيلبية"],
  },
  {
    province: "اللاذقية",
    districts: ["اللاذقية", "جبلة", "القرداحة", "الحفة"],
  },
  {
    province: "طرطوس",
    districts: ["طرطوس", "بانياس", "صافيتا", "الدريكيش", "الشيخ بدر"],
  },
  {
    province: "إدلب",
    districts: ["إدلب", "أريحا", "جسر الشغور", "حارم", "معرة النعمان"],
  },
  { province: "درعا", districts: ["درعا", "إزرع", "الصنمين"] },
  { province: "السويداء", districts: ["السويداء", "شهبا", "صلخد"] },
  { province: "القنيطرة", districts: ["القنيطرة", "فيق"] },
  {
    province: "دير الزور",
    districts: ["دير الزور", "الميادين", "البوكمال"],
  },
  { province: "الرقة", districts: ["الرقة", "تل أبيض", "الثورة"] },
  {
    province: "الحسكة",
    districts: ["الحسكة", "القامشلي", "رأس العين", "المالكية"],
  },
] as const;

async function seedGeography() {
  const client = await pool.connect();
  let transactionOpen = false;
  let provincesAdded = 0;
  let districtsAdded = 0;

  try {
    await client.query("BEGIN");
    transactionOpen = true;

    // Serialize concurrent executions of this seed script.
    await client.query("SELECT pg_advisory_xact_lock(2130706433, 14)");

    const provinceResult = await client.query<{ id: number; name: string }>(
      "SELECT id, name FROM provinces",
    );
    const provinceIds = new Map(
      provinceResult.rows.map(({ id, name }) => [name, id]),
    );

    for (const entry of geography) {
      let provinceId = provinceIds.get(entry.province);

      if (provinceId === undefined) {
        const insertedProvince = await client.query<{ id: number }>(
          "INSERT INTO provinces (name) VALUES ($1) RETURNING id",
          [entry.province],
        );
        provinceId = insertedProvince.rows[0].id;
        provinceIds.set(entry.province, provinceId);
        provincesAdded += 1;
      }

      const districtResult = await client.query<{ name: string }>(
        "SELECT name FROM districts WHERE province_id = $1",
        [provinceId],
      );
      const existingDistricts = new Set(
        districtResult.rows.map(({ name }) => name),
      );

      for (const district of entry.districts) {
        if (existingDistricts.has(district)) {
          continue;
        }

        await client.query(
          "INSERT INTO districts (name, province_id) VALUES ($1, $2)",
          [district, provinceId],
        );
        existingDistricts.add(district);
        districtsAdded += 1;
      }
    }

    await client.query("COMMIT");
    transactionOpen = false;

    console.info(
      `Geography seed complete: ${provincesAdded} provinces and ${districtsAdded} districts added.`,
    );
  } catch (error) {
    if (transactionOpen) {
      await client.query("ROLLBACK");
    }
    throw error;
  } finally {
    client.release();
  }
}

seedGeography()
  .catch((error: unknown) => {
    console.error("Geography seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
