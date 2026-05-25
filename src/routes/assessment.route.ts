import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { assessmentValidation } from "../validations/assessment.validation";
import {
  listAssessments,
  createAssessment,
  toggleAssessmentActive,
  deleteAssessment,
} from "../controllers/assessment.controller";

const router = Router();

router.use(requireAuth);

// GET  /assessments?orgId=xxx&page=1&limit=10&mode=live
router.get("/",    validate(assessmentValidation.list),   listAssessments);
// POST /assessments
router.post("/",   validate(assessmentValidation.create), createAssessment);
// PATCH /assessments/:assessmentId/toggle?orgId=xxx
router.patch(
  "/:assessmentId/toggle",
  validate(assessmentValidation.toggleActive),
  toggleAssessmentActive,
);
// DELETE /assessments/:assessmentId?orgId=xxx
router.delete(
  "/:assessmentId",
  validate(assessmentValidation.delete),
  deleteAssessment,
);

export default router;
