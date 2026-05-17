import { WorkflowModel, WorkflowVerificationMethod } from "../models/workflow.model";
import { SkillModel } from "../models/skill.model";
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

export type WorkflowItem = {
  keyId:              string;
  workflowId:         string;
  name:               string;
  mode:               "test" | "live";
  environment:        "PRODUCTION" | "TEST";
  isActive:           boolean;
  status:             "Active" | "Paused";
  totalRequests:      number;   
  totalVerifications: number;   
  verifiedCount:      number;  
  completionPercent:  number;
  workflowType:       string;
  skillIds:           string[];
  verificationMethod: WorkflowVerificationMethod;
  createdAt:          Date;
  updatedAt:          Date;
};

export type WorkflowListResult = {
  workflows: WorkflowItem[];
  pagination: {
    total:      number;
    page:       number;
    limit:      number;
    totalPages: number;
  };
};

export type SkillOption = {
  skillId: string;
  name: string;
};

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type CreateWorkflowInput = {
  orgId: string;
  name: string;
  workflowType: string;
  startMessage?: string;
  completionMessage?: string;
  skillIds: string[];
  verificationMethod: WorkflowVerificationMethod;
  mode?: "test" | "live";
  projectId?: string;
};

export const listWorkflowSkillsService = async (): Promise<SkillOption[]> => {
  const skills = await SkillModel.find(
    { isActive: true },
    { _id: 0, skillId: 1, name: 1 },
  )
    .sort({ name: 1 })
    .lean();

  return skills;
};

export const searchWorkflowSkillsService = async (query: string): Promise<SkillOption[]> => {
  const trimmed = query.trim();
  const safeKeyword = escapeRegex(trimmed);
  const normalizedQuery = trimmed.toLowerCase();
  const wordBoundary = "(?:^|[^a-zA-Z0-9])";
  const endBoundary = "(?:$|[^a-zA-Z0-9])";
  const startsWithWholeWordRegex = `^${safeKeyword}${endBoundary}`;
  const containsWholeWordRegex = `${wordBoundary}${safeKeyword}${endBoundary}`;

  const partialRegex = new RegExp(safeKeyword, "i");
  const partialCount = await SkillModel.countDocuments({ name: partialRegex });
  let searchRegex = partialRegex;

  if (partialCount === 0) {
    const chars = safeKeyword.split("");
    if (chars.length <= 20) {
      const fuzzyVariants = chars.map((_, index) => {
        const copy = [...chars];
        copy[index] = ".";
        return copy.join("");
      });
      searchRegex = new RegExp([safeKeyword, ...fuzzyVariants].join("|"), "i");
    }
  }

  return SkillModel.aggregate<SkillOption>([
    { $match: { name: searchRegex, isActive: true } },
    {
      $addFields: {
        matchPriority: {
          $switch: {
            branches: [
              { case: { $eq: [{ $toLower: "$name" }, normalizedQuery] }, then: 0 },
              {
                case: {
                  $regexMatch: {
                    input: "$name",
                    regex: startsWithWholeWordRegex,
                    options: "i",
                  },
                },
                then: 1,
              },
              {
                case: {
                  $regexMatch: {
                    input: "$name",
                    regex: `\\(${safeKeyword}\\)`,
                    options: "i",
                  },
                },
                then: 2,
              },
              {
                case: {
                  $regexMatch: {
                    input: "$name",
                    regex: containsWholeWordRegex,
                    options: "i",
                  },
                },
                then: 3,
              },
              {
                case: {
                  $regexMatch: {
                    input: "$name",
                    regex: `^${safeKeyword}`,
                    options: "i",
                  },
                },
                then: 4,
              },
              {
                case: {
                  $regexMatch: {
                    input: "$name",
                    regex: safeKeyword,
                    options: "i",
                  },
                },
                then: 5,
              },
            ],
            default: 6,
          },
        },
        nameLength: { $strLenCP: "$name" },
      },
    },
    { $sort: { matchPriority: 1, nameLength: 1, name: 1 } },
    {
      $group: {
        _id: { $toLower: "$name" },
        skillId: { $first: "$skillId" },
        name: { $first: "$name" },
        matchPriority: { $first: "$matchPriority" },
        nameLength: { $first: "$nameLength" },
      },
    },
    { $sort: { matchPriority: 1, nameLength: 1, name: 1 } },
    { $limit: 20 },
    { $project: { _id: 0, skillId: 1, name: 1 } },
  ]);
};

export const createWorkflowService = async (
  userId: string,
  input: CreateWorkflowInput,
): Promise<WorkflowItem> => {
  const role = await resolveRole(userId, input.orgId);
  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot create workflows");
  }

  const activeSkills = await SkillModel.find(
    { skillId: { $in: input.skillIds }, isActive: true },
    { _id: 0, skillId: 1 },
  ).lean();
  const activeSkillIds = new Set(activeSkills.map((skill) => skill.skillId));
  const invalidSkillId = input.skillIds.find((skillId) => !activeSkillIds.has(skillId));
  if (invalidSkillId) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, `Invalid skill selected: ${invalidSkillId}`);
  }

  const workflow = await WorkflowModel.create({
    orgId: input.orgId,
    userId,
    name: input.name,
    workflowType: input.workflowType,
    startMessage: input.startMessage ?? "",
    completionMessage: input.completionMessage ?? "",
    skillIds: input.skillIds,
    verificationMethod: input.verificationMethod,
    mode: input.mode ?? "test",
    projectId: input.projectId?.trim() ?? "",
  });

  return toWorkflowItem(workflow);
};



export const listWorkflowsService = async (
  userId:     string,
  orgId:      string,
  page:       number,
  limit:      number,
  mode?:      "test" | "live",
  projectId?: string,
): Promise<WorkflowListResult> => {

  await resolveRole(userId, orgId);

  const filter: Record<string, unknown> = { orgId };
  if (mode)              filter.mode      = mode;
  if (projectId?.trim()) filter.projectId = projectId.trim();

  const [total, workflows] = await Promise.all([
    WorkflowModel.countDocuments(filter),
    WorkflowModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  if (workflows.length === 0) {
    return {
      workflows: [],
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  return {
    workflows: workflows.map(toWorkflowItem),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const toWorkflowItem = (workflow: {
  workflowId: string;
  name: string;
  mode: "test" | "live";
  isActive: boolean;
  workflowType: string;
  skillIds: string[];
  verificationMethod: WorkflowVerificationMethod;
  createdAt: Date;
  updatedAt: Date;
}): WorkflowItem => ({
  keyId: workflow.workflowId,
  workflowId: workflow.workflowId,
  name: workflow.name,
  mode: workflow.mode,
  environment: workflow.mode === "live" ? "PRODUCTION" : "TEST",
  isActive: workflow.isActive,
  status: workflow.isActive ? "Active" : "Paused",
  totalRequests: 0,
  totalVerifications: 0,
  verifiedCount: 0,
  completionPercent: 0,
  workflowType: workflow.workflowType,
  skillIds: workflow.skillIds,
  verificationMethod: workflow.verificationMethod,
  createdAt: workflow.createdAt,
  updatedAt: workflow.updatedAt,
});
