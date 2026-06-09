/**
 * Read-only model for the `interviews` collection written by the
 * video-verification backend.  We only read from this collection here.
 */
import { Schema, model, Model } from "mongoose";
import { testConn } from "../config/database";

export type InterviewDocument = {
  sessionId: string;
  studentId: string;
  workflowId: string;
  questionIndex: number;
  question: string;
  transcript: string;
  language: string;
  videoUrl: string;
  durationSeconds: number;
  skillName: string;
  createdAt: Date;
};

const interviewSchema = new Schema<InterviewDocument>(
  {
    sessionId: { type: String, index: true },
    studentId: { type: String, index: true },
    workflowId: { type: String, index: true },
    questionIndex: Number,
    question: String,
    transcript: String,
    language: String,
    videoUrl: String,
    durationSeconds: Number,
    skillName: { type: String, default: "" },
  },
  { collection: "interviews", timestamps: true },
);

export const InterviewModel = model<InterviewDocument>(
  "RecordStudio_Interview",
  interviewSchema,
);
const InterviewTestModel = testConn.model<InterviewDocument>(
  "RecordStudio_Interview",
  interviewSchema,
);

export const getInterviewModel = (mode: "test" | "live"): Model<InterviewDocument> =>
  mode === "test" ? InterviewTestModel : InterviewModel;
