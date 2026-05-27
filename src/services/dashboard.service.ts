import { WorkflowModel } from "../models/workflow.model";
import { WorkflowCandidateModel } from "../models/workflow-candidate.model";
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

  // Resolve workflow IDs for this org/mode/project filter
  const workflowFilter: Record<string, unknown> = { orgId };
  if (mode) workflowFilter.mode = mode;
  if (projectId?.trim()) workflowFilter.projectId = projectId.trim();

  const workflowIds = await WorkflowModel.distinct("workflowId", workflowFilter);

  if (workflowIds.length === 0) {
    return { journeysInitiated: 0, completed: 0, notAttempted: 0, stillInProgress: 0, expired: 0 };
  }

  type StatusCount = { _id: string; count: number };
  const statusCounts = await WorkflowCandidateModel.aggregate<StatusCount>([
    { $match: { workflowId: { $in: workflowIds } } },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);

  const byStatus = Object.fromEntries(statusCounts.map((row) => [row._id, row.count]));
  const completed    = byStatus["accepted"]  ?? 0;
  const notAttempted = byStatus["requested"] ?? 0;
  const expired      = byStatus["expired"]   ?? 0;

  return {
    journeysInitiated: completed + notAttempted + expired,
    completed,
    notAttempted,
    stillInProgress: 0,
    expired,
  };
};
