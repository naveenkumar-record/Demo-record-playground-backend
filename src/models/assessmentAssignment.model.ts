import crypto from "crypto";
import { Schema, model, Model } from "mongoose";
import { testConn } from "../config/database";

// ── Types ─────────────────────────────────────────────────────────────────────

export type CandidateStatus = "pending" | "started" | "completed" | "expired";

export type CandidateRecord = {
  candidateId: string;
  name:        string;
  email:       string;
  status:      CandidateStatus;
  assignedAt:  Date;
};

export type AssessmentAssignmentDocument = {
  assignmentId:    string;
  assessmentId:    string;
  orgId:           string;
  mode:            "test" | "live";
  batchName:       string;
  tag:             string;
  candidates:      CandidateRecord[];
  totalCandidates: number;
  createdAt:       Date;
  updatedAt:       Date;
};

// ── Sub-schemas ───────────────────────────────────────────────────────────────

const candidateSchema = new Schema<CandidateRecord>(
  {
    candidateId: {
      type: String, required: true,
      default: () => `cand_${crypto.randomBytes(6).toString("hex")}`,
    },
    name:       { type: String, required: true, trim: true },
    email:      { type: String, required: true, trim: true, lowercase: true },
    status:     { type: String, enum: ["pending","started","completed","expired"], default: "pending" },
    assignedAt: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

// ── Main schema ───────────────────────────────────────────────────────────────

const assessmentAssignmentSchema = new Schema<AssessmentAssignmentDocument>(
  {
    assignmentId: {
      type: String, required: true, unique: true, immutable: true,
      default: () => `assgn_${crypto.randomBytes(8).toString("hex")}`,
    },
    assessmentId:    { type: String, required: true, index: true },
    orgId:           { type: String, required: true, index: true },
    mode:            { type: String, enum: ["test", "live"], required: true, default: "live" },
    batchName:       { type: String, required: true, trim: true },
    tag:             { type: String, default: "", trim: true },
    candidates:      { type: [candidateSchema], default: [] },
    totalCandidates: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "whitecollar_assessment_assignments" },
);

assessmentAssignmentSchema.index({ assessmentId: 1, orgId: 1 });
assessmentAssignmentSchema.index({ assessmentId: 1, "candidates.email": 1 });

// Live model — default mongoose connection (MONGO_URI)
export const AssessmentAssignmentModel = model<AssessmentAssignmentDocument>(
  "AssessmentAssignment",
  assessmentAssignmentSchema,
);

// Test model — dedicated test connection (MONGO_TEST_URI)
const AssessmentAssignmentTestModel = testConn.model<AssessmentAssignmentDocument>(
  "AssessmentAssignment",
  assessmentAssignmentSchema,
);

export const getAssignmentModel = (mode: "test" | "live"): Model<AssessmentAssignmentDocument> =>
  mode === "test" ? AssessmentAssignmentTestModel : AssessmentAssignmentModel;

/** Resolves which DB holds the given assignment (live checked first). */
export const resolveAssignmentModel = async (
  assignmentId: string,
  orgId: string,
): Promise<Model<AssessmentAssignmentDocument>> => {
  const exists = await AssessmentAssignmentModel.exists({ assignmentId, orgId });
  return exists ? AssessmentAssignmentModel : AssessmentAssignmentTestModel;
};
