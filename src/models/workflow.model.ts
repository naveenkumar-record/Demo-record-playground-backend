import crypto from "crypto";
import { Schema, model } from "mongoose";

export type WorkflowVerificationMethod = "text" | "voice" | "video";

export type WorkflowDocument = {
  workflowId: string;
  orgId: string;
  userId: string;
  name: string;
  workflowType: string;
  jobTitle: string;
  roleType: string;
  experienceRange: string;
  salary: string;
  location: string;
  jobDescription: string;
  startMessage: string;
  completionMessage: string;
  skillIds: string[];
  verificationMethod: WorkflowVerificationMethod;
  mode: "test" | "live";
  language: string;
  projectId: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const workflowSchema = new Schema<WorkflowDocument>(
  {
    workflowId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      default: () => `wf_${crypto.randomBytes(10).toString("hex")}`,
    },
    orgId: { type: String, required: true, trim: true, index: true },
    userId: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    workflowType: { type: String, required: true, trim: true },
    jobTitle: { type: String, default: "", trim: true },
    roleType: { type: String, default: "", trim: true },
    experienceRange: { type: String, default: "", trim: true },
    salary: { type: String, default: "", trim: true },
    location: { type: String, default: "", trim: true },
    jobDescription: { type: String, default: "", trim: true },
    startMessage: { type: String, default: "", trim: true },
    completionMessage: { type: String, default: "", trim: true },
    skillIds: { type: [String], default: [] },
    verificationMethod: {
      type: String,
      enum: ["text", "voice", "video"],
      required: true,
    },
    mode: { type: String, enum: ["test", "live"], required: true, default: "test" },
    language: { type: String, enum: ["tamil", "english", "kannada", "hindi", "telugu"], default: "english", trim: true },
    projectId: { type: String, default: "", trim: true, index: true },
    isActive: { type: Boolean, required: true, default: true },
  },
  { timestamps: true, collection: "record_studio_workflows" },
);

workflowSchema.index({ orgId: 1, name: 1 });

export const WorkflowModel = model<WorkflowDocument>("Workflow", workflowSchema);
