import { Schema, model } from "mongoose";

export type InvoiceDocument = {
  invoiceId: string;
  orgId: string;
  month: number;
  year: number;
  totalVerifications: number;
  subtotal: number;
  gst: number;
  total: number;
  status: "pending" | "paid";
  dueDate: Date;
  createdAt: Date;
  updatedAt: Date;
};

const invoiceSchema = new Schema<InvoiceDocument>(
  {
    invoiceId: { type: String, required: true, trim: true, index: true },
    orgId: { type: String, required: true, trim: true, index: true },
    month: { type: Number, required: true },
    year: { type: Number, required: true },
    totalVerifications: { type: Number, required: true, default: 0 },
    subtotal: { type: Number, required: true, default: 0 },
    gst: { type: Number, required: true, default: 0 },
    total: { type: Number, required: true, default: 0 },
    status: { type: String, enum: ["pending", "paid"], default: "pending" },
    dueDate: { type: Date, required: true },
  },
  {
    timestamps: true,
    collection: "record_studio_users_invoices",
  },
);

invoiceSchema.index({ orgId: 1, month: 1, year: 1 }, { unique: true });

export const InvoiceModel = model<InvoiceDocument>("Invoice", invoiceSchema);
