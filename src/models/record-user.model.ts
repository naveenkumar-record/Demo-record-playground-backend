import { Schema, model } from "mongoose";

export type RecordUserDocument = {
  recordUserId: string;
  name: string;
  phoneNumber: string;
  externalStudentId: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
};

const recordUserSchema = new Schema<RecordUserDocument>(
  {
    recordUserId: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    phoneNumber: { type: String, default: "", trim: true },
    externalStudentId: { type: String, default: "", trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
  },
  { timestamps: true, collection: "record_users" },
);

export const RecordUserModel = model<RecordUserDocument>("RecordUser", recordUserSchema);
