import { Response } from "express";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler } from "../helpers/async-handler";
import { apiResponse } from "../utils/api-response";
import { HTTP_STATUS } from "../constants/http.constants";
import { AUTH_MESSAGES } from "../constants/auth.constants";
import {
  createApiKeyService,
  listApiKeysService,
  deleteApiKeyService,
  updateAssessConfigService,
} from "../services/api-key.service";

const unauthorized = (res: Response) =>
  res
    .status(HTTP_STATUS.UNAUTHORIZED)
    .json(apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }));


export const listApiKeys = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId     = String(req.query.orgId     ?? "");
    const projectId = req.query.projectId as string | undefined;
    const mode      = req.query.mode      as "test" | "live" | undefined;
    const keys = await listApiKeysService(req.user.userId, orgId, projectId, mode);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "API keys fetched successfully", data: keys }),
    );
  },
);


export const createApiKey = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId = String(req.query.orgId ?? "");
    const { name, mode, projectId, emailNotificationsEnabled } = req.body as {
      name: string;
      mode: "test" | "live";
      projectId?: string;
      emailNotificationsEnabled?: boolean;
    };

    const key = await createApiKeyService(req.user.userId, orgId, { name, mode, projectId, emailNotificationsEnabled });

    res.status(HTTP_STATUS.CREATED).json(
      apiResponse({ message: "API key created successfully", data: key }),
    );
  },
);


export const updateAssessConfig = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }
    const orgId  = String(req.query.orgId ?? "");
    const keyId  = String(req.params.keyId ?? "");
    const { assessConfig, emailNotificationsEnabled } = req.body;
    const updated = await updateAssessConfigService(req.user.userId, orgId, keyId, assessConfig, emailNotificationsEnabled);
    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Assessment configuration updated", data: updated }),
    );
  },
);

export const deleteApiKey = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId = String(req.query.orgId ?? "");
    const keyId = String(req.params.keyId ?? "");

    await deleteApiKeyService(req.user.userId, orgId, keyId);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "API key deleted successfully" }),
    );
  },
);