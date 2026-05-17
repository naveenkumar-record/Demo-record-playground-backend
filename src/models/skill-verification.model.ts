import { Schema, model } from "mongoose";

export type SkillVerificationDocument = {
  recordVerificationId: string;
  skillId: string;
  proofUrls: string[];
  verified: boolean;
  keyId: string;
  recorduserId: string;
  createdAt: Date;
  updatedAt: Date;
};

const skillVerificationSchema = new Schema<SkillVerificationDocument>(
  {
    recordVerificationId: { type: String, required: true, trim: true, index: true },
    skillId: { type: String, required: true, trim: true, index: true },
    proofUrls: { type: [String], default: [] },
    verified: { type: Boolean, required: true, default: false, index: true },
    keyId: { type: String, required: true, trim: true, index: true },
    recorduserId: { type: String, required: true, trim: true, index: true },
  },
  { timestamps: true, collection: "skill_verifications" },
);

export const SkillVerificationModel = model<SkillVerificationDocument>(
  "SkillVerification",
  skillVerificationSchema,
);
