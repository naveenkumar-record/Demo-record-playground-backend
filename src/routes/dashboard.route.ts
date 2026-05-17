import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { dashboardValidation } from "../validations/dashboard.validation";
import { getDashboardStats } from "../controllers/dashboard.controller";

const router = Router();

router.use(requireAuth);

// GET /dashboard/stats?orgId=xxx&mode=live
router.get("/stats", validate(dashboardValidation.stats), getDashboardStats);

export default router;
