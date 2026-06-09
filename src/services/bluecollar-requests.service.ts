import { getWorkflowCandidateModel } from "../models/workflow-candidate.model";
import { getWorkflowModel } from "../models/workflow.model";
import { getInterviewResultModel } from "../models/interview-result.model";
import { getInterviewModel } from "../models/interview.model";
import { MemberOrganizationModel } from "../models/member-organization.model";
import { MemberUserAccessModel } from "../models/member-user-access.model";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";
import { sendWhatsAppVerificationInitiator } from "./whatsapp.service";
import { logger } from "../utils/logger";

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
  mode: "test" | "live",
  filters?: { workflowId?: string; status?: string; trustLevel?: string },
): Promise<RequestListResult> => {
  await resolveOrgAccess(userId, orgId);

  const CandidateModel = getWorkflowCandidateModel(mode);
  const candidateFilter: Record<string, unknown> = { orgId, mode };
  if (filters?.workflowId) candidateFilter.workflowId = filters.workflowId;
  if (filters?.status) candidateFilter.status = filters.status;

  const [total, candidates] = await Promise.all([
    CandidateModel.countDocuments(candidateFilter),
    CandidateModel.find(candidateFilter)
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
  const WorkflowModel = getWorkflowModel(mode);
  const workflowIds = [...new Set(candidates.map((c) => c.workflowId))];
  const workflows = await WorkflowModel.find(
    { workflowId: { $in: workflowIds } },
    { _id: 0, workflowId: 1, name: 1 },
  ).lean();
  const workflowNameById = new Map(workflows.map((w) => [w.workflowId, w.name]));

  // Fetch interview results for completed candidates
  const InterviewResultModel = getInterviewResultModel(mode);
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
  mode: "test" | "live",
): Promise<RequestDetail> => {
  const CandidateModel = getWorkflowCandidateModel(mode);
  const candidate = await CandidateModel.findOne({ candidateId }).lean();
  if (!candidate) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Candidate not found");
  }

  await resolveOrgAccess(userId, candidate.orgId);

  // Workflow name
  const WorkflowModel = getWorkflowModel(mode);
  const workflow = await WorkflowModel.findOne(
    { workflowId: candidate.workflowId },
    { _id: 0, name: 1 },
  ).lean();

  // Interview result
  const InterviewResultModel = getInterviewResultModel(mode);
  const resultDoc = await InterviewResultModel.findOne({
    candidateId,
    workflowId: candidate.workflowId,
  }).lean();

  // Video URLs from the interviews collection
  let videos: VideoItem[] = [];
  let language = "";

  if (resultDoc) {
    const InterviewModel = getInterviewModel(mode);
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

// ── logs ───────────────────────────────────────────────────────────────────────

export type WhatsAppDeliveryStatus = "link_delivered" | "sent" | "failed" | "queued";

function mapWhatsAppStatus(candidate: {
  whatsappMessageId: string;
  deliveryError: string;
  sentAt: Date | null;
  linkSentAt: Date | null;
}): WhatsAppDeliveryStatus {
  if (candidate.linkSentAt) return "link_delivered";
  if (candidate.deliveryError) return "failed";
  if (candidate.whatsappMessageId) return "sent";
  return "queued";
}

function parseDeliveryError(raw: string): string {
  if (!raw) return "";
  if (raw.includes("131026")) return "Not on WhatsApp";
  if (raw.includes("470"))    return "User opted out";
  // Trim to a readable length
  return raw.length > 80 ? raw.slice(0, 80) + "…" : raw;
}

export type LogItem = {
  candidateId: string;
  candidateName: string;
  phoneNumber: string;
  role: string;
  workflowId: string;
  workflowName: string;
  language: string;
  whatsappStatus: WhatsAppDeliveryStatus;
  deliveryError: string;
  sentAt: Date | null;
  linkSentAt: Date | null;
  createdAt: Date;
};

export type LogListResult = {
  logs: LogItem[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
};

export const listLogsService = async (
  userId: string,
  orgId: string,
  page: number,
  limit: number,
  mode: "test" | "live",
  filters?: { workflowId?: string; whatsappStatus?: string },
): Promise<LogListResult> => {
  await resolveOrgAccess(userId, orgId);

  const CandidateModel = getWorkflowCandidateModel(mode);
  const filter: Record<string, unknown> = { orgId, mode };
  if (filters?.workflowId) filter.workflowId = filters.workflowId;

  const [total, candidates] = await Promise.all([
    CandidateModel.countDocuments(filter),
    CandidateModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("candidateId workflowId orgId name phoneNumber role language whatsappMessageId deliveryError sentAt linkSentAt createdAt")
      .lean(),
  ]);

  if (candidates.length === 0) {
    return { logs: [], pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } };
  }

  // Fetch workflow names
  const WorkflowModel = getWorkflowModel(mode);
  const workflowIds = [...new Set(candidates.map((c) => c.workflowId))];
  const workflows = await WorkflowModel.find(
    { workflowId: { $in: workflowIds } },
    { _id: 0, workflowId: 1, name: 1 },
  ).lean();
  const workflowNameById = new Map(workflows.map((w) => [w.workflowId, w.name]));

  let logs: LogItem[] = candidates.map((c) => ({
    candidateId:   c.candidateId,
    candidateName: c.name,
    phoneNumber:   c.phoneNumber,
    role:          c.role || "",
    workflowId:    c.workflowId,
    workflowName:  workflowNameById.get(c.workflowId) || c.workflowId,
    language:      c.language || "english",
    whatsappStatus: mapWhatsAppStatus(c),
    deliveryError:  parseDeliveryError(c.deliveryError || ""),
    sentAt:        c.sentAt,
    linkSentAt:    c.linkSentAt,
    createdAt:     c.createdAt,
  }));

  // Optional client-side WhatsApp status filter
  if (filters?.whatsappStatus) {
    logs = logs.filter((l) => l.whatsappStatus === filters.whatsappStatus);
  }

  return { logs, pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } };
};

// ── resend ─────────────────────────────────────────────────────────────────────

export const resendCandidateService = async (
  userId: string,
  candidateId: string,
  mode: "test" | "live",
): Promise<{ wamid: string }> => {
  const CandidateModel = getWorkflowCandidateModel(mode);
  const candidate = await CandidateModel.findOne({ candidateId }).lean();
  if (!candidate) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Candidate not found");
  }

  await resolveOrgAccess(userId, candidate.orgId);

  // Fetch workflow details for the message template params
  const WorkflowModel = getWorkflowModel(mode);
  const workflow = await WorkflowModel.findOne(
    { workflowId: candidate.workflowId },
    { _id: 0, jobTitle: 1, location: 1, experienceRange: 1 },
  ).lean();

  // Fetch org name for the message
  const org = await MemberOrganizationModel.findOne(
    { orgId: candidate.orgId },
    { _id: 0, orgName: 1 },
  ).lean();

  const language = candidate.language || "english";

  logger.info("Resending WhatsApp initiator", { candidateId, phoneNumber: candidate.phoneNumber, language });

  const wamid = await sendWhatsAppVerificationInitiator({
    to:              candidate.phoneNumber,
    candidateName:   candidate.name,
    orgName:         org?.orgName        || "Company",
    jobTitle:        workflow?.jobTitle   || "the role",
    location:        workflow?.location   || "Not specified",
    experienceRange: workflow?.experienceRange || "Not specified",
    candidateId:     candidate.candidateId,
    language,
  });

  // Reset delivery fields so the webhook can process the reply fresh
  await CandidateModel.updateOne(
    { candidateId },
    {
      $set: {
        whatsappMessageId: wamid,
        deliveryError: "",
        sentAt: new Date(),
        linkSentAt: null,
      },
    },
  );

  logger.info("Resend successful", { candidateId, wamid });
  return { wamid };
};
