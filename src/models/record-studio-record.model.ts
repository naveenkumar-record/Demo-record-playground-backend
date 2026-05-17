import crypto from "crypto";
import { Schema, model } from "mongoose";

export type RecordStudioSkillEntry = {
  skillId: string;
  name: string;
};

export type RecordStudioRecordDocument = {
  recordId: string;
  webhookEventId?: string;
  orgId: string;
  keyId: string;
  mode: "test" | "live";
  courseName: string;
  skills: RecordStudioSkillEntry[];
  username: string;
  userEmail: string;
  createdAt: Date;
  updatedAt: Date;
};

const recordStudioRecordSchema = new Schema<RecordStudioRecordDocument>(
  {
    recordId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      default: () => `rec_${crypto.randomBytes(10).toString("hex")}`,
    },
    webhookEventId: { type: String, trim: true, unique: true, sparse: true },
    orgId: { type: String, required: true, trim: true, index: true },
    keyId: { type: String, required: true, trim: true, index: true },
    mode: { type: String, enum: ["test", "live"], required: true },
    courseName: { type: String, required: true, trim: true },
    skills: [
      {
        skillId: { type: String, required: true, trim: true },
        name: { type: String, required: true, trim: true },
        _id: false,
      },
    ],
    username: { type: String, required: true, trim: true },
    userEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
  },
  {
    timestamps: true,
    collection: "record_studio_records",
  }
);

recordStudioRecordSchema.index({ orgId: 1, userEmail: 1 });

export const RecordStudioRecordModel = model<RecordStudioRecordDocument>(
  "RecordStudioRecord",
  recordStudioRecordSchema
);
