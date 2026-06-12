import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";
import { UserModel } from "../models/user.model";
import { MemberOrganizationModel, getMemberOrganizationModel } from "../models/member-organization.model";
import {
  MemberUserAccessModel,
  getMemberUserAccessModel,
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
 * Validates that `userId` has access to `orgId` in the live DB and returns their role.
 * Auth/ownership checks always run against live DB since org records are mirrored there.
 */
const validateOrgAccess = async (userId: string, orgId: string) => {
  const ownedOrg = await MemberOrganizationModel.findOne({ userId, orgId });
  if (ownedOrg) {
    return { org: ownedOrg, requesterRole: "owner" as RequesterRole };
  }

  const memberAccess = await MemberUserAccessModel.findOne({ userId, orgId });
  if (!memberAccess) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You don't have access to this organization");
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
  role: MemberUserAccessRole,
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

  // Write to live DB
  const access = await MemberUserAccessModel.create({
    orgId: org.orgId,
    userId: invitedUserId,
    email: normalizedEmail,
    role,
    invitedUserId: requesterUserId,
  });

  // Mirror to test DB — fire-and-forget so a test DB hiccup never blocks the response
  getMemberUserAccessModel("test")
    .findOneAndUpdate(
      { orgId: org.orgId, userId: invitedUserId },
      { $setOnInsert: { orgId: org.orgId, userId: invitedUserId, email: normalizedEmail, role, invitedUserId: requesterUserId } },
      { upsert: true, new: true },
    )
    .catch(() => {});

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
    .catch(() => {});

  return access;
};

// ─── Get all members of a specific org (includes org creator as owner) ───────

export const getOrgMembersService = async (requesterUserId: string, orgId: string) => {
  const { org } = await validateOrgAccess(requesterUserId, orgId);

  const creator = await UserModel.findOne({ userId: org.userId }).select("email").lean();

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
  role: MemberUserAccessRole,
) => {
  const { requesterRole } = await validateOrgAccess(requesterUserId, orgId);

  if (requesterRole === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You don't have permission to update roles");
  }

  const target = await MemberUserAccessModel.findOne({ orgId, userId: memberUserId });
  if (!target) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Member not found in this organization");
  }

  if (ROLE_RANK[requesterRole] <= ROLE_RANK[target.role as RequesterRole]) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You can only update roles of members below your rank");
  }

  if (ROLE_RANK[requesterRole] <= ROLE_RANK[role as RequesterRole]) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You cannot assign a role equal to or higher than your own");
  }

  // Update live DB
  target.role = role;
  await target.save();

  // Mirror to test DB
  await getMemberUserAccessModel("test").findOneAndUpdate(
    { orgId, userId: memberUserId },
    { $set: { role } },
  );

  return target;
};

// ─── Remove a member ─────────────────────────────────────────────────────────

export const removeMemberService = async (
  requesterUserId: string,
  orgId: string,
  memberUserId: string,
) => {
  const { requesterRole } = await validateOrgAccess(requesterUserId, orgId);

  if (requesterRole === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You don't have permission to remove members");
  }

  const target = await MemberUserAccessModel.findOne({ orgId, userId: memberUserId });
  if (!target) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Member not found in this organization");
  }

  if (ROLE_RANK[requesterRole] <= ROLE_RANK[target.role as RequesterRole]) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You can only remove members below your rank");
  }

  // Remove from both DBs
  await Promise.all([
    MemberUserAccessModel.deleteOne({ orgId, userId: memberUserId }),
    getMemberUserAccessModel("test").deleteOne({ orgId, userId: memberUserId }),
  ]);

  return { userId: memberUserId };
};

// ─── Get all organizations for a user ────────────────────────────────────────

export const getUserOrganizationsService = async (userId: string) => {
  const ownedOrg = await MemberOrganizationModel.findOne({ userId }).lean();

  const invitedOrgs = await MemberUserAccessModel.find({ userId }).select("orgId role").lean();

  const invitedOrgIds = invitedOrgs.map((a) => a.orgId);
  const invitedOrgDetails = await MemberOrganizationModel.find({
    orgId: { $in: invitedOrgIds },
  })
    .select("orgId orgName orgRole logoUrl logoCropData")
    .lean();

  const owned = ownedOrg
    ? [
        {
          orgId: ownedOrg.orgId,
          orgName: ownedOrg.orgName,
          orgRole: ownedOrg.orgRole,
          logoUrl: ownedOrg.logoUrl ?? "",
          logoCropData: ownedOrg.logoCropData ?? null,
          userRole: "owner" as const,
        },
      ]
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
