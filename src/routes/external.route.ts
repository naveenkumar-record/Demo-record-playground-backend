import { Router } from "express";
import { verifySignature } from "../middlewares/verify-signature.middleware";
import {
  acknowledgeWebhookEvents,
  assignCandidates,
  createExternalAssessment,
  getWebhookEvents,
  getWebhookPendingCount,
  submitCandidate,
  submitRecord,
} from "../controllers/external.controller";

const router = Router();

// All external routes are protected by HMAC signature verification
router.use(verifySignature);

// POST /api/v1/external/record
router.post("/record", submitRecord);

// POST /api/v1/external/assessments               - create a new assessment
// POST /api/v1/external/assessments/:id/assign    - assign candidates to an existing assessment
// POST /api/v1/external/candidates                - submit a candidate profile (assessmentId optional)
router.post("/assessments", createExternalAssessment);
router.post("/assessments/:assessmentId/assign", assignCandidates);
router.post("/candidates", submitCandidate);

// Webhook
router.get("/webhook/events", getWebhookEvents);
router.post("/webhook/ack", acknowledgeWebhookEvents);
router.get("/webhook/pending-count", getWebhookPendingCount);

export default router;
