import { Schema, model, Model } from "mongoose";
import { testConn } from "../config/database";

export type MemberUserAccessRole = "superadmin" | "reader";

export type MemberUserAccessDocument = {
  orgId: string;
  userId: string;
  email: string;
  role: MemberUserAccessRole;
  invitedUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

const memberUserAccessSchema = new Schema<MemberUserAccessDocument>(
  {
    orgId: {
      type: String,
      required: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ["superadmin", "reader"],
      required: true,
    },
    invitedUserId: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "record_studio_users_access",
  },
);

memberUserAccessSchema.index({ orgId: 1, userId: 1 }, { unique: true });

// Live model — default mongoose connection (MONGO_URI)
export const MemberUserAccessModel = model<MemberUserAccessDocument>(
  "RecordStudioUserAccess",
  memberUserAccessSchema,
);

// Test model — dedicated test connection (MONGO_TEST_URI)
const TestMemberUserAccessModel = testConn.model<MemberUserAccessDocument>(
  "TestRecordStudioUserAccess",
  memberUserAccessSchema,
  "record_studio_users_access",
);

export const getMemberUserAccessModel = (mode: "test" | "live"): Model<MemberUserAccessDocument> =>
  mode === "test" ? TestMemberUserAccessModel : MemberUserAccessModel;
