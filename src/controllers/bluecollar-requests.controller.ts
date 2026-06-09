import { Response } from "express";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler } from "../helpers/async-handler";
import { apiResponse } from "../utils/api-response";
import { HTTP_STATUS } from "../constants/http.constants";
import { AUTH_MESSAGES } from "../constants/auth.constants";
import { ApiError } from "../utils/api-error";
import {
  listRequestsService,
  getRequestDetailService,
  listLogsService,
  resendCandidateService,
} from "../services/bluecollar-requests.service";

const unauthorized = (res: Response) =>
  res
    .status(HTTP_STATUS.UNAUTHORIZED)
    .json(
      apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }),
    );

/**
 * GET /bluecollar/requests?orgId=xxx&page=1&limit=20
 */
export const listRequests = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId = req.query.orgId as string;
    if (!orgId?.trim()) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "orgId is required");
    }

    const page       = Math.max(1, parseInt((req.query.page  as string) || "1",  10));
    const limit      = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || "20", 10)));
    const rawMode    = req.query.mode as string | undefined;
    const mode       = rawMode === "test" ? "test" : "live";
    const workflowId = req.query.workflowId as string | undefined;
    const status     = req.query.status     as string | undefined;
    const trustLevel = req.query.trustLevel as string | undefined;

    const result = await listRequestsService(req.user.userId, orgId, page, limit, mode, {
      workflowId: workflowId?.trim() || undefined,
      status:     status?.trim()     || undefined,
      trustLevel: trustLevel?.trim() || undefined,
    });

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Requests fetched successfully", data: result }),
    );
  },
);

/**
 * GET /bluecollar/requests/:candidateId
 */
export const getRequestDetail = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const candidateId = String(req.params.candidateId || "").trim();
    if (!candidateId) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "candidateId is required");
    }

    const rawMode = req.query.mode as string | undefined;
    const mode    = rawMode === "test" ? "test" : "live";

    const detail = await getRequestDetailService(req.user.userId, candidateId, mode);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Request detail fetched successfully", data: detail }),
    );
  },
);

/**
 * GET /bluecollar/logs?orgId=xxx&page=1&limit=20&workflowId=xxx&whatsappStatus=failed
 */
export const listLogs = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId = req.query.orgId as string;
    if (!orgId?.trim()) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "orgId is required");
    }

    const page           = Math.max(1, parseInt((req.query.page  as string) || "1",  10));
    const limit          = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || "20", 10)));
    const rawMode        = req.query.mode as string | undefined;
    const mode           = rawMode === "test" ? "test" : "live";
    const workflowId     = req.query.workflowId     as string | undefined;
    const whatsappStatus = req.query.whatsappStatus as string | undefined;

    const result = await listLogsService(req.user.userId, orgId, page, limit, mode, {
      workflowId:     workflowId?.trim()     || undefined,
      whatsappStatus: whatsappStatus?.trim() || undefined,
    });

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Logs fetched successfully", data: result }),
    );
  },
);

/**
 * POST /bluecollar/logs/:candidateId/resend
 */
export const resendLog = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const candidateId = String(req.params.candidateId || "").trim();
    if (!candidateId) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "candidateId is required");
    }

    const rawMode = (req.body?.mode ?? req.query.mode) as string | undefined;
    const mode    = rawMode === "test" ? "test" : "live";

    const result = await resendCandidateService(req.user.userId, candidateId, mode);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "WhatsApp message resent successfully", data: result }),
    );
  },
);
