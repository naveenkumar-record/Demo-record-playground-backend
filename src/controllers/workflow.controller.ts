import { Response } from "express";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler } from "../helpers/async-handler";
import { apiResponse } from "../utils/api-response";
import { HTTP_STATUS } from "../constants/http.constants";
import { AUTH_MESSAGES } from "../constants/auth.constants";
import { ApiError } from "../utils/api-error";
import {
  createWorkflowCandidatesService,
  createWorkflowService,
  listWorkflowSkillsService,
  listWorkflowsService,
  searchWorkflowSkillsService,
} from "../services/workflow.service";
import { checkWhatsAppNumber } from "../services/whatsapp.service";

const unauthorized = (res: Response) =>
  res
    .status(HTTP_STATUS.UNAUTHORIZED)
    .json(apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }));

// GET /workflows?orgId=xxx&page=1&limit=10&mode=live
export const listWorkflows = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId     = req.query.orgId     as string;
    const page      = Math.max(1, parseInt((req.query.page  as string) || "1",  10));
    const limit     = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || "10", 10)));
    const mode      = req.query.mode      as "test" | "live" | undefined;
    const projectId = req.query.projectId as string | undefined;

    const result = await listWorkflowsService(req.user.userId, orgId, page, limit, mode, projectId);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Workflows fetched successfully", data: result }),
    );
  },
);

export const listWorkflowSkills = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const skills = await listWorkflowSkillsService();

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Skills fetched successfully", data: { skills } }),
    );
  },
);

export const searchWorkflowSkills = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const q = req.query.q;
    if (!q || typeof q !== "string") {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Search query (q) is required");
    }

    const trimmed = q.trim();
    if (trimmed.length < 1) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Search query must be at least 1 character");
    }
    if (trimmed.length > 100) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Search query must be under 100 characters");
    }
    if (/^[.*%_?\s]+$/.test(trimmed)) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invalid search pattern");
    }

    const skills = await searchWorkflowSkillsService(trimmed);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Skills search completed", data: { skills } }),
    );
  },
);

export const createWorkflow = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const workflow = await createWorkflowService(req.user.userId, req.body);

    res.status(HTTP_STATUS.CREATED).json(
      apiResponse({ message: "Workflow created successfully", data: { workflow } }),
    );
  },
);

export const createWorkflowCandidates = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const { candidates, language } = req.body as {
      candidates: { name: string; phoneNumber: string; role?: string }[];
      language?: string;
    };
    const workflowId = String(req.params.workflowId);

    const result = await createWorkflowCandidatesService(
      req.user.userId,
      workflowId,
      candidates,
      language,
    );

    const message =
      result.deliveryFailures > 0
        ? `Candidates saved, but ${result.deliveryFailures} WhatsApp message(s) failed to deliver. Check WHATSAPP_TEMPLATE_NAME / WHATSAPP_TEMPLATE_LANGUAGE in your .env.`
        : "Verification requests sent successfully";

    res.status(HTTP_STATUS.CREATED).json(
      apiResponse({
        message,
        data: {
          candidates: result.candidates,
          deliveryFailures: result.deliveryFailures,
          deliveryError: result.deliveryError,
        },
      }),
    );
  },
);

// POST /workflows/check-whatsapp
export const checkWhatsApp = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const { phoneNumber } = req.body as { phoneNumber?: string };
    if (!phoneNumber?.trim()) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "phoneNumber is required");
    }

    // Normalise: strip non-digits, prepend +91 if 10-digit Indian number
    const digits = phoneNumber.replace(/[^\d]/g, "");
    const normalised = digits.startsWith("91") ? `+${digits}` : `+91${digits}`;

    const isOnWhatsApp = await checkWhatsAppNumber(normalised);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: isOnWhatsApp ? "Number is registered on WhatsApp" : "Number is not on WhatsApp",
        data: { isOnWhatsApp, phoneNumber: normalised },
      }),
    );
  },
);
