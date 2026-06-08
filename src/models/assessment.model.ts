import crypto from "crypto";
import { Schema, model, Model } from "mongoose";
import { testConn } from "../config/database";

export type AssessmentCreationMethod = "ai" | "custom";

// ── Knowledge Assessment ──────────────────────────────────────────────────────

export type SectionType = "single_choice" | "short_answer" | "long_answer" | "true_false";

export type SectionAnswer = {
  answerId:   string;
  answerText: string;
  isCorrect:  boolean;
};

export type SectionQuestion = {
  questionId:   string;
  questionText: string;
  marks:        number;
  answers:      SectionAnswer[];
};

export type AssessmentSection = {
  sectionId:         string;
  sectionType:       SectionType;
  pointsPerQuestion: number;
  questions:         SectionQuestion[];
};

// ── Legacy simple questions (kept for backward compat) ────────────────────────

export type QuestionType = "multiple_choice" | "short_answer" | "essay" | "true_false";

export type AssessmentQuestion = {
  questionText:  string;
  questionType:  QuestionType;
  options:       string[];
  correctAnswer: string;
  marks:         number;
};

// ── Skill Assessment ──────────────────────────────────────────────────────────

export type TestCase = {
  input:          string;
  expectedOutput: string;
  explanation:    string;
};

export type CodingProblem = {
  problemId:           string;
  title:               string;
  marks:               number;
  allowedLanguages:    string[];
  problemStatement:    string;
  sampleInput:         string;
  sampleOutput:        string;
  solutionLanguage:    string;
  solutionCode:        string;
  solutionExplanation: string;
  testCases:           TestCase[];
};

// ── Document type ─────────────────────────────────────────────────────────────

export type AssessmentDocument = {
  assessmentId:    string;
  orgId:           string;
  userId:          string;
  name:            string;
  assessmentType:  string;
  description:     string;
  mode:            "test" | "live";
  projectId:       string;
  isActive:        boolean;
  isPublished:     boolean;
  creationMethod:  AssessmentCreationMethod;
  // Job Details
  jobTitle:        string;
  jobDescription:  string;
  roleType:        string;
  experienceRange: string;
  skills:          string[];
  // Question Preferences (AI)
  questionSetType: string;
  totalMarks:      number;
  passMarks:       number;
  duration:        number;
  difficulty:      string;
  // Knowledge Assessment sections
  sections:        AssessmentSection[];
  // Skill Assessment coding problems
  codingProblems:  CodingProblem[];
  createdAt:       Date;
  updatedAt:       Date;
};

// ── Schema ────────────────────────────────────────────────────────────────────

const answerSchema = new Schema(
  {
    answerId:   { type: String, default: () => `ans_${crypto.randomBytes(6).toString("hex")}` },
    answerText: { type: String, default: "", trim: true },
    isCorrect:  { type: Boolean, default: false },
  },
  { _id: false },
);

const questionSchema = new Schema(
  {
    questionId:   { type: String, default: () => `q_${crypto.randomBytes(6).toString("hex")}` },
    questionText: { type: String, default: "", trim: true },
    marks:        { type: Number, default: 1, min: 0 },
    answers:      { type: [answerSchema], default: [] },
  },
  { _id: false },
);

const sectionSchema = new Schema(
  {
    sectionId:         { type: String, default: () => `sec_${crypto.randomBytes(6).toString("hex")}` },
    sectionType:       { type: String, enum: ["single_choice", "short_answer", "long_answer", "true_false"], required: true },
    pointsPerQuestion: { type: Number, default: 1, min: 0 },
    questions:         { type: [questionSchema], default: [] },
  },
  { _id: false },
);

const testCaseSchema = new Schema(
  {
    input:          { type: String, default: "", trim: true },
    expectedOutput: { type: String, default: "", trim: true },
    explanation:    { type: String, default: "", trim: true },
  },
  { _id: false },
);

const codingProblemSchema = new Schema(
  {
    problemId:           { type: String, default: () => `prob_${crypto.randomBytes(6).toString("hex")}` },
    title:               { type: String, default: "", trim: true },
    marks:               { type: Number, default: 1, min: 0 },
    allowedLanguages:    { type: [String], default: [] },
    problemStatement:    { type: String, default: "", trim: true },
    sampleInput:         { type: String, default: "", trim: true },
    sampleOutput:        { type: String, default: "", trim: true },
    solutionLanguage:    { type: String, default: "Python", trim: true },
    solutionCode:        { type: String, default: "", trim: true },
    solutionExplanation: { type: String, default: "", trim: true },
    testCases:           { type: [testCaseSchema], default: [] },
  },
  { _id: false },
);

const assessmentSchema = new Schema<AssessmentDocument>(
  {
    assessmentId: {
      type: String, required: true, unique: true, immutable: true,
      default: () => `asmnt_${crypto.randomBytes(10).toString("hex")}`,
    },
    orgId:      { type: String, required: true, trim: true, index: true },
    userId:     { type: String, required: true, trim: true, index: true },
    name:       { type: String, required: true, trim: true },
    assessmentType:  { type: String, default: "", trim: true },
    description:     { type: String, default: "", trim: true },
    mode:            { type: String, enum: ["test", "live"], required: true, default: "test" },
    projectId:       { type: String, default: "", trim: true, index: true },
    isActive:        { type: Boolean, required: true, default: true },
    isPublished:     { type: Boolean, required: true, default: false },
    creationMethod:  { type: String, enum: ["ai", "custom"], required: true, default: "custom" },
    // Job Details
    jobTitle:        { type: String, default: "", trim: true },
    jobDescription:  { type: String, default: "", trim: true },
    roleType:        { type: String, default: "", trim: true },
    experienceRange: { type: String, default: "", trim: true },
    skills:          { type: [String], default: [] },
    // Question Preferences (AI)
    questionSetType: { type: String, default: "", trim: true },
    totalMarks:      { type: Number, default: 100, min: 0 },
    passMarks:       { type: Number, default: 65, min: 0 },
    duration:        { type: Number, default: 75, min: 0 },
    difficulty:      { type: String, default: "", trim: true },
    // Knowledge Assessment
    sections:       { type: [sectionSchema],       default: [] },
    // Skill Assessment
    codingProblems: { type: [codingProblemSchema], default: [] },
  },
  { timestamps: true, collection: "whitecollar_assessments" },
);

assessmentSchema.index({ orgId: 1, name: 1 });

// Live model uses the default mongoose connection (MONGO_URI).
// Test model uses the dedicated test connection (MONGO_TEST_URI).
export const AssessmentModel     = model<AssessmentDocument>("Assessment", assessmentSchema);
const AssessmentTestModel        = testConn.model<AssessmentDocument>("Assessment", assessmentSchema);

export const getAssessmentModel = (mode: "test" | "live"): Model<AssessmentDocument> =>
  mode === "test" ? AssessmentTestModel : AssessmentModel;

/** Resolves which model holds the given assessment (live checked first). */
export const resolveAssessmentModel = async (
  assessmentId: string,
  orgId: string,
): Promise<Model<AssessmentDocument>> => {
  const exists = await AssessmentModel.exists({ assessmentId, orgId });
  return exists ? AssessmentModel : AssessmentTestModel;
};
