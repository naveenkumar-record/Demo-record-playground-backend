import { Router } from "express";
import { receiveWebhook, verifyWebhook } from "../controllers/webhook.controller";

const router = Router();

// Meta calls GET to verify the webhook URL (one-time setup)
router.get("/whatsapp", verifyWebhook);

// Meta calls POST on every incoming message
router.post("/whatsapp", receiveWebhook);

export default router;
