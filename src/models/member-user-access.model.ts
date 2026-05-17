import { Schema, model } from "mongoose";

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

export const MemberUserAccessModel = model<MemberUserAccessDocument>(
  "RecordStudioUserAccess",
  memberUserAccessSchema,
);
