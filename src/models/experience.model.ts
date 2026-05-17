import { Schema, model } from "mongoose";

export type ExperienceDocument = {
  recordVerificationId: string;
  externalExpId: string;
  recordExpId: string;
  recordStudentId: string;
  companyName: string;
  role: string;
  description: string;
  startDate: Date;
  endDate: Date;
  createdAt: Date;
  updatedAt: Date;
};

const experienceSchema = new Schema<ExperienceDocument>(
  {
    recordVerificationId: { type: String, required: true, trim: true, index: true },
    externalExpId: { type: String, default: "", trim: true },
    recordExpId: { type: String, default: "", trim: true },
    recordStudentId: { type: String, default: "", trim: true },
    companyName: { type: String, default: "", trim: true },
    role: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    startDate: { type: Date },
    endDate: { type: Date },
  },
  { strict: false, timestamps: true, collection: "experiences" },
);

export const ExperienceModel = model<ExperienceDocument>("Experience", experienceSchema);
