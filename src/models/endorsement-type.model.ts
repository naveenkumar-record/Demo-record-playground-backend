import { Schema, model } from "mongoose";

export type EndorsementTypeDocument = {
  endorsementTypeId: string;
  name: string;
  trustLevel: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
};

const endorsementTypeSchema = new Schema<EndorsementTypeDocument>(
  {
    endorsementTypeId: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    trustLevel: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
  },
  { strict: false, timestamps: true, collection: "endorsement_types" },
);

export const EndorsementTypeModel = model<EndorsementTypeDocument>(
  "EndorsementType",
  endorsementTypeSchema,
);
