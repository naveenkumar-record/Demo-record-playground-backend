import { Schema, model } from "mongoose";

export type AssessmentResultDocument = {
  recordVerificationId: string;
  correctAnswers: number;
  passed: boolean;
  score: number;
  submittedAt: Date;
  threshold: number;
  totalQuestions: number;
  createdAt: Date;
  updatedAt: Date;
};

const assessmentResultSchema = new Schema<AssessmentResultDocument>(
  {
    recordVerificationId: { type: String, required: true, trim: true, index: true },
    correctAnswers: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    score: { type: Number, default: 0 },
    submittedAt: { type: Date },
    threshold: { type: Number, default: 0 },
    totalQuestions: { type: Number, default: 0 },
  },
  { strict: false, timestamps: true, collection: "assessment_results" },
);

export const AssessmentResultModel = model<AssessmentResultDocument>(
  "AssessmentResult",
  assessmentResultSchema,
);
