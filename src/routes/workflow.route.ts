import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { workflowValidation } from "../validations/workflow.validation";
import {
  checkWhatsApp,
  createWorkflow,
  createWorkflowCandidates,
  listWorkflowSkills,
  listWorkflows,
  searchWorkflowSkills,
} from "../controllers/workflow.controller";

const router = Router();

// All workflow routes require authentication
router.use(requireAuth);

// GET /workflows?orgId=xxx&page=1&limit=10
router.get("/", validate(workflowValidation.list), listWorkflows);
router.get("/skills/search", searchWorkflowSkills);
router.get("/skills", listWorkflowSkills);
router.post("/check-whatsapp", checkWhatsApp);
router.post("/", validate(workflowValidation.create), createWorkflow);
router.post(
  "/:workflowId/candidates",
  validate(workflowValidation.createCandidates),
  createWorkflowCandidates,
);

export default router;
