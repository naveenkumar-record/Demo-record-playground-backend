import { Response } from "express";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler } from "../helpers/async-handler";
import { apiResponse } from "../utils/api-response";
import { HTTP_STATUS } from "../constants/http.constants";
import { AUTH_MESSAGES } from "../constants/auth.constants";
import {
  getOrgSettingsService,
  updateOrgSettingsService,
  uploadOrgLogoService,
  deleteOrgAccountService,
  deleteOrgLogoService,
} from "../services/settings.service";
import { LogoCropData } from "../models/member-organization.model";

const unauthorized = (res: Response) =>
  res
    .status(HTTP_STATUS.UNAUTHORIZED)
    .json(apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }));

// GET /settings?orgId=xxx
export const getOrgSettings = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId = req.query.orgId as string;
    const result = await getOrgSettingsService(req.user.userId, orgId);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Settings fetched successfully", data: result })
    );
  }
);

// PATCH /settings?orgId=xxx
export const updateOrgSettings = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId = req.query.orgId as string;
    const {
      orgName,
      orgRole,
      gstNo,
      streetAddress,
      city,
      state,
      pinCode,
      country,
      logoUrl,
      logoCropData,
    } = req.body as {
      orgName?: string;
      orgRole?: string;
      gstNo?: string;
      streetAddress?: string;
      city?: string;
      state?: string;
      pinCode?: string;
      country?: string;
      logoUrl?: string;
      logoCropData?: LogoCropData;
    };

    const org = await updateOrgSettingsService(req.user.userId, orgId, {
      orgName,
      orgRole,
      gstNo,
      streetAddress,
      city,
      state,
      pinCode,
      country,
      logoUrl,
      logoCropData,
    });

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Settings updated successfully", data: org })
    );
  }
);

// POST /settings/logo?orgId=xxx  (multipart/form-data, field: "logo")
export const uploadOrgLogo = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId = req.query.orgId as string;
    const file = req.file;

    if (!file) {
      res.status(HTTP_STATUS.BAD_REQUEST).json(
        apiResponse({ success: false, message: "No file provided" })
      );
      return;
    }

    const logoUrl = await uploadOrgLogoService(
      req.user.userId,
      orgId,
      file.buffer,
      file.mimetype
    );

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Logo uploaded successfully", data: { logoUrl } })
    );
  }
);

// DELETE /settings/logo?orgId=xxx
export const deleteOrgLogo = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId = req.query.orgId as string;
    const org = await deleteOrgLogoService(req.user.userId, orgId);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Logo deleted successfully", data: org })
    );
  }
);

// DELETE /settings?orgId=xxx
export const deleteOrgAccount = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId = req.query.orgId as string;
    const result = await deleteOrgAccountService(req.user.userId, orgId);

    const message =
      result.role === "owner"
        ? "Organization deleted successfully"
        : "You have been removed from the organization";

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message, data: { role: result.role, hasOrganization: result.hasOrganization } })
    );
  }
);
