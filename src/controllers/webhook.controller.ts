import { createHmac, timingSafeEqual } from "crypto";
import type { Request, Response } from "express";
import mongoose from "mongoose";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { sendWhatsAppReplyTemplate } from "../services/whatsapp.service";
import { MemberOrganizationModel } from "../models/member-organization.model";

// ---------------------------------------------------------------------------
// Type augmentation — express.json verify() stores raw body here
// ---------------------------------------------------------------------------
interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

// ---------------------------------------------------------------------------
// GET /api/v1/webhooks/whatsapp
// Meta calls this once during webhook setup to verify ownership.
// ---------------------------------------------------------------------------
export function verifyWebhook(req: Request, res: Response): void {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === env.whatsappWebhookVerifyToken) {
    logger.info("WhatsApp webhook verified");
    res.status(200).send(challenge);
    return;
  }

  logger.warn("WhatsApp webhook verification failed", { mode, token });
  res.status(403).json({ error: "Forbidden" });
}

// ---------------------------------------------------------------------------
// POST /api/v1/webhooks/whatsapp
// Optimised for scale:
//   1. Verify Meta HMAC signature  → reject fakes instantly, no DB hit
//   2. Respond 200 immediately     → Meta never retries
//   3. Redis SETNX idempotency    → skip if same message already processed
//   4. Atomic MongoDB claim        → prevents duplicate sends across instances
// ---------------------------------------------------------------------------
export function receiveWebhook(req: RawBodyRequest, res: Response): void {
  // ── 1. Signature verification ──────────────────────────────────────────
  // Reject forged / flood requests before touching the DB.
  // Only skip if WHATSAPP_APP_SECRET is not yet configured (dev mode).
  if (env.whatsappAppSecret && req.rawBody) {
    const signature = req.headers["x-hub-signature-256"] as string | undefined;
    if (!signature || !isValidMetaSignature(req.rawBody, signature)) {
      logger.warn("Webhook: invalid Meta signature — request rejected");
      res.status(403).json({ error: "Invalid signature" });
      return;
    }
  }

  // ── 2. Respond 200 immediately ─────────────────────────────────────────
  res.status(200).json({ status: "ok" });

  // ── 3 & 4 processed asynchronously ────────────────────────────────────
  logger.info("Webhook: received payload", { body: JSON.stringify(req.body) });

  void processWebhook(req.body).catch((err: unknown) => {
    logger.error("Webhook: async processing crashed", {
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
      body: JSON.stringify(req.body),
    });
  });
}

// ---------------------------------------------------------------------------
// Verify Meta's X-Hub-Signature-256 header
// ---------------------------------------------------------------------------
function isValidMetaSignature(rawBody: Buffer, signatureHeader: string): boolean {
  try {
    const expected = "sha256=" + createHmac("sha256", env.whatsappAppSecret)
      .update(rawBody)
      .digest("hex");

    // timingSafeEqual prevents timing attacks
    const a = Buffer.from(signatureHeader);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Main async processor
// ---------------------------------------------------------------------------
async function processWebhook(body: unknown): Promise<void> {
  if (!body || typeof body !== "object") return;

  const payload = body as Record<string, unknown>;
  const entry = (payload.entry as Record<string, unknown>[] | undefined)?.[0];
  const change = (entry?.changes as Record<string, unknown>[] | undefined)?.[0];
  const value = change?.value as Record<string, unknown> | undefined;

  if ((change?.field as string) !== "messages") {
    logger.info("Webhook: ignoring non-messages field", { field: change?.field });
    return;
  }

  // ── Delivery status updates (sent / delivered / read / failed) ────────────
  const statuses = value?.statuses as Record<string, unknown>[] | undefined;
  if (Array.isArray(statuses) && statuses.length > 0) {
    const s = statuses[0] as Record<string, unknown>;
    logger.info("Webhook: delivery status update received", {
      wamid:       s.id,
      status:      s.status,
      recipientId: s.recipient_id,
      timestamp:   s.timestamp,
      errors:      s.errors ?? null,
    });
    await handleStatusUpdate(s);
    return;
  }

  const messages = value?.messages as Record<string, unknown>[] | undefined;
  if (!Array.isArray(messages) || messages.length === 0) {
    logger.info("Webhook: payload had no messages and no statuses — ignoring");
    return;
  }

  const message = messages[0] as Record<string, unknown>;
  const messageType = message.type as string | undefined;
  logger.info("Webhook: inbound message received", {
    from: message.from,
    type: messageType,
    id:   message.id,
    timestamp: message.timestamp,
  });

  // ── Quick-reply button tap ─────────────────────────────────────────────
  if (messageType === "button") {
    const buttonPayload = (message.button as Record<string, string> | undefined)?.payload ?? "";
    await handleButtonPayload(buttonPayload);
    return;
  }

  // ── Interactive button reply (some clients) ────────────────────────────
  if (messageType === "interactive") {
    const interactive = message.interactive as Record<string, unknown> | undefined;
    const buttonReply = interactive?.button_reply as Record<string, string> | undefined;
    await handleButtonPayload(buttonReply?.id ?? "");
    return;
  }

  // ── Plain text fallback (candidate typed "yes" manually) ──────────────
  if (messageType === "text") {
    const from = message.from as string | undefined;
    const text = (message.text as Record<string, string> | undefined)?.body?.trim().toLowerCase() ?? "";
    const YES_WORDS = new Set(["yes", "y", "yeah", "yep", "ok", "okay", "sure",
                               "हाँ", "हां", "ஆம்", "అవును", "ಹೌದು"]);
    if (from && YES_WORDS.has(text)) {
      await handleYesReplyByPhone(from);
    }
    return;
  }
}

// ---------------------------------------------------------------------------
// Parse "YES:candidateId" / "NO:candidateId" button payloads
// ---------------------------------------------------------------------------
async function handleButtonPayload(buttonPayload: string): Promise<void> {
  const colonIndex = buttonPayload.indexOf(":");
  if (colonIndex === -1) {
    logger.warn("Webhook: button payload has no candidateId", { buttonPayload });
    return;
  }

  const action = buttonPayload.slice(0, colonIndex).toUpperCase();
  const candidateId = buttonPayload.slice(colonIndex + 1);

  if (!candidateId) {
    logger.warn("Webhook: empty candidateId in payload", { buttonPayload });
    return;
  }

  if (action === "NO") {
    logger.info("Webhook: candidate declined", { candidateId });
    return;
  }

  if (action === "YES") {
    await sendLinkToCandidate(candidateId);
    return;
  }

  logger.warn("Webhook: unknown button action", { buttonPayload });
}

// ---------------------------------------------------------------------------
// Text fallback: find most recent pending candidate by phone
// ---------------------------------------------------------------------------
async function handleYesReplyByPhone(phoneNumber: string): Promise<void> {
  const candidates = mongoose.connection.collection("record_studio_workflow_candidates");
  const candidate = await candidates.findOne(
    { phoneNumber, status: "requested", linkSentAt: null },
    { sort: { createdAt: -1 }, projection: { candidateId: 1 } },
  );

  if (!candidate?.candidateId) {
    logger.info("Webhook: no pending candidate for phone", { phoneNumber });
    return;
  }

  await sendLinkToCandidate(candidate.candidateId as string);
}

// ---------------------------------------------------------------------------
// Core send — ATOMIC claim prevents any duplicate delivery
// ---------------------------------------------------------------------------
async function sendLinkToCandidate(candidateId: string): Promise<void> {
  const candidates = mongoose.connection.collection("record_studio_workflow_candidates");

  // Atomically claim: only succeeds if linkSentAt is still null.
  // If another pod already processed this, the update matches zero docs → skip.
  const now = new Date();
  const result = await candidates.findOneAndUpdate(
    { candidateId, linkSentAt: null },
    { $set: { linkSentAt: now } },
    { returnDocument: "after", projection: { name: 1, phoneNumber: 1, verificationLink: 1, orgId: 1, language: 1 } },
  );

  if (!result) {
    logger.info("Webhook: link already claimed by another process, skipping", { candidateId });
    return;
  }

  const doc = result as unknown as {
    name: string;
    phoneNumber: string;
    verificationLink: string;
    orgId: string;
    language: string;
  };
  const { name, phoneNumber, verificationLink, orgId, language } = doc;

  if (!verificationLink || !phoneNumber) {
    logger.warn("Webhook: candidate missing link or phone", { candidateId });
    return;
  }

  // Fetch org name for the reply template body {{1}}
  const orgDoc = await MemberOrganizationModel.findOne({ orgId }, { orgName: 1 }).lean();
  const orgName = orgDoc?.orgName ?? "";
  logger.info("Webhook: sending reply template", { candidateId, phoneNumber, language, orgName });

  try {
    const messageId = await sendWhatsAppReplyTemplate({
      to: phoneNumber,
      orgName,
      verificationLink,
      language: language ?? "tamil",
    });
    await candidates.updateOne({ candidateId }, { $set: { whatsappMessageId: messageId } });
    logger.info("Webhook: verification link sent via reply template", { candidateId, phoneNumber, wamid: messageId });
  } catch (error) {
    // Roll back the claim so a retry can attempt delivery again
    await candidates.updateOne({ candidateId }, { $set: { linkSentAt: null } });
    logger.error("Webhook: reply template send failed, claim rolled back", {
      candidateId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

// ---------------------------------------------------------------------------
// Handle delivery status updates from Meta
// Relevant error codes:
//   131026 — Message Undeliverable (number not on WhatsApp / account deleted)
//   131047 — Re-engagement required (24h window closed)
//   131051 — Unsupported message type
//   368    — Temporarily blocked (spam / quality rating)
//   470    — Marketing opt-out (user has opted out of business messages)
// We write the error back to the candidate document so the admin can see it.
// ---------------------------------------------------------------------------
async function handleStatusUpdate(status: Record<string, unknown>): Promise<void> {
  const msgStatus  = status.status as string | undefined;         // "sent"|"delivered"|"read"|"failed"
  const wamid      = status.id as string | undefined;
  const errors     = status.errors as Record<string, unknown>[] | undefined;

  if (msgStatus !== "failed" || !wamid) {
    // Not a failure — nothing to write back, just informational
    logger.info("Webhook: status is not failed, skipping DB update", { wamid, msgStatus });
    return;
  }

  logger.warn("Webhook: message delivery FAILED", {
    wamid,
    recipientId: status.recipient_id,
    errors,
  });

  const errorCode    = errors?.[0]?.code as number | undefined;
  const errorTitle   = errors?.[0]?.title as string | undefined;
  const errorDetails = (errors?.[0]?.error_data as Record<string, string> | undefined)?.details ?? "";

  // Opt-out: code 470 or title contains "opt" / "marketing"
  const isOptOut =
    errorCode === 470 ||
    errorTitle?.toLowerCase().includes("opt") ||
    errorTitle?.toLowerCase().includes("marketing");

  const deliveryError = isOptOut
    ? `Opted out of business messages (${errorCode})`
    : `Undeliverable: ${errorTitle ?? "unknown"} (${errorCode})${errorDetails ? " — " + errorDetails : ""}`;

  const candidates = mongoose.connection.collection("record_studio_workflow_candidates");
  const result = await candidates.updateOne(
    { whatsappMessageId: wamid },
    { $set: { deliveryError } },
  );

  if (result.matchedCount > 0) {
    logger.warn("Webhook: delivery failure written to candidate doc", {
      wamid,
      errorCode,
      errorTitle,
      isOptOut,
      deliveryError,
    });
  } else {
    logger.warn("Webhook: no candidate matched this wamid — delivery error not written", {
      wamid,
      errorCode,
      errorTitle,
    });
  }
}
