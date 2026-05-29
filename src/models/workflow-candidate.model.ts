import crypto from "crypto";
import { Schema, model } from "mongoose";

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
