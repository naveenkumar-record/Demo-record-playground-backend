import { WorkflowModel, WorkflowVerificationMethod, getWorkflowModel, findWorkflowAcrossConns, generateWorkflowId } from "../models/workflow.model";
import crypto from "crypto";
import { SkillModel } from "../models/skill.model";
import { WorkflowCandidateModel, getWorkflowCandidateModel } from "../models/workflow-candidate.model";
import { MemberOrganizationModel } from "../models/member-organization.model";
import { MemberUserAccessModel } from "../models/member-user-access.model";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { sendWhatsAppVerificationInitiator } from "./whatsapp.service";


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
  notAttempted:       number;
  inProgress:         number;
  expired:            number;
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
  jobTitle?: string;
  roleType?: string;
  experienceRange?: string;
  salary?: string;
  location?: string;
  jobDescription?: string;
  startMessage?: string;
  completionMessage?: string;
  skillIds: string[];
  verificationMethod: WorkflowVerificationMethod;
  mode?: "test" | "live";
  language?: string;
  projectId?: string;
};

export type CreateWorkflowCandidateInput = {
  name: string;
  phoneNumber: string;
  role?: string;
};

const WHATSAPP_SEND_CONCURRENCY = 5;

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

  const resolvedMode = input.mode ?? "test";
  const workflow = await getWorkflowModel(resolvedMode).create({
    workflowId: generateWorkflowId(resolvedMode),
    orgId: input.orgId,
    userId,
    name: input.name,
    workflowType: input.workflowType,
    jobTitle: input.jobTitle?.trim() ?? "",
    roleType: input.roleType?.trim() ?? "",
    experienceRange: input.experienceRange?.trim() ?? "",
    salary: input.salary?.trim() ?? "",
    location: input.location?.trim() ?? "",
    jobDescription: input.jobDescription ?? "",
    startMessage: "Record Technology Labs has sent the link for your skill verification process. Kindly click on the link below and proceed with the verification to showcase and prove your skills successfully.",
    completionMessage: "You're all set! We'll review your information and reach out shortly.",
    skillIds: input.skillIds,
    verificationMethod: input.verificationMethod,
    mode: resolvedMode,
    language: input.language ?? "tamil",
    projectId: input.projectId?.trim() ?? "",
  });

  return toWorkflowItem(workflow, {});
};

export const createWorkflowCandidatesService = async (
  userId: string,
  workflowId: string,
  candidates: CreateWorkflowCandidateInput[],
  languageOverride?: string,
) => {
  const workflow = await findWorkflowAcrossConns({ workflowId });
  if (!workflow) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Workflow not found");
  }

  const role = await resolveRole(userId, workflow.orgId);
  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot add candidates");
  }

  const candidateDocs = candidates.map((candidate) => {
    const name = candidate.name.trim();
    const phoneNumber = candidate.phoneNumber.replace(/[^\d]/g, "");
    if (!name) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Candidate name is required");
    }
    if (!phoneNumber) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, `Phone number is required for ${name}`);
    }

    const candidateId = crypto.randomUUID();
    return {
      candidateId,
      workflowId,
      orgId: workflow.orgId,
      userId,
      name,
      phoneNumber,
      role: candidate.role?.trim() ?? "",
      language: languageOverride ?? workflow.language ?? "english",
      mode: workflow.mode ?? "live",
      verificationLink: buildVerificationLink(workflowId, candidateId),
    };
  });

  const CandidateModel = getWorkflowCandidateModel(workflow.mode ?? "live");
  let created;
  try {
    created = await CandidateModel.insertMany(candidateDocs, { ordered: true });
  } catch (error: any) {
    if (error?.code === 11000) {
      throw new ApiError(HTTP_STATUS.CONFLICT, "A candidate with this phone number already exists in this workflow");
    }
    throw error;
  }

  // ── Fire WhatsApp sends in the background ──────────────────────────────
  // The API returns 201 immediately after the DB insert.
  // WhatsApp delivery runs async — failures are written back to each candidate
  // document so the admin can see which sends failed in the requests page.
  void dispatchWhatsAppMessages(created, workflow.mode ?? "live", {
    orgId: workflow.orgId,
    jobTitle: workflow.jobTitle ?? "",
    location: workflow.location ?? "",
    experienceRange: workflow.experienceRange ?? "",
    language: languageOverride ?? workflow.language ?? "english",
  }).catch((err: unknown) => {
    logger.error("dispatchWhatsAppMessages: unexpected top-level crash", {
      workflowId,
      candidateCount: created.length,
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
  });

  return {
    candidates: created,
    // deliveryFailures is always 0 at response time (sends are in background).
    // The requests page shows real delivery status from the DB.
    deliveryFailures: 0,
    deliveryError: null,
  };
};

/**
 * Sends the Tamil verification initiator template to a batch of candidates.
 * Runs entirely in the background — the API has already responded 201 by the time
 * this executes. Writes sentAt / deliveryError back to each candidate document.
 *
 * Template : v2_tamil_verification_initiator_blue_collar_defualt_message
 * Variables: {{1}} name · {{2}} org · {{3}} job title · {{4}} location · {{5}} experience
 * Button   : "ஆர்வமாக உள்ளேன்!" (index 0) — payload "YES:<candidateId>"
 *
 * The webhook (webhook.controller.ts) receives the button tap and sends the link.
 * linkSentAt is therefore set by the webhook, NOT here.
 */
async function dispatchWhatsAppMessages(
  candidates: Awaited<ReturnType<typeof WorkflowCandidateModel.insertMany>>,
  mode: "test" | "live",
  workflowMeta: { orgId: string; jobTitle: string; location: string; experienceRange: string; language: string },
): Promise<void> {
  const CandidateModel = getWorkflowCandidateModel(mode);
  logger.info("dispatchWhatsAppMessages: starting batch", {
    orgId: workflowMeta.orgId,
    language: workflowMeta.language,
    candidateCount: candidates.length,
    jobTitle: workflowMeta.jobTitle,
    location: workflowMeta.location,
    experienceRange: workflowMeta.experienceRange,
  });

  // Fetch the organisation name once — used as {{2}} in the template for every candidate.
  const orgDoc = await MemberOrganizationModel.findOne(
    { orgId: workflowMeta.orgId },
    { orgName: 1 },
  ).lean();
  const orgName = orgDoc?.orgName ?? "";

  if (!orgDoc) {
    logger.warn("dispatchWhatsAppMessages: org not found in DB — using empty org name", {
      orgId: workflowMeta.orgId,
    });
  } else {
    logger.info("dispatchWhatsAppMessages: org name resolved", { orgId: workflowMeta.orgId, orgName });
  }

  await mapWithConcurrency(candidates, WHATSAPP_SEND_CONCURRENCY, async (doc) => {
    logger.info("dispatchWhatsAppMessages: sending to candidate", {
      candidateId: doc.candidateId,
      name: doc.name,
      phoneNumber: doc.phoneNumber,
    });

    try {
      const whatsappMessageId = await sendWhatsAppVerificationInitiator({
        to: doc.phoneNumber,
        candidateName: doc.name,
        orgName,
        jobTitle: workflowMeta.jobTitle,
        location: workflowMeta.location,
        experienceRange: workflowMeta.experienceRange,
        candidateId: doc.candidateId,
        language: workflowMeta.language,
      });

      await CandidateModel.updateOne(
        { candidateId: doc.candidateId },
        {
          $set: {
            whatsappMessageId,
            sentAt: new Date(),
            deliveryError: "",
            // linkSentAt is set later by webhook.controller.ts when candidate taps YES
          },
        },
      );

      logger.info("dispatchWhatsAppMessages: candidate sent successfully", {
        candidateId: doc.candidateId,
        phoneNumber: doc.phoneNumber,
        wamid: whatsappMessageId,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "WhatsApp send failed";
      const stack   = error instanceof Error ? error.stack : undefined;

      logger.error("dispatchWhatsAppMessages: send FAILED for candidate", {
        candidateId: doc.candidateId,
        name: doc.name,
        phoneNumber: doc.phoneNumber,
        error: message,
        stack,
      });

      await CandidateModel.updateOne(
        { candidateId: doc.candidateId },
        { $set: { deliveryError: message, sentAt: null } },
      ).catch((dbErr: unknown) => {
        logger.error("dispatchWhatsAppMessages: also failed to write deliveryError to DB", {
          candidateId: doc.candidateId,
          dbError: dbErr instanceof Error ? dbErr.message : String(dbErr),
        });
      });
    }
  });

  logger.info("dispatchWhatsAppMessages: batch complete", {
    orgId: workflowMeta.orgId,
    candidateCount: candidates.length,
  });
}

const buildVerificationLink = (workflowId: string, candidateId: string) =>
  `${env.verificationBaseUrl}?workflowId=${encodeURIComponent(workflowId)}&candidateId=${encodeURIComponent(candidateId)}`;

const mapWithConcurrency = async <T, TResult>(
  items: T[],
  concurrency: number,
  mapper: (item: T) => Promise<TResult>,
): Promise<TResult[]> => {
  const results: TResult[] = new Array(items.length);
  let nextIndex = 0;

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await mapper(items[currentIndex]);
    }
  });

  await Promise.all(workers);
  return results;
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
  if (mode)                  filter.mode      = mode;
  if (projectId !== undefined) filter.projectId = projectId;

  const WorkflowDbModel = getWorkflowModel(mode ?? "live");
  const [total, workflows] = await Promise.all([
    WorkflowDbModel.countDocuments(filter),
    WorkflowDbModel.find(filter)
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

  const workflowIds = workflows.map((wf) => wf.workflowId);

  type CandidateStat = { _id: { workflowId: string; status: string }; count: number };
  const candidateStats = await getWorkflowCandidateModel(mode ?? "live").aggregate<CandidateStat>([
    { $match: { workflowId: { $in: workflowIds } } },
    { $group: { _id: { workflowId: "$workflowId", status: "$status" }, count: { $sum: 1 } } },
  ]);

  const statsByWorkflow = new Map<string, Record<string, number>>();
  for (const row of candidateStats) {
    const wfId = row._id.workflowId;
    if (!statsByWorkflow.has(wfId)) statsByWorkflow.set(wfId, {});
    statsByWorkflow.get(wfId)![row._id.status] = row.count;
  }

  return {
    workflows: workflows.map((wf) => toWorkflowItem(wf, statsByWorkflow.get(wf.workflowId) ?? {})),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const toWorkflowItem = (
  workflow: {
    workflowId: string;
    name: string;
    mode: "test" | "live";
    isActive: boolean;
    workflowType: string;
    skillIds: string[];
    verificationMethod: WorkflowVerificationMethod;
    createdAt: Date;
    updatedAt: Date;
  },
  candidateStats: Record<string, number> = {},
): WorkflowItem => {
  const verifiedCount  = candidateStats["accepted"]  ?? 0;
  const notAttempted   = candidateStats["requested"] ?? 0;
  const expired        = candidateStats["expired"]   ?? 0;
  const totalRequests  = verifiedCount + notAttempted + expired;

  return {
    keyId: workflow.workflowId,
    workflowId: workflow.workflowId,
    name: workflow.name,
    mode: workflow.mode,
    environment: workflow.mode === "live" ? "PRODUCTION" : "TEST",
    isActive: workflow.isActive,
    status: workflow.isActive ? "Active" : "Paused",
    totalRequests,
    totalVerifications: verifiedCount,
    verifiedCount,
    notAttempted,
    inProgress: 0,
    expired,
    completionPercent: totalRequests > 0 ? Math.round((verifiedCount / totalRequests) * 100) : 0,
    workflowType: workflow.workflowType,
    skillIds: workflow.skillIds,
    verificationMethod: workflow.verificationMethod,
    createdAt: workflow.createdAt,
    updatedAt: workflow.updatedAt,
  };
};
