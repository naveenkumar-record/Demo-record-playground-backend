import mongoose, { Document, Model, Schema } from "mongoose";
import { testConn } from "../config/database";

// Read-only reference to the `candidatesessions` collection
// (written by the candidate-facing service)

export interface IViolation {
  type:           string;
  severity:       "low" | "medium" | "high";
  timestamp:      Date;
  screenshotPath?: string;
}

export interface IProctoring {
  proctoringScore:      number;
  tabSwitchCount:       number;
  fullscreenExitCount:  number;
  noFaceCount:          number;
  multipleFaceCount:    number;
  lookawayCount:        number;
  externalObjectCount:  number;
  violations:           IViolation[];
}

export interface IAnswer {
  questionId: string;
  answer:     string;
  timeSpent:  number;
}

export interface IRecordingChunk {
  index:      number;
  streamType: "camera" | "screen";
  gcpPath:    string;
  uploadedAt: Date;
  sizeBytes:  number;
}

export interface ICandidateSession extends Document {
  sessionToken:          string;
  assessmentId:          mongoose.Types.ObjectId | string;
  assessmentStrId:       string;
  candidateId:           string;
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
  startTime?:            Date;
  endTime?:              Date;
  submittedAt?:          Date;
  score?:                number;
  passed?:               boolean;
  identityVerified?:     boolean;
  verificationImagePath?: string;
  aiFeedback?:           string;
  proctoring?:           IProctoring;
  answers?:              IAnswer[];
  recording?: {
    status: string;
    chunks: IRecordingChunk[];
  };
  deviceInfo?: {
    isLowEnd: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const violationSchema = new Schema<IViolation>(
  {
    type:           { type: String },
    severity:       { type: String, enum: ["low", "medium", "high"] },
    timestamp:      { type: Date },
    screenshotPath: { type: String },
  },
  { _id: false },
);

const sessionSchema = new Schema<ICandidateSession>(
  {
    sessionToken:    { type: String, index: true },
    assessmentId:    { type: Schema.Types.Mixed,  index: true },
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
    startTime:             { type: Date },
    endTime:               { type: Date },
    submittedAt:           { type: Date },
    score:                 { type: Number },
    passed:                { type: Boolean },
    identityVerified:      { type: Boolean },
    verificationImagePath: { type: String },
    aiFeedback:            { type: String },
    proctoring: {
      proctoringScore:     { type: Number },
      tabSwitchCount:      { type: Number },
      fullscreenExitCount: { type: Number },
      noFaceCount:         { type: Number },
      multipleFaceCount:   { type: Number },
      lookawayCount:       { type: Number },
      externalObjectCount: { type: Number },
      violations:          { type: [violationSchema], default: [] },
    },
    answers: [
      {
        questionId: { type: String },
        answer:     { type: String },
        timeSpent:  { type: Number },
        _id:        false,
      },
    ],
    recording: {
      status: { type: String },
      chunks: [
        {
          index:      { type: Number },
          streamType: { type: String },
          gcpPath:    { type: String },
          uploadedAt: { type: Date },
          sizeBytes:  { type: Number },
          _id:        false,
        },
      ],
    },
    deviceInfo: {
      isLowEnd: { type: Boolean },
    },
  },
  { timestamps: true, collection: "candidatesessions", strict: false },
);

// Live model — default mongoose connection (MONGO_URI)
export const CandidateSessionModel = mongoose.model<ICandidateSession>(
  "CandidateSession",
  sessionSchema,
);

// Test model — dedicated test connection (MONGO_TEST_URI)
const CandidateSessionTestModel = testConn.model<ICandidateSession>(
  "CandidateSession",
  sessionSchema,
);

export const getCandidateSessionModel = (mode: "test" | "live"): Model<ICandidateSession> =>
  mode === "test" ? CandidateSessionTestModel : CandidateSessionModel;
