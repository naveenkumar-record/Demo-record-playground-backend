import { Schema, model, Model } from "mongoose";
import { generateRandomId } from "../utils/id-generator";
import { testConn } from "../config/database";

export type LogoCropData = {
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
};

export type MemberOrganizationDocument = {
  orgId: string;
  userId: string;
  orgName: string;
  orgRole: string;
  userRole: string;
  logoUrl: string;
  logoCropData: LogoCropData;
  gstNo: string;
  streetAddress: string;
  city: string;
  state: string;
  pinCode: string;
  country: string;
  createdAt: Date;
  updatedAt: Date;
};

const memberOrganizationSchema = new Schema<MemberOrganizationDocument>(
  {
    orgId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      default: () => generateRandomId(),
    },
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    orgName: {
      type: String,
      required: true,
      trim: true,
    },
    orgRole: {
      type: String,
      required: true,
      trim: true,
    },
    userRole: {
      type: String,
      required: true,
      default: "owner",
      trim: true,
    },
    logoUrl: {
      type: String,
      default: "",
      trim: true,
    },
    logoCropData: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
      width: { type: Number, default: 100 },
      height: { type: Number, default: 100 },
      zoom: { type: Number, default: 1 },
    },
    gstNo: {
      type: String,
      default: "",
      trim: true,
    },
    streetAddress: {
      type: String,
      default: "",
      trim: true,
    },
    city: {
      type: String,
      default: "",
      trim: true,
    },
    state: {
      type: String,
      default: "",
      trim: true,
    },
    pinCode: {
      type: String,
      default: "",
      trim: true,
    },
    country: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    timestamps: true,
    collection: "record_studio_users_organization",
  },
);

// Live model — default mongoose connection (MONGO_URI)
export const MemberOrganizationModel = model<MemberOrganizationDocument>(
  "RecordStudioUsersOrganization",
  memberOrganizationSchema,
);

// Test model — dedicated test connection (MONGO_TEST_URI)
const TestMemberOrganizationModel = testConn.model<MemberOrganizationDocument>(
  "TestRecordStudioUsersOrganization",
  memberOrganizationSchema,
  "record_studio_users_organization",
);

export const getMemberOrganizationModel = (mode: "test" | "live"): Model<MemberOrganizationDocument> =>
  mode === "test" ? TestMemberOrganizationModel : MemberOrganizationModel;
