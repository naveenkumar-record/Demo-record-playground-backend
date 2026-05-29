import {
  AssessmentModel,
  AssessmentCreationMethod,
  AssessmentSection,
  CodingProblem,
} from "../models/assessment.model";
import { MemberOrganizationModel } from "../models/member-organization.model";
import { MemberUserAccessModel }   from "../models/member-user-access.model";
import { ApiError }                 from "../utils/api-error";
import { HTTP_STATUS }              from "../constants/http.constants";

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

  const [total, assessments] = await Promise.all([
    AssessmentModel.countDocuments(filter),
    AssessmentModel.find(filter)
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

  const assessment = await AssessmentModel.findOne({ assessmentId, orgId }).lean();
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

  const assessment = await AssessmentModel.create({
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

  const assessment = await AssessmentModel.findOneAndUpdate(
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

  const assessment = await AssessmentModel.findOneAndUpdate(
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

  const assessment = await AssessmentModel.findOne({ assessmentId, orgId });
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

  const assessment = await AssessmentModel.findOneAndUpdate(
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

  const result = await AssessmentModel.deleteOne({ assessmentId, orgId });
  if (result.deletedCount === 0) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Assessment not found");
  }
};
