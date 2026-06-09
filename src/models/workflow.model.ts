import crypto from "crypto";
import { Schema, model, Model } from "mongoose";
import { testConn } from "../config/database";

export const generateWorkflowId = (mode: "test" | "live"): string => {
  const prefix = mode === "test" ? "wt" : "wl";
  return `${prefix}_${crypto.randomBytes(10).toString("hex")}`;
};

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

// Live model uses the default mongoose connection (MONGO_URI).
// Test model uses the dedicated test connection (MONGO_TEST_URI).
export const WorkflowModel     = model<WorkflowDocument>("Workflow", workflowSchema);
const WorkflowTestModel        = testConn.model<WorkflowDocument>("Workflow", workflowSchema);

export const getWorkflowModel = (mode: "test" | "live"): Model<WorkflowDocument> =>
  mode === "test" ? WorkflowTestModel : WorkflowModel;

/** Find a workflow by workflowId across both DBs (live first). */
export const findWorkflowAcrossConns = async (
  filter: Record<string, unknown>,
): Promise<(WorkflowDocument & { _id: unknown }) | null> => {
  const live = await WorkflowModel.findOne(filter).lean();
  if (live) return live as WorkflowDocument & { _id: unknown };
  return WorkflowTestModel.findOne(filter).lean() as Promise<(WorkflowDocument & { _id: unknown }) | null>;
};

/** Find many workflows across both DBs. */
export const findWorkflowsManyAcrossConns = async (
  filter: Record<string, unknown>,
  projection?: Record<string, unknown>,
): Promise<(WorkflowDocument & { _id: unknown })[]> => {
  const [live, test] = await Promise.all([
    WorkflowModel.find(filter, projection).lean(),
    WorkflowTestModel.find(filter, projection).lean(),
  ]);
  return [...live, ...test] as (WorkflowDocument & { _id: unknown })[];
};
