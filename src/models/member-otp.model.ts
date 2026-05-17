import crypto from "crypto";
import mongoose, { Document, Schema } from "mongoose";

export interface OtpDocument extends Document {
  otpTokenId: string;
  email: string;
  otp: string;
  expiresAt: Date;
  isUsed: boolean;
  purpose: "email_verification" | "password_reset";
  createdAt: Date;
  updatedAt: Date;
}

const OtpSchema = new Schema<OtpDocument>(
  {
    otpTokenId: {
      type: String,
      default: () => crypto.randomBytes(16).toString("hex"),
      unique: true,
    },
    email: { type: String, required: true, lowercase: true },
    otp: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    isUsed: { type: Boolean, default: false },
    purpose: {
      type: String,
      enum: ["email_verification", "password_reset"],
      required: true,
    },
  },
  { timestamps: true },
);

OtpSchema.index({ email: 1, purpose: 1 });
OtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpModel = mongoose.model<OtpDocument>("Otp", OtpSchema, "record_studio_otp");
