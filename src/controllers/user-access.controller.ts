import { Response } from "express";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler } from "../helpers/async-handler";
import { apiResponse } from "../utils/api-response";
import { HTTP_STATUS } from "../constants/http.constants";
import { AUTH_MESSAGES } from "../constants/auth.constants";
import { MemberUserAccessRole } from "../models/member-user-access.model";
import {
  inviteMemberService,
  getOrgMembersService,
  updateMemberRoleService,
  removeMemberService,
  getUserOrganizationsService,
} from "../services/user-access.service";

export const getUserOrganizations = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      res
        .status(HTTP_STATUS.UNAUTHORIZED)
        .json(apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }));
      return;
    }

    const organizations = await getUserOrganizationsService(req.user.userId);

    res
      .status(HTTP_STATUS.OK)
      .json(apiResponse({ message: "Organizations fetched successfully", data: { organizations } }));
  }
);

// ─── Invite a member to a specific org ───────────────────────────────────────

export const inviteMember = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      res
        .status(HTTP_STATUS.UNAUTHORIZED)
        .json(apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }));
      return;
    }

    const { orgId, email, role } = req.body as {
      orgId: string;
      email: string;
      role: MemberUserAccessRole;
    };

    const access = await inviteMemberService(req.user.userId, orgId, email, role);

    res
      .status(HTTP_STATUS.CREATED)
      .json(apiResponse({ message: "Team member added successfully", data: access }));
  }
);

// ─── Get all members of a specific org ───────────────────────────────────────

export const getOrgMembers = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      res
        .status(HTTP_STATUS.UNAUTHORIZED)
        .json(apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }));
      return;
    }

    const orgId = req.query.orgId as string;
    const result = await getOrgMembersService(req.user.userId, orgId);

    res
      .status(HTTP_STATUS.OK)
      .json(apiResponse({ message: "Members fetched successfully", data: result }));
  }
);

// ─── Update a member's role ───────────────────────────────────────────────────

export const updateMemberRole = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      res
        .status(HTTP_STATUS.UNAUTHORIZED)
        .json(apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }));
      return;
    }

    const memberUserId = req.params.memberUserId as string;
    const { orgId, role } = req.body as { orgId: string; role: MemberUserAccessRole };

    const access = await updateMemberRoleService(req.user.userId, orgId, memberUserId, role);

    res
      .status(HTTP_STATUS.OK)
      .json(apiResponse({ message: "Member role updated successfully", data: access }));
  }
);

// ─── Remove a member from a specific org ─────────────────────────────────────

export const removeMember = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      res
        .status(HTTP_STATUS.UNAUTHORIZED)
        .json(apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }));
      return;
    }

    const memberUserId = req.params.memberUserId as string;
    const orgId = req.query.orgId as string;

    const result = await removeMemberService(req.user.userId, orgId, memberUserId);

    res
      .status(HTTP_STATUS.OK)
      .json(apiResponse({ message: "Member removed successfully", data: result }));
  }
);
