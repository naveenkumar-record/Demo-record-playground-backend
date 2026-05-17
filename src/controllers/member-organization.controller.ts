import { Response } from "express";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler } from "../helpers/async-handler";
import { apiResponse } from "../utils/api-response";
import { HTTP_STATUS } from "../constants/http.constants";
import { AUTH_MESSAGES } from "../constants/auth.constants";
import { createMemberOrganizationService } from "../services/member-organization.service";
import { MemberOrganizationModel } from "../models/member-organization.model";

export const createMemberOrganization = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      res.status(HTTP_STATUS.UNAUTHORIZED).json(
        apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS })
      );
      return;
    }

    const { orgName, orgRole } = req.body as { orgName: string; orgRole: string };

    const organization = await createMemberOrganizationService(
      req.user.userId,
      orgName,
      orgRole
    );

    res
      .status(HTTP_STATUS.CREATED)
      .json(apiResponse({ message: "Organization created successfully", data: organization }));
  }
);

export const getMyOrganization = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      res.status(HTTP_STATUS.UNAUTHORIZED).json(
        apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS })
      );
      return;
    }

    const organization = await MemberOrganizationModel.findOne({
      userId: req.user.userId,
    });

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: "Organization fetched successfully",
        data: organization,
      })
    );
  }
);
