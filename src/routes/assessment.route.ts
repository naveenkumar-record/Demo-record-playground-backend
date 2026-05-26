import { Router }      from "express";
import { requireAuth }  from "../middlewares/auth.middleware";
import { validate }     from "../middlewares/validate.middleware";
import { assessmentValidation } from "../validations/assessment.validation";
import { assignmentValidation }  from "../validations/assessmentAssignment.validation";
import {
  listAssessments,
  getAssessmentById,
  createAssessment,
  updateSections,
  updateCodingProblems,
  publishAssessment,
  toggleAssessmentActive,
  deleteAssessment,
} from "../controllers/assessment.controller";
import {
  createAssignment,
  listAssignments,
  listOrgAssignments,
  checkDuplicates,
} from "../controllers/assessmentAssignment.controller";

const router = Router();
router.use(requireAuth);

// List / Create
router.get("/",    validate(assessmentValidation.list),   listAssessments);
router.post("/",   validate(assessmentValidation.create), createAssessment);

// ── Assignment routes (must be before /:assessmentId param routes) ────────────

// List all assignments org-wide
router.get(
  "/assignments",
  validate(assignmentValidation.listOrg),
  listOrgAssignments,
);

// Single assessment (GET before DELETE to avoid route collision)
router.get(
  "/:assessmentId",
  validate(assessmentValidation.getById),
  getAssessmentById,
);

// Knowledge Assessment sections
router.put(
  "/:assessmentId/sections",
  validate(assessmentValidation.updateSections),
  updateSections,
);

// Skill Assessment coding problems
router.put(
  "/:assessmentId/coding",
  validate(assessmentValidation.updateCodingProblems),
  updateCodingProblems,
);

// Publish
router.patch(
  "/:assessmentId/publish",
  validate(assessmentValidation.publish),
  publishAssessment,
);

// Toggle active / Delete
router.patch(
  "/:assessmentId/toggle",
  validate(assessmentValidation.toggleActive),
  toggleAssessmentActive,
);
router.delete(
  "/:assessmentId",
  validate(assessmentValidation.delete),
  deleteAssessment,
);

// ── Per-assessment assignment routes ─────────────────────────────────────────

// Check for already-assigned duplicates (preview step)
router.post(
  "/:assessmentId/assign/check",
  validate(assignmentValidation.check),
  checkDuplicates,
);

// Create an assignment batch
router.post(
  "/:assessmentId/assign",
  validate(assignmentValidation.create),
  createAssignment,
);

// List all assignment batches for an assessment
router.get(
  "/:assessmentId/assignments",
  validate(assignmentValidation.list),
  listAssignments,
);

export default router;
