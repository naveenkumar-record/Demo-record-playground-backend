import { Schema, model, Model, Document, Types } from "mongoose";
import { testConn } from "../config/database";

// ── Types ─────────────────────────────────────────────────────────────────────

export type QuestionType    = "mcq" | "true-false" | "short-answer" | "long-answer" | "coding";
export type AssessmentType  = "technical" | "behavioral" | "aptitude" | "mixed";
export type AssessmentLevel = "0-1" | "1-2" | "2-5" | "5+" | "junior" | "mid" | "senior";
export type DifficultyLevel = "easy" | "medium" | "hard";
export type AssessmentStatus = "draft" | "completed";

export type SmartAiUser = { name: string; email: string };
export type SmartAiSkill = { skillId: string; name: string };

export type SmartAiAssessmentDocument = Document & {
  assessmentId:          string;
  orgId:                 string;
  userId:                string;
  keyId:                 string;
  candidateId:           Types.ObjectId;
  jobTitle:              string;
  jobDescription:        string;
  type:                  AssessmentType;
  level:                 AssessmentLevel;
  difficultyLevel:       DifficultyLevel;
  status:                AssessmentStatus;
  programmingAssessment: boolean;
  totalQuestions:        number;
  totalMarks:            number;
  passMark:              number;
  users:                 SmartAiUser[];
  skills:                SmartAiSkill[];
  isSavedConfiguration:  boolean;
  configurationName:     string;
  createdAt:             Date;
  updatedAt:             Date;
};

// ── Sub-schemas ───────────────────────────────────────────────────────────────

const userSchema = new Schema<SmartAiUser>(
  { name: { type: String, trim: true }, email: { type: String, trim: true, lowercase: true } },
  { _id: false },
);

const skillSchema = new Schema<SmartAiSkill>(
  { skillId: { type: String }, name: { type: String } },
  { _id: false },
);

// ── Main schema ───────────────────────────────────────────────────────────────

const smartAiAssessmentSchema = new Schema<SmartAiAssessmentDocument>(
  {
    assessmentId:          { type: String,  required: true, unique: true, index: true },
    orgId:                 { type: String,  required: true, index: true },
    userId:                { type: String,  required: true },
    keyId:                 { type: String,  default: "" },
    candidateId:           { type: Schema.Types.ObjectId },
    jobTitle:              { type: String,  default: "" },
    jobDescription:        { type: String,  default: "" },
    type:                  { type: String,  enum: ["technical", "behavioral", "aptitude", "mixed"] },
    level:                 { type: String,  enum: ["0-1", "1-2", "2-5", "5+", "junior", "mid", "senior"] },
    difficultyLevel:       { type: String,  enum: ["easy", "medium", "hard"], default: "medium" },
    status:                { type: String,  enum: ["draft", "completed"], default: "draft" },
    programmingAssessment: { type: Boolean, default: false },
    totalQuestions:        { type: Number,  default: 0 },
    totalMarks:            { type: Number,  default: 100 },
    passMark:              { type: Number,  default: 60 },
    users:                 { type: [userSchema],  default: [] },
    skills:                { type: [skillSchema], default: [] },
    isSavedConfiguration:  { type: Boolean, default: false },
    configurationName:     { type: String,  default: "" },
  },
  { timestamps: true, collection: "smartAi_assessment", strict: false },
);

// Live model — default mongoose connection (MONGO_URI)
export const SmartAiAssessmentModel = model<SmartAiAssessmentDocument>(
  "SmartAiAssessment",
  smartAiAssessmentSchema,
);

// Test model — dedicated test connection (MONGO_TEST_URI)
const SmartAiAssessmentTestModel = testConn.model<SmartAiAssessmentDocument>(
  "SmartAiAssessment",
  smartAiAssessmentSchema,
);

export const getSmartAiAssessmentModel = (mode: "test" | "live"): Model<SmartAiAssessmentDocument> =>
  mode === "test" ? SmartAiAssessmentTestModel : SmartAiAssessmentModel;
