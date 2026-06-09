import crypto from "crypto";
import { Schema, model, Model } from "mongoose";
import { testConn } from "../config/database";

export type WorkflowCandidateStatus = "requested" | "accepted" | "expired" | "completed";

export type WorkflowCandidateDocument = {
  candidateId: string;
  workflowId: string;
  orgId: string;
  userId: string;
  name: string;
  phoneNumber: string;
  role: string;
  status: WorkflowCandidateStatus;
  verificationLink: string;
  whatsappMessageId: string;
  deliveryError: string;
  sentAt: Date | null;
  /** Set when the verification link is delivered — in direct mode same as sentAt,
   *  in consent mode set after the candidate replies "Yes". */
  linkSentAt: Date | null;
  language: string;
  mode: "test" | "live";
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const workflowCandidateSchema = new Schema<WorkflowCandidateDocument>(
  {
    candidateId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      default: () => crypto.randomUUID(),
    },
    workflowId: { type: String, required: true, trim: true, index: true },
    orgId: { type: String, required: true, trim: true, index: true },
    userId: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    phoneNumber: { type: String, required: true, trim: true },
    role: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["requested", "accepted", "expired", "completed"],
      default: "requested",
    },
    completedAt: { type: Date, default: null },
    verificationLink: { type: String, required: true, trim: true },
    whatsappMessageId: { type: String, default: "", trim: true },
    deliveryError: { type: String, default: "", trim: true },
    sentAt: { type: Date, default: null },
    linkSentAt: { type: Date, default: null },
    language: { type: String, default: "tamil", trim: true },
    mode: { type: String, enum: ["test", "live"], default: "live" },
  },
  { timestamps: true, collection: "record_studio_workflow_candidates" },
);

workflowCandidateSchema.index({ workflowId: 1, phoneNumber: 1 }, { unique: true });
workflowCandidateSchema.index({ orgId: 1, createdAt: -1 });
workflowCandidateSchema.index({ workflowId: 1, status: 1, createdAt: -1 });

export const WorkflowCandidateModel = model<WorkflowCandidateDocument>(
  "WorkflowCandidate",
  workflowCandidateSchema,
);
const WorkflowCandidateTestModel = testConn.model<WorkflowCandidateDocument>(
  "WorkflowCandidate",
  workflowCandidateSchema,
);

export const getWorkflowCandidateModel = (mode: "test" | "live"): Model<WorkflowCandidateDocument> =>
  mode === "test" ? WorkflowCandidateTestModel : WorkflowCandidateModel;

/** Find a candidate across both live and test DBs (live first). */
export const findCandidateAcrossConns = async (
  filter: Record<string, unknown>,
  projection?: Record<string, unknown>,
): Promise<(WorkflowCandidateDocument & { _id: unknown }) | null> => {
  const live = await WorkflowCandidateModel.findOne(filter, projection).lean();
  if (live) return live as WorkflowCandidateDocument & { _id: unknown };
  return WorkflowCandidateTestModel.findOne(filter, projection).lean() as Promise<(WorkflowCandidateDocument & { _id: unknown }) | null>;
};

/** FindOneAndUpdate across both live and test DBs (tries live first). */
export const findOneAndUpdateCandidateAcrossConns = async (
  filter: Record<string, unknown>,
  update: Record<string, unknown>,
  options: { new?: boolean; select?: string },
): Promise<(WorkflowCandidateDocument & { _id: unknown }) | null> => {
  const live = await WorkflowCandidateModel.findOneAndUpdate(filter, update, options).lean();
  if (live) return live as WorkflowCandidateDocument & { _id: unknown };
  return WorkflowCandidateTestModel.findOneAndUpdate(filter, update, options).lean() as Promise<(WorkflowCandidateDocument & { _id: unknown }) | null>;
};

/** UpdateOne across both live and test DBs. */
export const updateCandidateAcrossConns = async (
  filter: Record<string, unknown>,
  update: Record<string, unknown>,
): Promise<void> => {
  const liveResult = await WorkflowCandidateModel.updateOne(filter, update);
  if (liveResult.matchedCount === 0) {
    await WorkflowCandidateTestModel.updateOne(filter, update);
  }
};
