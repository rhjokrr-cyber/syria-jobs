import { Router, type IRouter } from "express";
import healthRouter from "./health";
import provincesRouter from "./provinces";
import jobsRouter from "./jobs";
import jobSeekersRouter from "./job-seekers";
import adminRouter from "./admin";
import reportsRouter from "./reports";
import myListingsRouter from "./my-listings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(provincesRouter);
router.use(adminRouter);
router.use(reportsRouter);
router.use(jobsRouter);
router.use(jobSeekersRouter);
router.use(myListingsRouter);

export default router;
