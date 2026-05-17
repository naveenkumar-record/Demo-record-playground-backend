import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { createMemberOrganization, getMyOrganization } from "../controllers/member-organization.controller";

const router = Router();

router.post("/create", requireAuth, createMemberOrganization);
router.get("/", requireAuth, getMyOrganization);

export default router;