import { Schema, model } from "mongoose";

export type ProjectDocument = {
  recordVerificationId: string;
  externalProjectId: string;
  recordProjectId: string;
  recordStudentId: string;
  projectName: string;
  description: string;
  startDate: Date;
  endDate: Date;
  createdAt: Date;
  updatedAt: Date;
};

const projectSchema = new Schema<ProjectDocument>(
  {
    recordVerificationId: { type: String, required: true, trim: true, index: true },
    externalProjectId: { type: String, default: "", trim: true },
    recordProjectId: { type: String, default: "", trim: true },
    recordStudentId: { type: String, default: "", trim: true },
    projectName: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    startDate: { type: Date },
    endDate: { type: Date },
  },
  { strict: false, timestamps: true, collection: "projects" },
);

export const ProjectModel = model<ProjectDocument>("Project", projectSchema);
