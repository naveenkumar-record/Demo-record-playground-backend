import { Schema, model } from "mongoose";

export type CertificateDocument = {
  recordVerificationId: string;
  externalCertificateId: string;
  recordCertificateId: string;
  recordStudentId: string;
  certificateName: string;
  description: string;
  issueDate: Date;
  issuedCompanyName: string;
  createdAt: Date;
  updatedAt: Date;
};

const certificateSchema = new Schema<CertificateDocument>(
  {
    recordVerificationId: { type: String, required: true, trim: true, index: true },
    externalCertificateId: { type: String, default: "", trim: true },
    recordCertificateId: { type: String, default: "", trim: true },
    recordStudentId: { type: String, default: "", trim: true },
    certificateName: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    issueDate: { type: Date },
    issuedCompanyName: { type: String, default: "", trim: true },
  },
  { strict: false, timestamps: true, collection: "certificates" },
);

export const CertificateModel = model<CertificateDocument>("Certificate", certificateSchema);
