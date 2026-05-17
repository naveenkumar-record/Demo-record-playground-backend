import { Schema, model } from "mongoose";

export type VerificationMethodDocument = {
  recordVerificationId: string;
  type: "human" | "assessment";
  endorsementTypeId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const verificationMethodSchema = new Schema<VerificationMethodDocument>(
  {
    recordVerificationId: { type: String, required: true, trim: true, index: true },
    type: { type: String, enum: ["human", "assessment"], required: true },
    endorsementTypeId: { type: String, default: null, trim: true },
  },
  { strict: false, timestamps: true, collection: "verification_methods" },
);

export const VerificationMethodModel = model<VerificationMethodDocument>(
  "VerificationMethod",
  verificationMethodSchema,
);
