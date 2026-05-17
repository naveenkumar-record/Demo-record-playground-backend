import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../helpers/async-handler";
import { apiResponse } from "../utils/api-response";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";
import { getAllSkills, getSkillEntriesByIds } from "../services/external.service";
import { WebhookStore } from "../services/webhook-store.service";

type ApiKeyRecord = {
  keyId: string;
  orgId: string;
  mode: "test" | "live";
};


const submitRecordSchema = z.object({
  courseName: z.string().trim().min(1, "courseName is required"),
  skills: z
    .array(z.string().trim().min(1))
    .min(1, "At least one skill ID is required"),
  username: z.string().trim().min(1, "username is required"),
  userEmail: z.string().trim().email("userEmail must be a valid email address"),
});

const getWebhookEventsSchema = z.object({
  limit: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .pipe(z.number().int().min(1).max(200).optional()),
  since: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .pipe(z.number().int().min(0).optional()),
});

const acknowledgeWebhookEventsSchema = z.object({
  eventIds: z
    .array(z.string().trim().min(1))
    .min(1, "At least one event ID is required"),
});


export const getSkills = asyncHandler(async (req: Request, res: Response) => {
  const skills = await getAllSkills();

  res.status(HTTP_STATUS.OK).json(
    apiResponse({
      message: "Skills fetched successfully",
      data: { skills },
    })
  );
});


export const submitRecord = asyncHandler(async (req: Request, res: Response) => {
  const apiKeyRecord = (req as any).apiKeyRecord as ApiKeyRecord;

  if (!apiKeyRecord) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized");
  }

  const parsed = submitRecordSchema.safeParse(req.body);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const firstError = Object.values(errors).flat()[0] ?? "Invalid request body";
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, firstError);
  }

  const { courseName, skills, username, userEmail } = parsed.data;
  const skillEntries = await getSkillEntriesByIds(skills);

  const webhookEventId = await WebhookStore.storeEvent(apiKeyRecord.keyId, {
    event: "record_studio.record.submitted",
    orgId: apiKeyRecord.orgId,
    keyId: apiKeyRecord.keyId,
    mode: apiKeyRecord.mode,
    courseName,
    skills: skillEntries,
    username,
    userEmail,
  });

  res.status(HTTP_STATUS.CREATED).json(
    apiResponse({
      message: "Record queued successfully",
      data: { webhookEventId },
    })
  );
});

export const getWebhookEvents = asyncHandler(async (req: Request, res: Response) => {
  const apiKeyRecord = (req as any).apiKeyRecord as ApiKeyRecord;

  if (!apiKeyRecord) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized");
  }

  const parsed = getWebhookEventsSchema.safeParse(req.query);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const firstError = Object.values(errors).flat()[0] ?? "Invalid query params";
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, firstError);
  }

  const events = await WebhookStore.getEvents(apiKeyRecord.keyId, parsed.data);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({
      message: "Webhook events fetched successfully",
      data: { events },
    })
  );
});

export const acknowledgeWebhookEvents = asyncHandler(async (req: Request, res: Response) => {
  const apiKeyRecord = (req as any).apiKeyRecord as ApiKeyRecord;

  if (!apiKeyRecord) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized");
  }

  const parsed = acknowledgeWebhookEventsSchema.safeParse(req.body);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const firstError = Object.values(errors).flat()[0] ?? "Invalid request body";
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, firstError);
  }

  const acknowledgedCount = await WebhookStore.acknowledgeEvents(
    apiKeyRecord.keyId,
    parsed.data.eventIds
  );

  res.status(HTTP_STATUS.OK).json(
    apiResponse({
      message: "Webhook events acknowledged successfully",
      data: { acknowledgedCount },
    })
  );
});

export const getWebhookPendingCount = asyncHandler(async (req: Request, res: Response) => {
  const apiKeyRecord = (req as any).apiKeyRecord as ApiKeyRecord;

  if (!apiKeyRecord) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized");
  }

  const pendingCount = await WebhookStore.getPendingCount(apiKeyRecord.keyId);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({
      message: "Webhook pending count fetched successfully",
      data: { pendingCount },
    })
  );
});
