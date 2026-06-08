import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { getApiKeyModel } from "../models/api-key.model";

// 5 min in production, 30 min in development (avoids clock-skew & Postman delays)
const TIMESTAMP_WINDOW_MS =
  process.env.NODE_ENV === "production"
    ? 5 * 60 * 1000
    : 30 * 60 * 1000;

export const verifySignature = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  // ── DEBUG: log every header that actually arrived ──────────────────────────
  // console.log("Incoming headers:", JSON.stringify(req.headers, null, 2));

  const apiKey    = (req.headers["x-api-key"]   as string)?.trim();
  const signature = (req.headers["x-signature"] as string)?.trim();
  const timestamp = (req.headers["x-timestamp"] as string)?.trim();

  if (!apiKey || !signature || !timestamp) {
    res.status(401).json({
      error: "Missing required headers: x-api-key, x-signature, x-timestamp",
      debug: {
        receivedApiKey:    !!apiKey,
        receivedSignature: !!signature,
        receivedTimestamp: !!timestamp,
      },
    });
    return;
  }

  const reqTime = parseInt(timestamp, 10);
  const timeDiff = Math.abs(Date.now() - reqTime);

  if (isNaN(reqTime) || timeDiff > TIMESTAMP_WINDOW_MS) {
    res.status(401).json({
      error: "Request timestamp expired",
      debug: process.env.NODE_ENV !== "production" ? {
        serverTime:    Date.now(),
        rawTimestamp:  timestamp,          // ← shows the actual string received
        receivedTime:  isNaN(reqTime) ? "NaN (non-numeric header value)" : reqTime,
        diffSeconds:   isNaN(timeDiff) ? null : Math.round(timeDiff / 1000),
        windowSeconds: TIMESTAMP_WINDOW_MS / 1000,
      } : undefined,
    });
    return;
  }

  // Derive mode from the key prefix (wc_ak_test_... vs wc_ak_live_...) so we query the correct DB.
  const keyMode: "test" | "live" = apiKey.startsWith("wc_ak_test_") ? "test" : "live";
  const record = await getApiKeyModel(keyMode).findOne(
    { apiKey, isActive: true },
    { secretKey: 1, keyId: 1, orgId: 1, mode: 1, userId: 1, projectId: 1 }
  ).lean();

  // console.log("API Key Record:", record);

  if (!record) {
    res.status(401).json({
      error: "Invalid API key",
      debug: process.env.NODE_ENV !== "production"
        ? { receivedApiKey: apiKey }
        : undefined,
    });
    return;
  }

  const hasBody = req.body && Object.keys(req.body).length > 0;
  const bodyString = hasBody
    ? JSON.stringify(req.body, Object.keys(req.body).sort())
    : "";

  const payload = `${req.method}:${req.originalUrl}:${timestamp}:${bodyString}`;

  // console.log("Server Payload:", JSON.stringify(payload));

  const expected = crypto
    .createHmac("sha256", record.secretKey)
    .update(payload)
    .digest("hex");

  // console.log("Expected Signature:", expected);
  // console.log("Received Signature:", signature);

  let sigBuffer: Buffer;
  let expBuffer: Buffer;

  try {
    sigBuffer = Buffer.from(signature, "hex");
    expBuffer = Buffer.from(expected, "hex");
  } catch {
    res.status(401).json({ error: "Invalid signature format" });
    return;
  }

  if (
    sigBuffer.length !== expBuffer.length ||
    !crypto.timingSafeEqual(sigBuffer, expBuffer)
  ) {
    res.status(401).json({ error: "Invalid signature" });
    return;
  }

  (req as any).apiKeyRecord = {
    keyId:     record.keyId,
    orgId:     record.orgId,
    userId:    record.userId,
    projectId: record.projectId ?? "",
    mode:      record.mode,
  };

  next();
};
