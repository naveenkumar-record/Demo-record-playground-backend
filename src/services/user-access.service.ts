import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";
import { UserModel } from "../models/user.model";
import { MemberOrganizationModel } from "../models/member-organization.model";
import {
  MemberUserAccessModel,
  MemberUserAccessRole,
} from "../models/member-user-access.model";
import { emailService } from "./email.service";
import { invitationTemplate } from "../views/email-templates";
import { env } from "../config/env";

type RequesterRole = "owner" | "superadmin" | "reader";

// Role rank — higher = more privilege (owner > superadmin > reader)
const ROLE_RANK: Record<RequesterRole, number> = {
  owner: 3,
  superadmin: 2,
  reader: 1,
};

/**
 * Validates that `userId` has access to `orgId` and returns their role.
 * - owner: record exists in `member_organization` (org creator — highest privilege)
 * - superadmin / reader: record exists in `member_user_access` with that role
 */
const validateOrgAccess = async (userId: string, orgId: string) => {
  // Check if org creator (owner — highest privilege)
  const ownedOrg = await MemberOrganizationModel.findOne({ userId, orgId });
  if (ownedOrg) {
    return { org: ownedOrg, requesterRole: "owner" as RequesterRole };
  }

  // Check invited membership
  const memberAccess = await MemberUserAccessModel.findOne({ userId, orgId });
  if (!memberAccess) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      "You don't have access to this organization"
    );
  }

  const org = await MemberOrganizationModel.findOne({ orgId });
  if (!org) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Organization not found");
  }

  return { org, requesterRole: memberAccess.role as RequesterRole };
};

// ─── Invite a member ─────────────────────────────────────────────────────────

export const inviteMemberService = async (
  requesterUserId: string,
  orgId: string,
  email: string,
  role: MemberUserAccessRole
) => {
  const normalizedEmail = email.trim().toLowerCase();
  const { org, requesterRole } = await validateOrgAccess(requesterUserId, orgId);

  if (requesterRole === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Only owners and above can invite team members");
  }

  const requester = await UserModel.findOne({ userId: requesterUserId });
  if (requester?.email === normalizedEmail) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "You cannot invite yourself");
  }

  let invitedUser = await UserModel.findOne({ email: normalizedEmail });
  const isNewUser = !invitedUser;
  if (!invitedUser) {
    invitedUser = await UserModel.create({ email: normalizedEmail });
  }

  const invitedUserId = invitedUser.userId;

  const existing = await MemberUserAccessModel.findOne({ orgId: org.orgId, userId: invitedUserId });
  if (existing) {
    throw new ApiError(HTTP_STATUS.CONFLICT, "User is already a member of this organization");
  }

  const access = await MemberUserAccessModel.create({
    orgId: org.orgId,
    userId: invitedUserId,
    email: normalizedEmail,
    role,
    invitedUserId: requesterUserId,
  });

  // Send invitation email — fire-and-forget so email failure doesn't block the response
  const loginUrl = `${env.clientUrl}/login`;
  emailService
    .sendEmail({
      to: normalizedEmail,
      subject: `You've been invited to join ${org.orgName}`,
      html: invitationTemplate({
        inviterEmail: requester?.email ?? "",
        orgName: org.orgName,
        role,
        loginUrl,
      }),
    })
    .catch(() => {
      // Email failure is non-fatal — invite was already created
    });

  return access;
};

// ─── Get all members of a specific org (includes org creator as owner) ───────

export const getOrgMembersService = async (requesterUserId: string, orgId: string) => {
  const { org } = await validateOrgAccess(requesterUserId, orgId);

  // Fetch org creator's email
  const creator = await UserModel.findOne({ userId: org.userId }).select("email").lean();

  // Normalize org creator as an owner member entry (highest privilege)
  const superAdminMember = {
    orgId: org.orgId,
    userId: org.userId,
    email: creator?.email ?? "",
    role: "owner" as const,
    invitedUserId: null,
    createdAt: org.createdAt,
    updatedAt: org.updatedAt,
  };

  const members = await MemberUserAccessModel.find({ orgId: org.orgId }).sort({ createdAt: -1 });

  return { org, members: [superAdminMember, ...members] };
};

// ─── Update a member's role ───────────────────────────────────────────────────

export const updateMemberRoleService = async (
  requesterUserId: string,
  orgId: string,
  memberUserId: string,
  role: MemberUserAccessRole
) => {
  const { requesterRole } = await validateOrgAccess(requesterUserId, orgId);

  if (requesterRole === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You don't have permission to update roles");
  }

  const target = await MemberUserAccessModel.findOne({ orgId, userId: memberUserId });
  if (!target) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Member not found in this organization");
  }

  // Ensure requester outranks the target
  if (ROLE_RANK[requesterRole] <= ROLE_RANK[target.role as RequesterRole]) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      "You can only update roles of members below your rank"
    );
  }

  // Ensure requester can assign the new role (can't grant equal/higher rank)
  if (ROLE_RANK[requesterRole] <= ROLE_RANK[role as RequesterRole]) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      "You cannot assign a role equal to or higher than your own"
    );
  }

  target.role = role;
  await target.save();

  return target;
};

// ─── Remove a member ─────────────────────────────────────────────────────────

export const removeMemberService = async (
  requesterUserId: string,
  orgId: string,
  memberUserId: string
) => {
  const { requesterRole } = await validateOrgAccess(requesterUserId, orgId);

  if (requesterRole === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You don't have permission to remove members");
  }

  const target = await MemberUserAccessModel.findOne({ orgId, userId: memberUserId });
  if (!target) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Member not found in this organization");
  }

  // Ensure requester outranks the target (owner cannot remove owner or superadmin)
  if (ROLE_RANK[requesterRole] <= ROLE_RANK[target.role as RequesterRole]) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      "You can only remove members below your rank"
    );
  }

  await MemberUserAccessModel.deleteOne({ orgId, userId: memberUserId });

  return { userId: memberUserId };
};

export const getUserOrganizationsService = async (userId: string) => {
  const ownedOrg = await MemberOrganizationModel.findOne({ userId }).lean();

  const invitedOrgs = await MemberUserAccessModel.find({ userId })
    .select("orgId role")
    .lean();

  const invitedOrgIds = invitedOrgs.map((a) => a.orgId);
  const invitedOrgDetails = await MemberOrganizationModel.find({
    orgId: { $in: invitedOrgIds },
  })
    .select("orgId orgName orgRole logoUrl logoCropData")
    .lean();

  // Org creator is always owner (highest privilege)
  const owned = ownedOrg
    ? [{
        orgId: ownedOrg.orgId,
        orgName: ownedOrg.orgName,
        orgRole: ownedOrg.orgRole,
        logoUrl: ownedOrg.logoUrl ?? "",
        logoCropData: ownedOrg.logoCropData ?? null,
        userRole: "owner" as const,
      }]
    : [];

  const invited = invitedOrgDetails.map((org) => {
    const access = invitedOrgs.find((a) => a.orgId === org.orgId);
    return {
      orgId: org.orgId,
      orgName: org.orgName,
      orgRole: org.orgRole,
      logoUrl: org.logoUrl ?? "",
      logoCropData: org.logoCropData ?? null,
      userRole: (access?.role ?? "reader") as "superadmin" | "reader",
    };
  });

  return [...owned, ...invited];
};
