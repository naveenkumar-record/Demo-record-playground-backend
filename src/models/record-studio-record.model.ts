import crypto from "crypto";
import { Schema, model, Model } from "mongoose";
import { testConn } from "../config/database";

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
    collection: "whitecollar_records",
  }
);

recordStudioRecordSchema.index({ orgId: 1, userEmail: 1 });

// Live model uses the default mongoose connection (MONGO_URI).
// Test model uses the dedicated test connection (MONGO_TEST_URI).
export const RecordStudioRecordModel     = model<RecordStudioRecordDocument>(
  "RecordStudioRecord",
  recordStudioRecordSchema,
);
const RecordStudioRecordTestModel        = testConn.model<RecordStudioRecordDocument>(
  "RecordStudioRecord",
  recordStudioRecordSchema,
);

export const getRecordStudioRecordModel = (mode: "test" | "live"): Model<RecordStudioRecordDocument> =>
  mode === "test" ? RecordStudioRecordTestModel : RecordStudioRecordModel;
