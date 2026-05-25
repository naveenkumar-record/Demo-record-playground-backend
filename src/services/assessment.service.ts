import { AssessmentModel, AssessmentCreationMethod } from "../models/assessment.model";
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

// ── Types ────────────────────────────────────────────────────────────────────

export type AssessmentItem = {
  assessmentId:    string;
  name:            string;
  assessmentType:  string;
  description:     string;
  mode:            "test" | "live";
  isActive:        boolean;
  creationMethod:  AssessmentCreationMethod;
  // AI Step 1
  jobTitle:        string;
  jobDescription:  string;
  roleType:        string;
  experienceRange: string;
  skills:          string[];
  // AI Step 2
  questionSetType: string;
  totalMarks:      number;
  passMarks:       number;
  duration:        number;
  difficulty:      string;
  createdAt:       Date;
  updatedAt:       Date;
};

export type AssessmentListResult = {
  assessments: AssessmentItem[];
  pagination: {
    total:      number;
    page:       number;
    limit:      number;
    totalPages: number;
  };
};

export type CreateAssessmentInput = {
  orgId:          string;
  name:           string;
  assessmentType?: string;
  description?:   string;
  mode?:          "test" | "live";
  projectId?:     string;
  creationMethod: AssessmentCreationMethod;
  // AI Step 1
  jobTitle?:        string;
  jobDescription?:  string;
  roleType?:        string;
  experienceRange?: string;
  skills?:          string[];
  // AI Step 2
  questionSetType?: string;
  totalMarks?:      number;
  passMarks?:       number;
  duration?:        number;
  difficulty?:      string;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

const toAssessmentItem = (doc: {
  assessmentId:    string;
  name:            string;
  assessmentType:  string;
  description:     string;
  mode:            "test" | "live";
  isActive:        boolean;
  creationMethod:  AssessmentCreationMethod;
  jobTitle:        string;
  jobDescription:  string;
  roleType:        string;
  experienceRange: string;
  skills:          string[];
  questionSetType: string;
  totalMarks:      number;
  passMarks:       number;
  duration:        number;
  difficulty:      string;
  createdAt:       Date;
  updatedAt:       Date;
}): AssessmentItem => ({
  assessmentId:    doc.assessmentId,
  name:            doc.name,
  assessmentType:  doc.assessmentType,
  description:     doc.description,
  mode:            doc.mode,
  isActive:        doc.isActive,
  creationMethod:  doc.creationMethod,
  jobTitle:        doc.jobTitle,
  jobDescription:  doc.jobDescription,
  roleType:        doc.roleType,
  experienceRange: doc.experienceRange,
  skills:          doc.skills,
  questionSetType: doc.questionSetType,
  totalMarks:      doc.totalMarks,
  passMarks:       doc.passMarks,
  duration:        doc.duration,
  difficulty:      doc.difficulty,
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
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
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
    assessmentType:  input.assessmentType?.trim() ?? "",
    description:     input.description?.trim() ?? "",
    mode:            input.mode ?? "test",
    projectId:       input.projectId?.trim() ?? "",
    creationMethod:  input.creationMethod,
    jobTitle:        input.jobTitle?.trim() ?? "",
    jobDescription:  input.jobDescription?.trim() ?? "",
    roleType:        input.roleType?.trim() ?? "",
    experienceRange: input.experienceRange?.trim() ?? "",
    skills:          input.skills ?? [],
    questionSetType: input.questionSetType?.trim() ?? "",
    totalMarks:      input.totalMarks ?? 100,
    passMarks:       input.passMarks ?? 65,
    duration:        input.duration ?? 75,
    difficulty:      input.difficulty?.trim() ?? "",
  });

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
  if (!assessment) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Assessment not found");
  }

  assessment.isActive = !assessment.isActive;
  await assessment.save();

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
