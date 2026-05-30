import mongoose, { Document, Schema } from "mongoose";

// Read-only reference to the `candidatesessions` collection
// (written by the candidate-facing service)

export interface ICandidateSession extends Document {
  sessionToken:    string;
  assessmentId:    mongoose.Types.ObjectId;
  assessmentStrId: string;
  candidateId:     string;
  candidate: {
    name:        string;
    email:       string;
    phone?:      string;
    employeeId?: string;
  };
  status:
    | "registered"
    | "verified"
    | "in_progress"
    | "submitted"
    | "timed_out"
    | "disqualified";
  startTime?:  Date;
  endTime?:    Date;
  submittedAt?: Date;
  score?:      number;
  passed?:     boolean;
  createdAt:   Date;
  updatedAt:   Date;
}

const sessionSchema = new Schema<ICandidateSession>(
  {
    sessionToken:    { type: String, index: true },
    assessmentId:    { type: Schema.Types.ObjectId, ref: "Assessment", index: true },
    assessmentStrId: { type: String, index: true },
    candidateId:     { type: String, index: true },
    candidate: {
      name:       { type: String },
      email:      { type: String },
      phone:      { type: String },
      employeeId: { type: String },
    },
    status: {
      type: String,
      enum: ["registered", "verified", "in_progress", "submitted", "timed_out", "disqualified"],
      default: "registered",
    },
    startTime:   { type: Date },
    endTime:     { type: Date },
    submittedAt: { type: Date },
    score:       { type: Number },
    passed:      { type: Boolean },
  },
  { timestamps: true, collection: "candidatesessions" },
);

export const CandidateSessionModel = mongoose.model<ICandidateSession>(
  "CandidateSession",
  sessionSchema,
);
