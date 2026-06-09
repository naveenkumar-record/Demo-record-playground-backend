import { Schema, model, Model } from "mongoose";
import crypto from "crypto";
import { testConn } from "../config/database";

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

// Live model — default mongoose connection (MONGO_URI)
export const OrgProjectModel = model<OrgProjectDocument>("OrgProject", orgProjectSchema);

// Test model — dedicated test connection (MONGO_TEST_URI)
const TestOrgProjectModel = testConn.model<OrgProjectDocument>(
  "TestOrgProject",
  orgProjectSchema,
  "record_studio_org_projects",
);

export const getOrgProjectModel = (mode: "test" | "live"): Model<OrgProjectDocument> =>
  mode === "test" ? TestOrgProjectModel : OrgProjectModel;
