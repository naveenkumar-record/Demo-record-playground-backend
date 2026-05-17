import { Router } from "express";
import { verifySignature } from "../middlewares/verify-signature.middleware";
import {
  acknowledgeWebhookEvents,
  getSkills,
  getWebhookEvents,
  getWebhookPendingCount,
  submitRecord,
} from "../controllers/external.controller";

const router = Router();

// All external routes are protected by HMAC signature verification
router.use(verifySignature);

// GET /api/v1/external/skills - returns all active skill ids + names
router.get("/skills", getSkills);

// POST /api/v1/external/record - submit RecordStudio record callback
router.post("/record", submitRecord);

router.get("/webhook/events", getWebhookEvents);
router.post("/webhook/ack", acknowledgeWebhookEvents);
router.get("/webhook/pending-count", getWebhookPendingCount);

export default router;
