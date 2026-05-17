import { Schema, model } from "mongoose";
import crypto from "crypto";

export type OrgProjectDocument = {
  projectId:  string;
  orgId:      string;
  name:       string;
  createdBy:  string;
  createdAt:  Date;
  updatedAt:  Date;
};

const orgProjectSchema = new Schema<OrgProjectDocument>(
  {
    projectId: {
      type:      String,
      required:  true,
      unique:    true,
      immutable: true,
      default:   () => `proj_${crypto.randomBytes(8).toString("hex")}`,
    },
    orgId: {
      type:     String,
      required: true,
      trim:     true,
      index:    true,
    },
    name: {
      type:     String,
      required: true,
      trim:     true,
    },
    createdBy: {
      type:     String,
      required: true,
      trim:     true,
    },
  },
  {
    timestamps: true,
    collection: "record_studio_org_projects",
  },
);

export const OrgProjectModel = model<OrgProjectDocument>("OrgProject", orgProjectSchema);
