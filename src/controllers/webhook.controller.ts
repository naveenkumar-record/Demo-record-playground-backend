import { createHmac, timingSafeEqual } from "crypto";
import type { Request, Response } from "express";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { sendWhatsAppReplyTemplate } from "../services/whatsapp.service";
import { MemberOrganizationModel } from "../models/member-organization.model";
import { WorkflowCandidateModel } from "../models/workflow-candidate.model";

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
  const mode      = req.query["hub.mode"];
  const token     = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  logger.info("Webhook: verification request received", { mode, token, challenge });

  if (mode === "subscribe" && token === env.whatsappWebhookVerifyToken) {
    logger.info("Webhook: verified successfully");
    // Must respond with the challenge as plain text/string
    res.status(200).send(String(challenge));
    return;
  }

  logger.warn("Webhook: verification FAILED — token mismatch or wrong mode", {
    receivedToken: token,
    expectedToken: env.whatsappWebhookVerifyToken,
    mode,
  });
  res.status(403).json({ error: "Forbidden" });
}

// ---------------------------------------------------------------------------
// POST /api/v1/webhooks/whatsapp
// ---------------------------------------------------------------------------
export function receiveWebhook(req: RawBodyRequest, res: Response): void {
  // ── 1. Signature verification (only if app secret is configured) ───────
  if (env.whatsappAppSecret) {
    if (!req.rawBody) {
      logger.warn("Webhook: rawBody missing — cannot verify signature, skipping check");
    } else {
      const signature = req.headers["x-hub-signature-256"] as string | undefined;
      if (!signature) {
        logger.warn("Webhook: X-Hub-Signature-256 header missing");
        res.status(403).json({ error: "Missing signature" });
        return;
      }
      if (!isValidMetaSignature(req.rawBody, signature)) {
        logger.warn("Webhook: invalid Meta signature — request rejected");
        res.status(403).json({ error: "Invalid signature" });
        return;
      }
    }
  }

  // ── 2. Respond 200 immediately so Meta never retries ──────────────────
  res.status(200).json({ status: "ok" });

  // ── 3. Process asynchronously ──────────────────────────────────────────
  logger.info("Webhook: payload received", { body: JSON.stringify(req.body) });

  void processWebhook(req.body).catch((err: unknown) => {
    logger.error("Webhook: async processing crashed", {
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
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

    const a = Buffer.from(signatureHeader);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Main async processor
// ---------------------------------------------------------------------------
async function processWebhook(body: unknown): Promise<void> {
  if (!body || typeof body !== "object") {
    logger.warn("Webhook: empty or non-object body");
    return;
  }

  const payload = body as Record<string, unknown>;
  const entry   = (payload.entry as Record<string, unknown>[] | undefined)?.[0];
  const change  = (entry?.changes as Record<string, unknown>[] | undefined)?.[0];
  const value   = change?.value as Record<string, unknown> | undefined;
  const field   = change?.field as string | undefined;

  logger.info("Webhook: processing change", { field });

  if (field !== "messages") {
    logger.info("Webhook: ignoring non-messages field", { field });
    return;
  }

  // ── Delivery status updates ────────────────────────────────────────────
  const statuses = value?.statuses as Record<string, unknown>[] | undefined;
  if (Array.isArray(statuses) && statuses.length > 0) {
    logger.info("Webhook: delivery status update", {
      status:    statuses[0].status,
      wamid:     statuses[0].id,
      recipient: statuses[0].recipient_id,
    });
    await handleStatusUpdate(statuses[0] as Record<string, unknown>);
    return;
  }

  // ── Inbound messages ───────────────────────────────────────────────────
  const messages = value?.messages as Record<string, unknown>[] | undefined;
  if (!Array.isArray(messages) || messages.length === 0) {
    logger.info("Webhook: no messages and no statuses in payload — ignoring");
    return;
  }

  const message     = messages[0] as Record<string, unknown>;
  const messageType = message.type as string | undefined;
  const from        = message.from as string | undefined;

  logger.info("Webhook: inbound message", { from, type: messageType, id: message.id });

  // Quick-reply button tap (type: "button")
  if (messageType === "button") {
    const buttonPayload = (message.button as Record<string, string> | undefined)?.payload ?? "";
    logger.info("Webhook: button payload received", { buttonPayload });
    await handleButtonPayload(buttonPayload);
    return;
  }

  // Interactive button reply (some WhatsApp clients)
  if (messageType === "interactive") {
    const interactive  = message.interactive as Record<string, unknown> | undefined;
    const buttonReply  = interactive?.button_reply as Record<string, string> | undefined;
    const nfmReply     = interactive?.nfm_reply as Record<string, string> | undefined;
    const payload      = buttonReply?.id ?? buttonReply?.payload ?? nfmReply?.response_json ?? "";
    logger.info("Webhook: interactive payload received", { payload });
    await handleButtonPayload(payload);
    return;
  }

  // Plain text fallback ("yes", "ஆம்", etc.)
  if (messageType === "text" && from) {
    const text     = (message.text as Record<string, string> | undefined)?.body?.trim().toLowerCase() ?? "";
    const YES_WORDS = new Set(["yes", "y", "yeah", "yep", "ok", "okay", "sure",
                               "हाँ", "हां", "ஆம்", "అవును", "ಹೌದು"]);
    logger.info("Webhook: text message received", { from, text });
    if (YES_WORDS.has(text)) {
      await handleYesReplyByPhone(from);
    }
    return;
  }

  logger.info("Webhook: unhandled message type", { messageType });
}

// ---------------------------------------------------------------------------
// Parse "YES:candidateId" button payloads
// ---------------------------------------------------------------------------
async function handleButtonPayload(buttonPayload: string): Promise<void> {
  if (!buttonPayload) {
    logger.warn("Webhook: empty button payload");
    return;
  }

  const colonIndex = buttonPayload.indexOf(":");
  if (colonIndex === -1) {
    logger.warn("Webhook: button payload missing colon separator", { buttonPayload });
    return;
  }

  const action      = buttonPayload.slice(0, colonIndex).toUpperCase();
  const candidateId = buttonPayload.slice(colonIndex + 1).trim();

  logger.info("Webhook: parsed button payload", { action, candidateId });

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

  logger.warn("Webhook: unknown button action", { action, buttonPayload });
}

// ---------------------------------------------------------------------------
// Text fallback: find most recent pending candidate by phone
// ---------------------------------------------------------------------------
async function handleYesReplyByPhone(phoneNumber: string): Promise<void> {
  const candidate = await WorkflowCandidateModel.findOne(
    { phoneNumber, status: "requested", linkSentAt: null },
    { candidateId: 1 },
  ).sort({ createdAt: -1 }).lean();

  if (!candidate?.candidateId) {
    logger.info("Webhook: no pending candidate found for phone", { phoneNumber });
    return;
  }

  await sendLinkToCandidate(candidate.candidateId);
}

// ---------------------------------------------------------------------------
// Core: atomically claim and send verification link
// ---------------------------------------------------------------------------
async function sendLinkToCandidate(candidateId: string): Promise<void> {
  logger.info("Webhook: attempting to send link", { candidateId });

  // Atomic claim — only succeeds if linkSentAt is still null
  const candidate = await WorkflowCandidateModel.findOneAndUpdate(
    { candidateId, linkSentAt: null },
    { $set: { linkSentAt: new Date() } },
    { new: true, select: "name phoneNumber verificationLink orgId language" },
  ).lean();

  if (!candidate) {
    logger.info("Webhook: link already claimed or candidate not found, skipping", { candidateId });
    return;
  }

  const { name, phoneNumber, verificationLink, orgId, language } = candidate as {
    name: string;
    phoneNumber: string;
    verificationLink: string;
    orgId: string;
    language: string;
  };

  if (!verificationLink || !phoneNumber) {
    logger.warn("Webhook: candidate missing verificationLink or phoneNumber", { candidateId, phoneNumber, verificationLink });
    return;
  }

  // Fetch org name for the reply template
  const orgDoc  = await MemberOrganizationModel.findOne({ orgId }, { orgName: 1 }).lean();
  const orgName = orgDoc?.orgName ?? "Company";

  logger.info("Webhook: sending reply template", { candidateId, phoneNumber, orgName, language });

  try {
    const wamid = await sendWhatsAppReplyTemplate({
      to: phoneNumber,
      orgName,
      verificationLink,
      language: language || "english",
    });

    await WorkflowCandidateModel.updateOne(
      { candidateId },
      { $set: { whatsappMessageId: wamid } },
    );

    logger.info("Webhook: verification link sent successfully", { candidateId, phoneNumber, wamid });
  } catch (error) {
    // Roll back the claim so a retry attempt can work
    await WorkflowCandidateModel.updateOne(
      { candidateId },
      { $set: { linkSentAt: null } },
    );
    logger.error("Webhook: reply template failed — claim rolled back", {
      candidateId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

// ---------------------------------------------------------------------------
// Handle delivery status updates from Meta
// ---------------------------------------------------------------------------
async function handleStatusUpdate(status: Record<string, unknown>): Promise<void> {
  const msgStatus = status.status as string | undefined;
  const wamid     = status.id as string | undefined;
  const errors    = status.errors as Record<string, unknown>[] | undefined;

  logger.info("Webhook: delivery status", { wamid, msgStatus, errors });

  if (msgStatus !== "failed" || !wamid) return;

  const errorCode    = errors?.[0]?.code as number | undefined;
  const errorTitle   = errors?.[0]?.title as string | undefined;
  const errorDetails = (errors?.[0]?.error_data as Record<string, string> | undefined)?.details ?? "";

  const isOptOut =
    errorCode === 470 ||
    errorTitle?.toLowerCase().includes("opt") ||
    errorTitle?.toLowerCase().includes("marketing");

  const deliveryError = isOptOut
    ? `Opted out (${errorCode})`
    : `Undeliverable: ${errorTitle ?? "unknown"} (${errorCode})${errorDetails ? " — " + errorDetails : ""}`;

  const result = await WorkflowCandidateModel.updateOne(
    { whatsappMessageId: wamid },
    { $set: { deliveryError } },
  );

  if (result.matchedCount > 0) {
    logger.warn("Webhook: delivery failure saved to candidate", { wamid, deliveryError });
  } else {
    logger.warn("Webhook: no candidate matched wamid", { wamid });
  }
}
