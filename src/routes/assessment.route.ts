import { Router }      from "express";
import { requireAuth }  from "../middlewares/auth.middleware";
import { validate }     from "../middlewares/validate.middleware";
import { assessmentValidation } from "../validations/assessment.validation";
import { assignmentValidation }  from "../validations/assessmentAssignment.validation";
import { questionValidation }    from "../validations/question.validation";
import {
  listAssessments,
  getAssessmentById,
  createAssessment,
  updateAssessment,
  updateSections,
  publishAssessment,
  toggleAssessmentActive,
  deleteAssessment,
  getAssessmentOverview,
  getRecentSessions,
  listSmartAiAssessments,
  getSmartAiSessions,
} from "../controllers/assessment.controller";
import {
  createAssignment,
  listAssignments,
  listOrgAssignments,
  checkDuplicates,
  getAssignmentDetail,
  getCandidateSession,
} from "../controllers/assessmentAssignment.controller";
import {
  listQuestions,
  bulkReplaceQuestions,
  addQuestion,
  updateQuestion,
  deleteQuestion,
} from "../controllers/question.controller";

const router = Router();
router.use(requireAuth);

// List / Create
router.get("/",    validate(assessmentValidation.list),   listAssessments);
router.post("/",   validate(assessmentValidation.create), createAssessment);

// Overview dashboard — must be before /:assessmentId param route
router.get("/overview", validate(assessmentValidation.overview), getAssessmentOverview);

// Recent completed sessions for dashboard
router.get("/recent-sessions", validate(assessmentValidation.recentSessions), getRecentSessions);

// Smart AI assessments list + candidate sessions
router.get("/smart-ai", validate(assessmentValidation.listSmartAi), listSmartAiAssessments);
router.get("/smart-ai/:assessmentId/sessions", validate(assessmentValidation.smartAiSessions), getSmartAiSessions);

// ── Assignment routes (must be before /:assessmentId param routes) ────────────

// List all assignments org-wide
router.get(
  "/assignments",
  validate(assignmentValidation.listOrg),
  listOrgAssignments,
);

// Single assignment detail (with pass/fail enrichment from sessions)
router.get(
  "/assignments/:assignmentId",
  validate(assignmentValidation.detail),
  getAssignmentDetail,
);

// Full candidate session analytics
router.get(
  "/candidate-session/:candidateId",
  validate(assignmentValidation.candidateSession),
  getCandidateSession,
);

// Single assessment (GET before DELETE to avoid route collision)
router.get(
  "/:assessmentId",
  validate(assessmentValidation.getById),
  getAssessmentById,
);

// Update assessment metadata
router.put(
  "/:assessmentId",
  validate(assessmentValidation.update),
  updateAssessment,
);

// Knowledge Assessment sections
router.put(
  "/:assessmentId/sections",
  validate(assessmentValidation.updateSections),
  updateSections,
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

// ── Question routes ───────────────────────────────────────────────────────────

router.get(
  "/:assessmentId/questions",
  validate(questionValidation.list),
  listQuestions,
);

router.put(
  "/:assessmentId/questions",
  validate(questionValidation.bulkReplace),
  bulkReplaceQuestions,
);

router.post(
  "/:assessmentId/questions",
  validate(questionValidation.add),
  addQuestion,
);

router.put(
  "/:assessmentId/questions/:questionId",
  validate(questionValidation.update),
  updateQuestion,
);

router.delete(
  "/:assessmentId/questions/:questionId",
  validate(questionValidation.delete),
  deleteQuestion,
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
