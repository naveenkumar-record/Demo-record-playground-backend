import { Schema, model } from "mongoose";

export type MembersPaymentDetailDocument = {
  orgId: string;
  invoiceId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  status: "paid";
  amount: number;
  paidAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

const membersPaymentDetailSchema = new Schema<MembersPaymentDetailDocument>(
  {
    orgId: { type: String, required: true, trim: true, index: true },
    invoiceId: { type: String, required: true, trim: true, index: true },
    razorpayOrderId: { type: String, required: true, trim: true },
    razorpayPaymentId: { type: String, required: true, unique: true, trim: true },
    razorpaySignature: { type: String, required: true, trim: true },
    status: { type: String, enum: ["paid"], default: "paid" },
    amount: { type: Number, required: true },
    paidAt: { type: Date, required: true },
  },
  { timestamps: true, collection: "record_studio_users_payment_details" },
);

export const MembersPaymentDetailModel = model<MembersPaymentDetailDocument>(
  "RecordStudioUsersPaymentDetail",
  membersPaymentDetailSchema,
);
