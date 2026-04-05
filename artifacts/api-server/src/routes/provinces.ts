import { Router, type IRouter } from "express";
import { db, provincesTable, districtsTable } from "@workspace/db";
import { ListProvincesResponse } from "@workspace/api-zod";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/provinces", async (req, res): Promise<void> => {
  const provinces = await db.select().from(provincesTable).orderBy(provincesTable.id);
  const districts = await db.select().from(districtsTable).orderBy(districtsTable.id);

  const result = provinces.map((p) => ({
    id: p.id,
    name: p.name,
    districts: districts
      .filter((d) => d.provinceId === p.id)
      .map((d) => ({ id: d.id, name: d.name, provinceId: d.provinceId })),
  }));

  res.json(ListProvincesResponse.parse(result));
});

export default router;
