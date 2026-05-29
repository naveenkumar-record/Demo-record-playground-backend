import { WorkflowCandidateModel } from "../models/workflow-candidate.model";
import { WorkflowModel } from "../models/workflow.model";
import { InterviewResultModel } from "../models/interview-result.model";
import { InterviewModel } from "../models/interview.model";
import { MemberOrganizationModel } from "../models/member-organization.model";
import { MemberUserAccessModel } from "../models/member-user-access.model";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";

// ── auth helper ────────────────────────────────────────────────────────────────

const resolveOrgAccess = async (userId: string, orgId: string) => {
  const owned = await MemberOrganizationModel.findOne({ userId, orgId });
  if (owned) return;

  const access = await MemberUserAccessModel.findOne({ userId, orgId });
  if (!access) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You don't have access to this organization");
  }
};

// ── status mapping ─────────────────────────────────────────────────────────────

const mapStatus = (raw: string): "Completed" | "Sent" | "Expired" => {
  if (raw === "completed") return "Completed";
  if (raw === "expired") return "Expired";
  return "Sent";
};

const mapTrustLevel = (
  level: string | undefined | null,
): "High Trust" | "Low Trust" | "Pending" => {
  if (level === "High" || level === "Medium") return "High Trust";
  if (level === "Low") return "Low Trust";
  return "Pending";
};

// ── list requests ──────────────────────────────────────────────────────────────

export type RequestListItem = {
  candidateId: string;
  candidateName: string;
  phoneNumber: string;
  role: string;
  status: "Completed" | "Sent" | "Expired";
  workflowId: string;
  workflowName: string;
  requestedOn: Date;
  verdict: "Place" | "Review" | "Do Not Place" | null;
  skillScore: number | null;
  trustLevel: "High" | "Medium" | "Low" | null;
  trustBadge: "High Trust" | "Low Trust" | "Pending";
};

export type RequestListResult = {
  requests: RequestListItem[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
};

export const listRequestsService = async (
  userId: string,
  orgId: string,
  page: number,
  limit: number,
  filters?: { workflowId?: string; status?: string; trustLevel?: string },
): Promise<RequestListResult> => {
  await resolveOrgAccess(userId, orgId);

  const candidateFilter: Record<string, unknown> = { orgId };
  if (filters?.workflowId) candidateFilter.workflowId = filters.workflowId;
  if (filters?.status) candidateFilter.status = filters.status;

  const [total, candidates] = await Promise.all([
    WorkflowCandidateModel.countDocuments(candidateFilter),
    WorkflowCandidateModel.find(candidateFilter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  if (candidates.length === 0) {
    return {
      requests: [],
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  // Fetch workflow names
  const workflowIds = [...new Set(candidates.map((c) => c.workflowId))];
  const workflows = await WorkflowModel.find(
    { workflowId: { $in: workflowIds } },
    { _id: 0, workflowId: 1, name: 1 },
  ).lean();
  const workflowNameById = new Map(workflows.map((w) => [w.workflowId, w.name]));

  // Fetch interview results for completed candidates
  const candidateIds = candidates.map((c) => c.candidateId);
  const results = await InterviewResultModel.find(
    { candidateId: { $in: candidateIds } },
    { _id: 0, candidateId: 1, verdict: 1, skillScore: 1, trustLevel: 1 },
  ).lean();
  const resultByCandidateId = new Map(results.map((r) => [r.candidateId, r]));

  const requests: RequestListItem[] = candidates.map((c) => {
    const result = resultByCandidateId.get(c.candidateId);
    return {
      candidateId: c.candidateId,
      candidateName: c.name,
      phoneNumber: c.phoneNumber,
      role: c.role || "",
      status: mapStatus(c.status),
      workflowId: c.workflowId,
      workflowName: workflowNameById.get(c.workflowId) || c.workflowId,
      requestedOn: c.createdAt,
      verdict: result?.verdict ?? null,
      skillScore: result?.skillScore ?? null,
      trustLevel: result?.trustLevel ?? null,
      trustBadge: mapTrustLevel(result?.trustLevel),
    };
  });

  return {
    requests,
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
};

// ── get request detail ─────────────────────────────────────────────────────────

export type VideoItem = {
  questionIndex: number;
  videoUrl: string;
  durationSeconds: number;
};

export type RequestDetail = {
  candidateId: string;
  name: string;
  phoneNumber: string;
  role: string;
  workflowId: string;
  workflowName: string;
  status: string;
  language: string;
  completedAt: Date | null;
  createdAt: Date;
  result: {
    verdict: "Place" | "Review" | "Do Not Place";
    skillScore: number;
    trustLevel: "High" | "Medium" | "Low";
    keySignals: { title: string; description: string }[];
    skillBreakdown: { skill: string; rating: string }[];
    questions: {
      index: number;
      category: string;
      question: string;
      transcript: string;
      rating: string;
      summary: string;
    }[];
  } | null;
  videos: VideoItem[];
};

export const getRequestDetailService = async (
  userId: string,
  candidateId: string,
): Promise<RequestDetail> => {
  const candidate = await WorkflowCandidateModel.findOne({ candidateId }).lean();
  if (!candidate) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Candidate not found");
  }

  await resolveOrgAccess(userId, candidate.orgId);

  // Workflow name
  const workflow = await WorkflowModel.findOne(
    { workflowId: candidate.workflowId },
    { _id: 0, name: 1 },
  ).lean();

  // Interview result
  const resultDoc = await InterviewResultModel.findOne({
    candidateId,
    workflowId: candidate.workflowId,
  }).lean();

  // Video URLs from the interviews collection
  let videos: VideoItem[] = [];
  let language = "";

  if (resultDoc) {
    const interviews = await InterviewModel.find({ sessionId: resultDoc.sessionId })
      .sort({ questionIndex: 1 })
      .lean();

    language = interviews[0]?.language || "";
    videos = interviews.map((iv) => ({
      questionIndex: iv.questionIndex,
      videoUrl: iv.videoUrl || "",
      durationSeconds: iv.durationSeconds || 0,
    }));
  }

  return {
    candidateId: candidate.candidateId,
    name: candidate.name,
    phoneNumber: candidate.phoneNumber,
    role: candidate.role || "",
    workflowId: candidate.workflowId,
    workflowName: workflow?.name || candidate.workflowId,
    status: candidate.status,
    language,
    completedAt: candidate.completedAt,
    createdAt: candidate.createdAt,
    result: resultDoc
      ? {
          verdict: resultDoc.verdict,
          skillScore: resultDoc.skillScore,
          trustLevel: resultDoc.trustLevel,
          keySignals: resultDoc.keySignals || [],
          skillBreakdown: resultDoc.skillBreakdown || [],
          questions: resultDoc.questions || [],
        }
      : null,
    videos,
  };
};
