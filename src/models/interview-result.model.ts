/**
 * Read-only model for the `interviewresults` collection written by the
 * video-verification backend.  We only read from this collection here.
 */
import { Schema, model, Model } from "mongoose";
import { testConn } from "../config/database";

type KeySignal = {
  title: string;
  description: string;
};

type SkillBreakdown = {
  skill: string;
  rating: "Strong" | "Good" | "Average" | "Weak";
};

type QuestionSummary = {
  index: number;
  category: string;
  question: string;
  transcript: string;
  rating: "Strong" | "Average" | "Weak";
  summary: string;
};

export type InterviewResultDocument = {
  sessionId: string;
  workflowId: string;
  candidateId: string;
  verdict: "Place" | "Review" | "Do Not Place";
  skillScore: number;
  trustLevel: "High" | "Medium" | "Low";
  keySignals: KeySignal[];
  skillBreakdown: SkillBreakdown[];
  questions: QuestionSummary[];
  generatedAt: Date;
};

const keySignalSchema = new Schema<KeySignal>(
  { title: String, description: String },
  { _id: false },
);

const skillBreakdownSchema = new Schema<SkillBreakdown>(
  { skill: String, rating: { type: String, enum: ["Strong", "Good", "Average", "Weak"] } },
  { _id: false },
);

const questionSummarySchema = new Schema<QuestionSummary>(
  {
    index: Number,
    category: String,
    question: String,
    transcript: String,
    rating: { type: String, enum: ["Strong", "Average", "Weak"] },
    summary: String,
  },
  { _id: false },
);

const interviewResultSchema = new Schema<InterviewResultDocument>(
  {
    sessionId: { type: String, required: true, unique: true },
    workflowId: { type: String, index: true },
    candidateId: { type: String, index: true },
    verdict: { type: String, enum: ["Place", "Review", "Do Not Place"] },
    skillScore: Number,
    trustLevel: { type: String, enum: ["High", "Medium", "Low"] },
    keySignals: [keySignalSchema],
    skillBreakdown: [skillBreakdownSchema],
    questions: [questionSummarySchema],
    generatedAt: Date,
  },
  { collection: "interviewresults", timestamps: false },
);

export const InterviewResultModel = model<InterviewResultDocument>(
  "RecordStudio_InterviewResult",
  interviewResultSchema,
);
const InterviewResultTestModel = testConn.model<InterviewResultDocument>(
  "RecordStudio_InterviewResult",
  interviewResultSchema,
);

export const getInterviewResultModel = (mode: "test" | "live"): Model<InterviewResultDocument> =>
  mode === "test" ? InterviewResultTestModel : InterviewResultModel;
