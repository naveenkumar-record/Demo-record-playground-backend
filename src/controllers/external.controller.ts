import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../helpers/async-handler";
import { apiResponse } from "../utils/api-response";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";
import { getSkillEntriesByIds } from "../services/external.service";
import { WebhookStore } from "../services/webhook-store.service";
import { AssessmentModel } from "../models/assessment.model";
import { createAssignmentService } from "../services/assessmentAssignment.service";
import { CandidateProfileModel } from "../models/candidateProfile.model";
import { emailService } from "../services/email.service";
import { assessmentInviteTemplate } from "../views/email-templates";
import { logger } from "../utils/logger";

type ApiKeyRecord = {
  keyId:     string;
  orgId:     string;
  userId:    string;
  projectId: string;
  mode:      "test" | "live";
};


const submitRecordSchema = z.object({
  courseName: z.string().trim().min(1, "courseName is required"),
  skills: z
    .array(z.string().trim().min(1))
    .min(1, "At least one skill ID is required"),
  username: z.string().trim().min(1, "username is required"),
  userEmail: z.string().trim().email("userEmail must be a valid email address"),
});

const getWebhookEventsSchema = z.object({
  limit: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .pipe(z.number().int().min(1).max(200).optional()),
  since: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .pipe(z.number().int().min(0).optional()),
});

const acknowledgeWebhookEventsSchema = z.object({
  eventIds: z
    .array(z.string().trim().min(1))
    .min(1, "At least one event ID is required"),
});


export const submitRecord = asyncHandler(async (req: Request, res: Response) => {
  const apiKeyRecord = (req as any).apiKeyRecord as ApiKeyRecord;

  if (!apiKeyRecord) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized");
  }

  const parsed = submitRecordSchema.safeParse(req.body);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const firstError = Object.values(errors).flat()[0] ?? "Invalid request body";
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, firstError);
  }

  const { courseName, skills, username, userEmail } = parsed.data;
  const skillEntries = await getSkillEntriesByIds(skills);

  const webhookEventId = await WebhookStore.storeEvent(apiKeyRecord.keyId, {
    event: "record_studio.record.submitted",
    orgId: apiKeyRecord.orgId,
    keyId: apiKeyRecord.keyId,
    mode: apiKeyRecord.mode,
    courseName,
    skills: skillEntries,
    username,
    userEmail,
  });

  res.status(HTTP_STATUS.CREATED).json(
    apiResponse({
      message: "Record queued successfully",
      data: { webhookEventId },
    })
  );
});

export const getWebhookEvents = asyncHandler(async (req: Request, res: Response) => {
  const apiKeyRecord = (req as any).apiKeyRecord as ApiKeyRecord;

  if (!apiKeyRecord) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized");
  }

  const parsed = getWebhookEventsSchema.safeParse(req.query);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const firstError = Object.values(errors).flat()[0] ?? "Invalid query params";
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, firstError);
  }

  const events = await WebhookStore.getEvents(apiKeyRecord.keyId, parsed.data);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({
      message: "Webhook events fetched successfully",
      data: { events },
    })
  );
});

export const acknowledgeWebhookEvents = asyncHandler(async (req: Request, res: Response) => {
  const apiKeyRecord = (req as any).apiKeyRecord as ApiKeyRecord;

  if (!apiKeyRecord) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized");
  }

  const parsed = acknowledgeWebhookEventsSchema.safeParse(req.body);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const firstError = Object.values(errors).flat()[0] ?? "Invalid request body";
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, firstError);
  }

  const acknowledgedCount = await WebhookStore.acknowledgeEvents(
    apiKeyRecord.keyId,
    parsed.data.eventIds
  );

  res.status(HTTP_STATUS.OK).json(
    apiResponse({
      message: "Webhook events acknowledged successfully",
      data: { acknowledgedCount },
    })
  );
});

export const getWebhookPendingCount = asyncHandler(async (req: Request, res: Response) => {
  const apiKeyRecord = (req as any).apiKeyRecord as ApiKeyRecord;

  if (!apiKeyRecord) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized");
  }

  const pendingCount = await WebhookStore.getPendingCount(apiKeyRecord.keyId);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({
      message: "Webhook pending count fetched successfully",
      data: { pendingCount },
    })
  );
});

// ── Create Assessment ─────────────────────────────────────────────────────────

const createAssessmentSchema = z.object({
  // Mandatory
  assessmentName:  z.string().trim().min(1, "assessmentName is required").max(150),
  assessmentType:  z.enum(
    ["Knowledge Assessment", "Skill Assessment", "AI Powered Assessment"],
    { errorMap: () => ({ message: 'assessmentType must be "Knowledge Assessment", "Skill Assessment", or "AI Powered Assessment"' }) }
  ),
  jobTitle:        z.string().trim().min(1, "jobTitle is required").max(150),
  totalMarks:      z.number({ required_error: "totalMarks is required" }).min(1, "totalMarks must be at least 1"),
  passMarks:       z.number({ required_error: "passMarks is required" }).min(0, "passMarks must be at least 0"),
  duration:        z.number({ required_error: "duration is required" }).min(1, "duration must be at least 1 minute"),
  difficulty:      z.enum(
    ["Easy", "Medium", "Hard"],
    { errorMap: () => ({ message: 'difficulty must be "Easy", "Medium", or "Hard"' }) }
  ),
  // Optional
  description:     z.string().trim().max(500).optional().default(""),
  jobDescription:  z.string().trim().max(1500).optional().default(""),
  roleType:        z.string().trim().max(80).optional().default(""),
  experienceRange: z.string().trim().max(50).optional().default(""),
  questionSetType: z.string().trim().max(80).optional().default(""),
  skills: z
    .array(z.object({
      id:   z.string().trim().min(1, "skill id is required"),
      name: z.string().trim().min(1, "skill name is required"),
    }))
    .max(5)
    .optional()
    .default([]),
}).refine(
  (d) => d.passMarks <= d.totalMarks,
  { message: "passMarks cannot exceed totalMarks", path: ["passMarks"] }
);

export const createExternalAssessment = asyncHandler(async (req: Request, res: Response) => {
  const apiKeyRecord = (req as any).apiKeyRecord as ApiKeyRecord;

  if (!apiKeyRecord) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized");
  }

  const parsed = createAssessmentSchema.safeParse(req.body);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const firstError = Object.values(errors).flat()[0] ?? "Invalid request body";
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, firstError);
  }

  const {
    assessmentName, assessmentType, description,
    jobTitle, jobDescription, roleType, experienceRange,
    questionSetType, skills, totalMarks, passMarks, duration, difficulty,
  } = parsed.data;

  const assessment = await AssessmentModel.create({
    orgId:           apiKeyRecord.orgId,
    userId:          apiKeyRecord.userId,
    projectId:       apiKeyRecord.projectId ?? "",
    mode:            apiKeyRecord.mode,
    name:            assessmentName,
    assessmentType,
    description,
    creationMethod:  "custom",
    isActive:        true,
    isPublished:     false,
    jobTitle,
    jobDescription,
    roleType,
    experienceRange,
    questionSetType,
    skills:          skills.map((s) => s.id),
    totalMarks,
    passMarks,
    duration,
    difficulty,
  });

  res.status(HTTP_STATUS.CREATED).json(
    apiResponse({
      message: "Assessment created successfully",
      data: {
        assessmentId:    assessment.assessmentId,
        assessmentName:  assessment.name,
        assessmentType:  assessment.assessmentType,
        jobTitle:        assessment.jobTitle,
        totalMarks:      assessment.totalMarks,
        passMarks:       assessment.passMarks,
        duration:        assessment.duration,
        difficulty:      assessment.difficulty,
        mode:            assessment.mode,
      },
    })
  );
});

// ── Assign Candidates ─────────────────────────────────────────────────────────

const candidateSchema = z.object({
  name:  z.string().trim().min(1, "Candidate name is required"),
  email: z.string().trim().email("Candidate email must be valid"),
});

const assignCandidatesSchema = z.object({
  batchName:  z.string().trim().min(1, "batchName is required"),
  tag:        z.string().trim().optional().default(""),
  candidates: z.array(candidateSchema).min(1, "At least one candidate is required"),
});

export const assignCandidates = asyncHandler(async (req: Request, res: Response) => {
  const apiKeyRecord  = (req as any).apiKeyRecord as ApiKeyRecord;
  const { assessmentId } = req.params as { assessmentId: string };

  if (!apiKeyRecord) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized");
  }

  // Verify the assessment exists and belongs to this org
  const assessment = await AssessmentModel.findOne(
    { assessmentId, orgId: apiKeyRecord.orgId },
    { assessmentId: 1, name: 1, assessmentType: 1, jobTitle: 1, duration: 1, totalMarks: 1, passMarks: 1, difficulty: 1 },
  ).lean();

  if (!assessment) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Assessment not found");
  }

  const parsed = assignCandidatesSchema.safeParse(req.body);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const firstError = Object.values(errors).flat()[0] ?? "Invalid request body";
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, firstError);
  }

  const { batchName, tag, candidates } = parsed.data;

  const assignment = await createAssignmentService({
    assessmentId,
    orgId:    apiKeyRecord.orgId,
    mode:     "live",
    batchName,
    tag,
    candidates,
  });

  // Send invite email to each newly assigned candidate (fire-and-forget)
  const assessmentUrl = "https://app.goodfreshers.com/";
  for (const candidate of assignment.candidates) {
    emailService.sendEmail({
      to:      candidate.email,
      subject: `You've been invited to take an assessment: ${assessment.name}`,
      html:    assessmentInviteTemplate({
        candidateName:  candidate.name,
        assessmentName: assessment.name,
        assessmentType: assessment.assessmentType ?? "Assessment",
        jobTitle:       assessment.jobTitle        ?? "",
        duration:       assessment.duration        ?? 0,
        totalMarks:     assessment.totalMarks      ?? 0,
        passMarks:      assessment.passMarks       ?? 0,
        difficulty:     assessment.difficulty      ?? "",
        assessmentUrl,
      }),
    }).catch((err) => logger.error(`Failed to send invite email to ${candidate.email}`, err));
  }

  res.status(HTTP_STATUS.CREATED).json(
    apiResponse({
      message: "Candidates assigned successfully",
      data: {
        assignmentId:      assignment.assignmentId,
        assessmentId:      assessment.assessmentId,
        assessmentName:    assessment.name,
        batchName:         assignment.batchName,
        totalCandidates:   assignment.totalCandidates,
        duplicatesRemoved: assignment.duplicatesRemoved,
        alreadyAssigned:   assignment.alreadyAssigned,
      },
    })
  );
});

// ── Submit Candidate Profile ───────────────────────────────────────────────────

const projectSchema = z.object({
  projectName: z.string().trim().min(1, "projectName is required"),
  description: z.string().trim().optional().default(""),
});

const workExperienceSchema = z.object({
  companyName:       z.string().trim().min(1, "companyName is required"),
  yearsOfExperience: z.number({ required_error: "yearsOfExperience is required" }).min(0),
});

const certificateSchema = z.object({
  certificateName:  z.string().trim().min(1, "certificateName is required"),
  organizationName: z.string().trim().min(1, "organizationName is required"),
});

const submitCandidateSchema = z.object({
  // Mandatory
  name:  z.string().trim().min(1, "name is required"),
  email: z.string().trim().email("email must be a valid email address"),
  // Optional
  assessmentId:   z.string().trim().optional().default(""),
  projects:       z.array(projectSchema).optional().default([]),
  workExperience: z.array(workExperienceSchema).optional().default([]),
  certificates:   z.array(certificateSchema).optional().default([]),
});

export const submitCandidate = asyncHandler(async (req: Request, res: Response) => {
  const apiKeyRecord = (req as any).apiKeyRecord as ApiKeyRecord;

  if (!apiKeyRecord) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized");
  }

  const parsed = submitCandidateSchema.safeParse(req.body);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const firstError = Object.values(errors).flat()[0] ?? "Invalid request body";
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, firstError);
  }

  const { name, email, assessmentId, projects, workExperience, certificates } = parsed.data;

  // If assessmentId provided, verify it belongs to this org
  if (assessmentId) {
    const assessment = await AssessmentModel.findOne(
      { assessmentId, orgId: apiKeyRecord.orgId },
      { assessmentId: 1 },
    ).lean();

    if (!assessment) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, "Assessment not found");
    }
  }

  // Save candidate profile
  const profile = await CandidateProfileModel.create({
    orgId:          apiKeyRecord.orgId,
    assessmentId:   assessmentId ?? "",
    name,
    email,
    projects,
    workExperience,
    certificates,
  });

  // If linked to an assessment, also create an assignment record
  let assignmentId: string | null = null;
  if (assessmentId) {
    const assignment = await createAssignmentService({
      assessmentId,
      orgId:     apiKeyRecord.orgId,
      mode:      "live",
      batchName: `${name} — Self Submitted`,
      tag:       "self-submitted",
      candidates: [{ name, email }],
    });
    assignmentId = assignment.assignmentId;
  }

  res.status(HTTP_STATUS.CREATED).json(
    apiResponse({
      message: "Candidate profile submitted successfully",
      data: {
        candidateProfileId: profile.candidateProfileId,
        name:               profile.name,
        email:              profile.email,
        assessmentId:       profile.assessmentId || null,
        assignmentId,
        projectsCount:       profile.projects.length,
        workExperienceCount: profile.workExperience.length,
        certificatesCount:   profile.certificates.length,
      },
    })
  );
});
