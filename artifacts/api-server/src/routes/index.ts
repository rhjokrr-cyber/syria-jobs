import { Router, type IRouter } from "express";
import healthRouter from "./health";
import provincesRouter from "./provinces";
import jobsRouter from "./jobs";

const router: IRouter = Router();

router.use(healthRouter);
router.use(provincesRouter);
router.use(jobsRouter);

export default router;
