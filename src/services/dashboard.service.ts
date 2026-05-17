import { WorkflowModel } from "../models/workflow.model";
import { MemberOrganizationModel } from "../models/member-organization.model";
import { MemberUserAccessModel } from "../models/member-user-access.model";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";

type RequesterRole = "owner" | "superadmin" | "reader";

const resolveRole = async (userId: string, orgId: string): Promise<RequesterRole> => {
  const ownedOrg = await MemberOrganizationModel.findOne({ userId, orgId });
  if (ownedOrg) return "owner";

  const memberAccess = await MemberUserAccessModel.findOne({ userId, orgId });
  if (!memberAccess) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You don't have access to this organization");
  }
  return memberAccess.role as RequesterRole;
};

export type DashboardStats = {
  journeysInitiated: number;
  completed: number;
  notAttempted: number;
  stillInProgress: number;
  expired: number;
};

export const getDashboardStatsService = async (
  userId: string,
  orgId: string,
  mode?: "test" | "live",
  projectId?: string,
): Promise<DashboardStats> => {
  await resolveRole(userId, orgId);

  const filter: Record<string, unknown> = { orgId };
  if (mode) filter.mode = mode;
  if (projectId?.trim()) filter.projectId = projectId.trim();

  const workflowCount = await WorkflowModel.countDocuments(filter);

  return {
    journeysInitiated: workflowCount * 0,
    completed: 0,
    notAttempted: 0,
    stillInProgress: 0,
    expired: 0,
  };
};
