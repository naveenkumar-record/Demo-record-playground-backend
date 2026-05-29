import crypto from "crypto";
import { Schema, model } from "mongoose";

// ── Sub-types ─────────────────────────────────────────────────────────────────

export type CandidateProject = {
  projectName:  string;
  description:  string;
};

export type CandidateWorkExperience = {
  companyName:         string;
  yearsOfExperience:   number;
};

export type CandidateCertificate = {
  certificateName:  string;
  organizationName: string;
};

// ── Document type ─────────────────────────────────────────────────────────────

export type CandidateProfileDocument = {
  candidateProfileId: string;
  orgId:              string;
  assessmentId:       string;   // empty string if not linked
  name:               string;
  email:              string;
  projects:           CandidateProject[];
  workExperience:     CandidateWorkExperience[];
  certificates:       CandidateCertificate[];
  createdAt:          Date;
  updatedAt:          Date;
};

// ── Sub-schemas ───────────────────────────────────────────────────────────────

const projectSchema = new Schema<CandidateProject>(
  {
    projectName: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
  },
  { _id: false },
);

const workExperienceSchema = new Schema<CandidateWorkExperience>(
  {
    companyName:       { type: String, required: true, trim: true },
    yearsOfExperience: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const certificateSchema = new Schema<CandidateCertificate>(
  {
    certificateName:  { type: String, required: true, trim: true },
    organizationName: { type: String, required: true, trim: true },
  },
  { _id: false },
);

// ── Main schema ───────────────────────────────────────────────────────────────

const candidateProfileSchema = new Schema<CandidateProfileDocument>(
  {
    candidateProfileId: {
      type: String, required: true, unique: true, immutable: true,
      default: () => `cprof_${crypto.randomBytes(8).toString("hex")}`,
    },
    orgId:          { type: String, required: true, trim: true, index: true },
    assessmentId:   { type: String, default: "", trim: true, index: true },
    name:           { type: String, required: true, trim: true },
    email:          { type: String, required: true, trim: true, lowercase: true },
    projects:       { type: [projectSchema],       default: [] },
    workExperience: { type: [workExperienceSchema], default: [] },
    certificates:   { type: [certificateSchema],   default: [] },
  },
  { timestamps: true, collection: "whitecollar_candidate_profiles" },
);

candidateProfileSchema.index({ orgId: 1, email: 1 });
candidateProfileSchema.index({ orgId: 1, assessmentId: 1 });

export const CandidateProfileModel = model<CandidateProfileDocument>(
  "CandidateProfile",
  candidateProfileSchema,
);
