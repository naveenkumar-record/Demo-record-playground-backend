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

// ── types ──────────────────────────────────────────────────────────────────────

export type StatTrend = {
  value: number;      // percentage change (positive = up, negative = down)
  direction: "up" | "down" | "flat";
  label: string;      // e.g. "+12%" or "-5%" or "0%"
};

export type DashboardStats = {
  journeysInitiated: number;
  completed: number;
  notAttempted: number;
  stillInProgress: number;
  expired: number;
  trends: {
    journeysInitiated: StatTrend;
    completed: StatTrend;
    notAttempted: StatTrend;
    stillInProgress: StatTrend;
    expired: StatTrend;
  };
};

// ── helpers ────────────────────────────────────────────────────────────────────

const computeTrend = (current: number, previous: number): StatTrend => {
  if (previous === 0 && current === 0) {
    return { value: 0, direction: "flat", label: "0%" };
  }
  if (previous === 0) {
    return { value: 100, direction: "up", label: "+100%" };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct > 0) return { value: pct, direction: "up", label: `+${pct}%` };
  if (pct < 0) return { value: pct, direction: "down", label: `${pct}%` };
  return { value: 0, direction: "flat", label: "0%" };
};

const countByStatus = (rows: { _id: string; count: number }[]) =>
  Object.fromEntries(rows.map((row) => [row._id, row.count]));

// ── service ────────────────────────────────────────────────────────────────────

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
    const zero = { value: 0, direction: "flat" as const, label: "0%" };
    return {
      journeysInitiated: 0,
      completed: 0,
      notAttempted: 0,
      stillInProgress: 0,
      expired: 0,
      trends: {
        journeysInitiated: zero,
        completed: zero,
        notAttempted: zero,
        stillInProgress: zero,
        expired: zero,
      },
    };
  }

  // ── date windows ───────────────────────────────────────────────────────────
  const now = new Date();
  const currentStart = new Date(now);
  currentStart.setDate(now.getDate() - 30);

  const previousStart = new Date(currentStart);
  previousStart.setDate(currentStart.getDate() - 30);
  const previousEnd = currentStart;

  type StatusCount = { _id: string; count: number };

  const baseMatch = { workflowId: { $in: workflowIds } };

  // Current period + previous period in parallel
  const [currentCounts, previousCounts] = await Promise.all([
    WorkflowCandidateModel.aggregate<StatusCount>([
      { $match: { ...baseMatch, createdAt: { $gte: currentStart, $lte: now } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    WorkflowCandidateModel.aggregate<StatusCount>([
      { $match: { ...baseMatch, createdAt: { $gte: previousStart, $lte: previousEnd } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const cur = countByStatus(currentCounts);
  const prv = countByStatus(previousCounts);

  // "completed" status = candidate finished all 3 videos
  // "accepted" is legacy / voice flow — keep supporting both
  const curCompleted    = (cur["completed"] ?? 0) + (cur["accepted"] ?? 0);
  const curNotAttempted = cur["requested"] ?? 0;
  const curExpired      = cur["expired"]   ?? 0;
  const curTotal        = curCompleted + curNotAttempted + curExpired;

  const prvCompleted    = (prv["completed"] ?? 0) + (prv["accepted"] ?? 0);
  const prvNotAttempted = prv["requested"] ?? 0;
  const prvExpired      = prv["expired"]   ?? 0;
  const prvTotal        = prvCompleted + prvNotAttempted + prvExpired;

  return {
    journeysInitiated: curTotal,
    completed: curCompleted,
    notAttempted: curNotAttempted,
    stillInProgress: 0,
    expired: curExpired,
    trends: {
      journeysInitiated: computeTrend(curTotal, prvTotal),
      completed:         computeTrend(curCompleted, prvCompleted),
      notAttempted:      computeTrend(curNotAttempted, prvNotAttempted),
      stillInProgress:   { value: 0, direction: "flat", label: "0%" },
      expired:           computeTrend(curExpired, prvExpired),
    },
  };
};
