import { AssessmentAssignmentModel, CandidateRecord } from "../models/assessmentAssignment.model";
import { AssessmentModel } from "../models/assessment.model";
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
): Promise<string[]> => {
  const normalised = emails.map((e) => e.toLowerCase());

  const existing = await AssessmentAssignmentModel.find(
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
  batchName:    string;
  tag:          string;
  candidates:   { name: string; email: string }[];
}): Promise<AssignmentItem> => {
  // 1. Remove in-list duplicates (keep first occurrence per email)
  const seen = new Set<string>();
  const unique: { name: string; email: string }[] = [];
  for (const c of payload.candidates) {
    const key = c.email.toLowerCase();
    if (!seen.has(key)) { seen.add(key); unique.push(c); }
  }
  const inListRemoved = payload.candidates.length - unique.length;

  // 2. Find emails already assigned to this assessment
  const emails = unique.map((c) => c.email.toLowerCase());
  const alreadyAssigned = await checkDuplicatesService(payload.assessmentId, payload.orgId, emails);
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

  const doc = await AssessmentAssignmentModel.create({
    assessmentId:    payload.assessmentId,
    orgId:           payload.orgId,
    batchName:       payload.batchName.trim(),
    tag:             payload.tag.trim(),
    candidates:      candidateRecords,
    totalCandidates: candidateRecords.length,
  });

  // Send invite emails to all newly assigned candidates (fire-and-forget)
  if (candidateRecords.length > 0) {
    const assessment = await AssessmentModel.findOne({ assessmentId: payload.assessmentId }).lean();
    if (assessment) {
      await Promise.allSettled(
        candidateRecords.map((candidate) => {
          const assessmentUrl = `${env.assessmentPortalUrl}/assessment/${payload.assessmentId}`;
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
): Promise<AssignmentItem[]> => {
  const docs = await AssessmentAssignmentModel.find({ assessmentId, orgId }).sort({ createdAt: -1 });
  return docs.map((d) => toItem(d, 0, []));
};

// ── List all assignments for an org ──────────────────────────────────────────

export const listOrgAssignmentsService = async (
  orgId: string,
  mode?: "test" | "live",
): Promise<AssignmentItem[]> => {
  let filter: Record<string, unknown> = { orgId };

  if (mode) {
    // Resolve which assessmentIds belong to this mode
    const assessments = await AssessmentModel.find({ orgId, mode }, { assessmentId: 1 }).lean();
    const ids = assessments.map((a) => a.assessmentId);
    filter = { orgId, assessmentId: { $in: ids } };
  }

  const docs = await AssessmentAssignmentModel.find(filter).sort({ createdAt: -1 });
  return docs.map((d) => toItem(d, 0, []));
};
