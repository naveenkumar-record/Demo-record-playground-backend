import {
  AssessmentModel,
  AssessmentCreationMethod,
  AssessmentSection,
  CodingProblem,
  getAssessmentModel,
  resolveAssessmentModel,
} from "../models/assessment.model";
import { CandidateSessionModel }    from "../models/candidateSession.model";
import { MemberOrganizationModel }  from "../models/member-organization.model";
import { MemberUserAccessModel }    from "../models/member-user-access.model";
import { ApiError }                  from "../utils/api-error";
import { HTTP_STATUS }               from "../constants/http.constants";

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

// ── Types ─────────────────────────────────────────────────────────────────────

export type AssessmentItem = {
  assessmentId:    string;
  name:            string;
  assessmentType:  string;
  description:     string;
  mode:            "test" | "live";
  isActive:        boolean;
  isPublished:     boolean;
  creationMethod:  AssessmentCreationMethod;
  // Job Details
  jobTitle:        string;
  jobDescription:  string;
  roleType:        string;
  experienceRange: string;
  skills:          string[];
  // Question Preferences (AI)
  questionSetType: string;
  totalMarks:      number;
  passMarks:       number;
  duration:        number;
  difficulty:      string;
  // Knowledge Assessment sections
  sections:        AssessmentSection[];
  // Skill Assessment coding problems
  codingProblems:  CodingProblem[];
  createdAt:       Date;
  updatedAt:       Date;
};

export type AssessmentListResult = {
  assessments: AssessmentItem[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
};

export type CreateAssessmentInput = {
  orgId:           string;
  name:            string;
  assessmentType?: string;
  description?:    string;
  mode?:           "test" | "live";
  projectId?:      string;
  creationMethod:  AssessmentCreationMethod;
  jobTitle?:        string;
  jobDescription?:  string;
  roleType?:        string;
  experienceRange?: string;
  skills?:          string[];
  questionSetType?: string;
  totalMarks?:      number;
  passMarks?:       number;
  duration?:        number;
  difficulty?:      string;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toAssessmentItem = (doc: any): AssessmentItem => ({
  assessmentId:    doc.assessmentId,
  name:            doc.name,
  assessmentType:  doc.assessmentType,
  description:     doc.description,
  mode:            doc.mode,
  isActive:        doc.isActive,
  isPublished:     doc.isPublished ?? false,
  creationMethod:  doc.creationMethod,
  jobTitle:        doc.jobTitle,
  jobDescription:  doc.jobDescription,
  roleType:        doc.roleType,
  experienceRange: doc.experienceRange,
  skills:          doc.skills ?? [],
  questionSetType: doc.questionSetType,
  totalMarks:      doc.totalMarks,
  passMarks:       doc.passMarks,
  duration:        doc.duration,
  difficulty:      doc.difficulty,
  sections:        doc.sections        ?? [],
  codingProblems:  doc.codingProblems  ?? [],
  createdAt:       doc.createdAt,
  updatedAt:       doc.updatedAt,
});

// ── Services ──────────────────────────────────────────────────────────────────

export const listAssessmentsService = async (
  userId:     string,
  orgId:      string,
  page:       number,
  limit:      number,
  mode?:      "test" | "live",
  projectId?: string,
): Promise<AssessmentListResult> => {
  await resolveRole(userId, orgId);

  const filter: Record<string, unknown> = { orgId };
  if (mode)              filter.mode      = mode;
  if (projectId?.trim()) filter.projectId = projectId.trim();

  const AssessmentDbModel = getAssessmentModel(mode ?? "live");
  const [total, assessments] = await Promise.all([
    AssessmentDbModel.countDocuments(filter),
    AssessmentDbModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    assessments: assessments.map(toAssessmentItem),
    pagination:  { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
};

export const getAssessmentByIdService = async (
  userId:       string,
  orgId:        string,
  assessmentId: string,
): Promise<AssessmentItem> => {
  await resolveRole(userId, orgId);

  const model = await resolveAssessmentModel(assessmentId, orgId);
  const assessment = await model.findOne({ assessmentId, orgId }).lean();
  if (!assessment) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Assessment not found");
  }
  return toAssessmentItem(assessment);
};

export const createAssessmentService = async (
  userId: string,
  input:  CreateAssessmentInput,
): Promise<AssessmentItem> => {
  const role = await resolveRole(userId, input.orgId);
  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot create assessments");
  }

  const assessment = await getAssessmentModel(input.mode ?? "test").create({
    orgId:           input.orgId,
    userId,
    name:            input.name,
    assessmentType:  input.assessmentType?.trim()  ?? "",
    description:     input.description?.trim()     ?? "",
    mode:            input.mode                    ?? "test",
    projectId:       input.projectId?.trim()       ?? "",
    creationMethod:  input.creationMethod,
    jobTitle:        input.jobTitle?.trim()        ?? "",
    jobDescription:  input.jobDescription?.trim()  ?? "",
    roleType:        input.roleType?.trim()        ?? "",
    experienceRange: input.experienceRange?.trim() ?? "",
    skills:          input.skills                  ?? [],
    questionSetType: input.questionSetType?.trim() ?? "",
    totalMarks:      input.totalMarks              ?? 100,
    passMarks:       input.passMarks               ?? 65,
    duration:        input.duration                ?? 75,
    difficulty:      input.difficulty?.trim()      ?? "",
    sections:        [],
    codingProblems:  [],
  });

  return toAssessmentItem(assessment);
};

export const updateKnowledgeAssessmentService = async (
  userId:       string,
  orgId:        string,
  assessmentId: string,
  sections:     AssessmentSection[],
): Promise<AssessmentItem> => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot modify assessments");
  }

  const aModel = await resolveAssessmentModel(assessmentId, orgId);
  const assessment = await aModel.findOneAndUpdate(
    { assessmentId, orgId },
    { $set: { sections } },
    { new: true },
  ).lean();

  if (!assessment) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Assessment not found");
  return toAssessmentItem(assessment);
};

export const publishAssessmentService = async (
  userId:       string,
  orgId:        string,
  assessmentId: string,
): Promise<AssessmentItem> => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot publish assessments");
  }

  const aModel = await resolveAssessmentModel(assessmentId, orgId);
  const assessment = await aModel.findOneAndUpdate(
    { assessmentId, orgId },
    { $set: { isPublished: true, isActive: true } },
    { new: true },
  ).lean();

  if (!assessment) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Assessment not found");
  return toAssessmentItem(assessment);
};

export const toggleAssessmentActiveService = async (
  userId:       string,
  orgId:        string,
  assessmentId: string,
): Promise<AssessmentItem> => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot modify assessments");
  }

  const aModel = await resolveAssessmentModel(assessmentId, orgId);
  const assessment = await aModel.findOne({ assessmentId, orgId });
  if (!assessment) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Assessment not found");

  assessment.isActive = !assessment.isActive;
  await assessment.save();
  return toAssessmentItem(assessment);
};

export type UpdateAssessmentInput = {
  name?:            string;
  jobTitle?:        string;
  jobDescription?:  string;
  roleType?:        string;
  experienceRange?: string;
  skills?:          string[];
  questionSetType?: string;
  totalMarks?:      number;
  passMarks?:       number;
  duration?:        number;
  difficulty?:      string;
  sections?:        AssessmentSection[];
  codingProblems?:  CodingProblem[];
  isPublished?:     boolean;
};

export const updateAssessmentService = async (
  userId:       string,
  orgId:        string,
  assessmentId: string,
  input:        UpdateAssessmentInput,
): Promise<AssessmentItem> => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot modify assessments");

  const update: Record<string, unknown> = {};
  if (input.name            !== undefined) update.name            = input.name.trim();
  if (input.jobTitle        !== undefined) update.jobTitle        = input.jobTitle.trim();
  if (input.jobDescription  !== undefined) update.jobDescription  = input.jobDescription.trim();
  if (input.roleType        !== undefined) update.roleType        = input.roleType.trim();
  if (input.experienceRange !== undefined) update.experienceRange = input.experienceRange.trim();
  if (input.skills          !== undefined) update.skills          = input.skills;
  if (input.totalMarks      !== undefined) update.totalMarks      = input.totalMarks;
  if (input.passMarks       !== undefined) update.passMarks       = input.passMarks;
  if (input.duration        !== undefined) update.duration        = input.duration;
  if (input.difficulty      !== undefined) update.difficulty      = input.difficulty.trim();
  if (input.questionSetType !== undefined) update.questionSetType = input.questionSetType.trim();
  if (input.sections        !== undefined) update.sections        = input.sections;
  if (input.codingProblems  !== undefined) update.codingProblems  = input.codingProblems;
  if (input.isPublished     !== undefined) update.isPublished     = input.isPublished;

  const aModel = await resolveAssessmentModel(assessmentId, orgId);
  const assessment = await aModel.findOneAndUpdate(
    { assessmentId, orgId },
    { $set: update },
    { new: true },
  ).lean();

  if (!assessment) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Assessment not found");
  return toAssessmentItem(assessment);
};

export const deleteAssessmentService = async (
  userId:       string,
  orgId:        string,
  assessmentId: string,
): Promise<void> => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot delete assessments");
  }

  const aModel = await resolveAssessmentModel(assessmentId, orgId);
  const result = await aModel.deleteOne({ assessmentId, orgId });
  if (result.deletedCount === 0) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Assessment not found");
  }
};

// ── Overview / Dashboard ──────────────────────────────────────────────────────

type ModeLabel = "AI Powered" | "Customized" | "Smart AI";

export type AssessmentModeStats = {
  mode:       ModeLabel;
  subtitle:   string;
  created:    number;
  assigned:   number;
  completed:  number;
  avgScore:   number;
  passRate:   number;
};

export type AssessmentOverview = {
  stats: {
    totalAssessments:   number;
    assignedCandidates: number;
    completedAttempts:  number;
    averagePassRate:    number;
  };
  funnel: {
    created:   number;
    assigned:  number;
    started:   number;
    completed: number;
    passed:    number;
  };
  modeStats: AssessmentModeStats[];
};

const COMPLETED_STATUSES = ["submitted", "timed_out"] as const;
const STARTED_STATUSES   = ["in_progress", "submitted", "timed_out", "disqualified"] as const;

async function getModeStats(
  mode:     ModeLabel,
  subtitle: string,
  ids:      string[],
): Promise<AssessmentModeStats> {
  if (ids.length === 0) {
    return { mode, subtitle, created: 0, assigned: 0, completed: 0, avgScore: 0, passRate: 0 };
  }

  const filter = { assessmentStrId: { $in: ids } };

  const [assigned, completed, passed, avgArr] = await Promise.all([
    CandidateSessionModel.countDocuments(filter),
    CandidateSessionModel.countDocuments({ ...filter, status: { $in: COMPLETED_STATUSES } }),
    CandidateSessionModel.countDocuments({ ...filter, passed: true }),
    CandidateSessionModel.aggregate([
      { $match: { ...filter, score: { $exists: true, $ne: null } } },
      { $group: { _id: null, avg: { $avg: "$score" } } },
    ]),
  ]);

  return {
    mode,
    subtitle,
    created:   ids.length,
    assigned,
    completed,
    avgScore:  Math.round(avgArr[0]?.avg ?? 0),
    passRate:  completed > 0 ? Math.round((passed / completed) * 100) : 0,
  };
}

export const getAssessmentOverviewService = async (
  userId: string,
  orgId:  string,
  mode?:  "test" | "live",
): Promise<AssessmentOverview> => {
  await resolveRole(userId, orgId);

  // All assessments for this org (filtered by mode when provided)
  const assessments = await getAssessmentModel(mode ?? "live").find(
    { orgId, ...(mode ? { mode } : {}) },
    { assessmentId: 1, assessmentType: 1, creationMethod: 1 },
  ).lean();

  const totalAssessments = assessments.length;

  // Bucket assessment IDs by mode
  const aiIds:     string[] = [];
  const customIds: string[] = [];
  const smartIds:  string[] = [];

  for (const a of assessments) {
    const t = (a.assessmentType ?? "").toLowerCase();
    if (t.includes("smart"))        smartIds.push(a.assessmentId);
    else if (a.creationMethod === "ai") aiIds.push(a.assessmentId);
    else                            customIds.push(a.assessmentId);
  }

  const allIds = assessments.map((a) => a.assessmentId);

  // Parallel aggregation
  const [
    totalAssigned,
    totalStarted,
    totalCompleted,
    totalPassed,
    aiStats,
    customStats,
    smartStats,
  ] = await Promise.all([
    CandidateSessionModel.countDocuments({ assessmentStrId: { $in: allIds } }),
    CandidateSessionModel.countDocuments({ assessmentStrId: { $in: allIds }, status: { $in: STARTED_STATUSES } }),
    CandidateSessionModel.countDocuments({ assessmentStrId: { $in: allIds }, status: { $in: COMPLETED_STATUSES } }),
    CandidateSessionModel.countDocuments({ assessmentStrId: { $in: allIds }, passed: true }),
    getModeStats("AI Powered",  "JD based assessments",           aiIds),
    getModeStats("Customized",  "Manual question papers",          customIds),
    getModeStats("Smart AI",    "JD / resume / hybrid automation", smartIds),
  ]);

  return {
    stats: {
      totalAssessments,
      assignedCandidates: totalAssigned,
      completedAttempts:  totalCompleted,
      averagePassRate:    totalCompleted > 0 ? Math.round((totalPassed / totalCompleted) * 100) : 0,
    },
    funnel: {
      created:   totalAssessments,
      assigned:  totalAssigned,
      started:   totalStarted,
      completed: totalCompleted,
      passed:    totalPassed,
    },
    modeStats: [aiStats, customStats, smartStats],
  };
};
