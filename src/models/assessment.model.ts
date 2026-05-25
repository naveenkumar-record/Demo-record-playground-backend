import crypto from "crypto";
import { Schema, model } from "mongoose";

export type AssessmentCreationMethod = "ai" | "custom";

export type AssessmentDocument = {
  assessmentId: string;
  orgId: string;
  userId: string;
  name: string;
  assessmentType: string;
  description: string;
  mode: "test" | "live";
  projectId: string;
  isActive: boolean;
  creationMethod: AssessmentCreationMethod;
  // AI Step 1 — Job Details
  jobTitle:        string;
  jobDescription:  string;
  roleType:        string;
  experienceRange: string;
  skills:          string[];
  // AI Step 2 — Question Preferences
  questionSetType: string;
  totalMarks:      number;
  passMarks:       number;
  duration:        number;   // minutes
  difficulty:      string;
  createdAt: Date;
  updatedAt: Date;
};

const assessmentSchema = new Schema<AssessmentDocument>(
  {
    assessmentId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      default: () => `asmnt_${crypto.randomBytes(10).toString("hex")}`,
    },
    orgId:      { type: String, required: true, trim: true, index: true },
    userId:     { type: String, required: true, trim: true, index: true },
    name:       { type: String, required: true, trim: true },
    assessmentType: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    mode:       { type: String, enum: ["test", "live"], required: true, default: "test" },
    projectId:  { type: String, default: "", trim: true, index: true },
    isActive:   { type: Boolean, required: true, default: true },
    creationMethod: {
      type: String,
      enum: ["ai", "custom"],
      required: true,
      default: "custom",
    },
    // AI Step 1
    jobTitle:        { type: String, default: "", trim: true },
    jobDescription:  { type: String, default: "", trim: true },
    roleType:        { type: String, default: "", trim: true },
    experienceRange: { type: String, default: "", trim: true },
    skills:          { type: [String], default: [] },
    // AI Step 2
    questionSetType: { type: String, default: "", trim: true },
    totalMarks:      { type: Number, default: 100, min: 0 },
    passMarks:       { type: Number, default: 65, min: 0 },
    duration:        { type: Number, default: 75, min: 0 },
    difficulty:      { type: String, default: "", trim: true },
  },
  { timestamps: true, collection: "record_studio_assessments" },
);

assessmentSchema.index({ orgId: 1, name: 1 });

export const AssessmentModel = model<AssessmentDocument>("Assessment", assessmentSchema);
