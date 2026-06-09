import {
  AssessmentAssignmentModel,
  getAssignmentModel,
  resolveAssignmentModel,
  CandidateRecord,
} from "../models/assessmentAssignment.model";
import { getAssessmentModel, resolveAssessmentModel } from "../models/assessment.model";
import { getCandidateSessionModel, ICandidateSession } from "../models/candidateSession.model";
import { getApiKeyModel } from "../models/api-key.model";
import { emailService } from "./email.service";
import { assessmentInviteTemplate } from "../views/email-templates";
import { env } from "../config/env";
import { logger } from "../utils/logger";

// ── Shared item type ──────────────────────────────────────────────────────────

export type AssignmentItem = {
  assignmentId:         string;
  assessmentId:         string;
  orgId:                string;
  batchName:            string;
  tag:                  string;
  candidates:           CandidateRecord[];
  totalCandidates:      number;
  duplicatesRemoved:    number;   // in-list duplicates
  alreadyAssigned:      string[]; // emails already assigned to this assessment
  createdAt:            string;
  updatedAt:            string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toItem(doc: any, duplicatesRemoved: number, alreadyAssigned: string[]): AssignmentItem {
  return {
    assignmentId:      doc.assignmentId,
    assessmentId:      doc.assessmentId,
    orgId:             doc.orgId,
    batchName:         doc.batchName,
    tag:               doc.tag,
    candidates:        doc.candidates,
    totalCandidates:   doc.totalCandidates,
    duplicatesRemoved,
    alreadyAssigned,
    createdAt:         doc.createdAt?.toISOString?.() ?? "",
    updatedAt:         doc.updatedAt?.toISOString?.() ?? "",
  };
}

// ── Check existing assignments (for preview) ──────────────────────────────────

export const checkDuplicatesService = async (
  assessmentId: string,
  orgId:        string,
  emails:       string[],
  mode:         "test" | "live" = "live",
): Promise<string[]> => {
  const normalised = emails.map((e) => e.toLowerCase());
  const Model = getAssignmentModel(mode);

  const existing = await Model.find(
    { assessmentId, orgId, "candidates.email": { $in: normalised } },
    { "candidates.email": 1 },
  );

  const assigned = new Set<string>();
  for (const doc of existing) {
    for (const c of doc.candidates) {
      if (normalised.includes(c.email)) assigned.add(c.email);
    }
  }
  return [...assigned];
};

// ── Create assignment ─────────────────────────────────────────────────────────

export const createAssignmentService = async (payload: {
  assessmentId: string;
  orgId:        string;
  mode:         "test" | "live";
  batchName:    string;
  tag:          string;
  candidates:   { name: string; email: string }[];
}): Promise<AssignmentItem> => {
  const Model = getAssignmentModel(payload.mode);

  // 1. Remove in-list duplicates (keep first occurrence per email)
  const seen = new Set<string>();
  const unique: { name: string; email: string }[] = [];
  for (const c of payload.candidates) {
    const key = c.email.toLowerCase();
    if (!seen.has(key)) { seen.add(key); unique.push(c); }
  }
  const inListRemoved = payload.candidates.length - unique.length;

  // 2. Find emails already assigned to this assessment (same mode DB)
  const emails = unique.map((c) => c.email.toLowerCase());
  const alreadyAssigned = await checkDuplicatesService(payload.assessmentId, payload.orgId, emails, payload.mode);
  const assignedSet = new Set(alreadyAssigned);

  // 3. Keep only new candidates
  const newCandidates = unique.filter((c) => !assignedSet.has(c.email.toLowerCase()));

  const candidateRecords: CandidateRecord[] = newCandidates.map((c) => ({
    candidateId: `cand_${Math.random().toString(36).slice(2, 10)}`,
    name:        c.name.trim(),
    email:       c.email.toLowerCase().trim(),
    status:      "pending",
    assignedAt:  new Date(),
  }));

  const doc = await Model.create({
    assessmentId:    payload.assessmentId,
    orgId:           payload.orgId,
    mode:            payload.mode,
    batchName:       payload.batchName.trim(),
    tag:             payload.tag.trim(),
    candidates:      candidateRecords,
    totalCandidates: candidateRecords.length,
  });

  // Send invite emails to all newly assigned candidates (fire-and-forget)
  if (candidateRecords.length > 0) {
    const aModel = await resolveAssessmentModel(payload.assessmentId, payload.orgId);
    const [assessment, apiKeyDoc] = await Promise.all([
      aModel.findOne({ assessmentId: payload.assessmentId }).lean(),
      getApiKeyModel(payload.mode ?? "live").findOne(
        { orgId: payload.orgId, mode: payload.mode ?? "live", isActive: true },
        { keyId: 1 },
      ).lean(),
    ]);
    if (assessment) {
      const keyId = apiKeyDoc?.keyId ?? "";
      await Promise.allSettled(
        candidateRecords.map((candidate) => {
          const assessmentUrl = keyId
            ? `${env.assessmentPortalUrl}/assessment/${payload.assessmentId}/${keyId}`
            : `${env.assessmentPortalUrl}/assessment/${payload.assessmentId}`;
          const html = assessmentInviteTemplate({
            candidateName:  candidate.name,
            assessmentName: assessment.name,
            assessmentType: assessment.assessmentType || "Assessment",
            jobTitle:       assessment.jobTitle || "—",
            duration:       assessment.duration,
            totalMarks:     assessment.totalMarks,
            passMarks:      assessment.passMarks,
            difficulty:     assessment.difficulty || "—",
            assessmentUrl,
          });
          return emailService
            .sendEmail({
              to:      candidate.email,
              subject: `You've been invited to take: ${assessment.name}`,
              html,
            })
            .catch((err) => logger.error(`Failed to send invite to ${candidate.email}`, err));
        }),
      );
    }
  }

  return toItem(doc, inListRemoved, alreadyAssigned);
};

// ── List assignments for an assessment ────────────────────────────────────────

export const listAssignmentsService = async (
  assessmentId: string,
  orgId:        string,
  mode:         "test" | "live" = "live",
): Promise<AssignmentItem[]> => {
  const Model = getAssignmentModel(mode);
  const docs = await Model.find({ assessmentId, orgId }).sort({ createdAt: -1 });
  return docs.map((d) => toItem(d, 0, []));
};

// ── List all assignments for an org ──────────────────────────────────────────

export const listOrgAssignmentsService = async (
  orgId:      string,
  mode:       "test" | "live" = "live",
  projectId?: string,
): Promise<AssignmentItem[]> => {
  const Model = getAssignmentModel(mode);

  let filter: Record<string, unknown> = { orgId };

  // If projectId is specified, only include assignments whose assessment belongs to that project
  if (projectId !== undefined) {
    const assessmentIds = await getAssessmentModel(mode)
      .find({ orgId, projectId }, { assessmentId: 1 })
      .lean()
      .then((docs) => docs.map((d) => d.assessmentId));
    filter = { orgId, assessmentId: { $in: assessmentIds } };
  }

  const docs = await Model.find(filter).sort({ createdAt: -1 });
  return docs.map((d) => toItem(d, 0, []));
};

// ── Get single assignment detail with session pass/fail enrichment ─────────────

export type CandidateDetailRecord = CandidateRecord & {
  passed?: boolean;   // undefined = not yet started/submitted
  score?:  number;
};

export type AssignmentDetailItem = Omit<AssignmentItem, "candidates"> & {
  candidates: CandidateDetailRecord[];
};

export const getAssignmentDetailService = async (
  assignmentId: string,
  orgId:        string,
  mode:         "test" | "live" = "live",
): Promise<AssignmentDetailItem | null> => {
  const Model = await resolveAssignmentModel(assignmentId, orgId);
  const doc = await Model.findOne({ assignmentId, orgId }).lean();
  if (!doc) return null;

  // Fetch sessions for all candidates in this assignment.
  // candidateId is generated uniquely per assignment so filtering by it alone is sufficient.
  const candidateIds = doc.candidates.map((c: CandidateRecord) => c.candidateId);
  const sessions = await getCandidateSessionModel(mode).find(
    { candidateId: { $in: candidateIds } },
    { candidateId: 1, passed: 1, score: 1 },
  ).lean();

  const sessionMap = new Map(sessions.map((s) => [s.candidateId, s]));

  const enrichedCandidates: CandidateDetailRecord[] = doc.candidates.map((c: CandidateRecord) => {
    const session = sessionMap.get(c.candidateId);
    return {
      ...c,
      passed: session && "passed" in session ? (session.passed as boolean) : undefined,
      score:  session?.score as number | undefined,
    };
  });

  return {
    assignmentId:      doc.assignmentId,
    assessmentId:      doc.assessmentId,
    orgId:             doc.orgId,
    batchName:         doc.batchName,
    tag:               doc.tag,
    candidates:        enrichedCandidates,
    totalCandidates:   doc.totalCandidates,
    duplicatesRemoved: 0,
    alreadyAssigned:   [],
    createdAt:         doc.createdAt?.toISOString?.() ?? "",
    updatedAt:         doc.updatedAt?.toISOString?.() ?? "",
  };
};

// ── Get full candidate session analytics ─────────────────────────────────────

export const getCandidateSessionService = async (
  candidateId: string,
  mode: "test" | "live" = "live",
): Promise<ICandidateSession | null> => {
  return getCandidateSessionModel(mode).findOne({ candidateId }).lean() as Promise<ICandidateSession | null>;
};
