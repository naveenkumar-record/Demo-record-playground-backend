import { Schema, model } from "mongoose";

export type ReviewerDetailDocument = {
  recordVerificationId: string;
  name: string;
  email: string;
  company: string;
  website: string;
  createdAt: Date;
  updatedAt: Date;
};

const reviewerDetailSchema = new Schema<ReviewerDetailDocument>(
  {
    recordVerificationId: { type: String, required: true, trim: true, index: true },
    name: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true },
    company: { type: String, default: "", trim: true },
    website: { type: String, default: "", trim: true },
  },
  { strict: false, timestamps: true, collection: "reviewer_details" },
);

export const ReviewerDetailModel = model<ReviewerDetailDocument>(
  "ReviewerDetail",
  reviewerDetailSchema,
);
