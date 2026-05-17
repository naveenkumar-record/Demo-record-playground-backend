import crypto from "crypto";
import { OTP_EXPIRY_MINUTES } from "../constants/auth.constants";
import { OtpModel } from "../models/member-otp.model";

type OtpPurpose = "email_verification" | "password_reset";

const generateCode = (): string => {
  const num = parseInt(crypto.randomBytes(3).toString("hex"), 16) % 1000000;
  return num.toString().padStart(6, "0");
};

export const otpService = {
  async generate(email: string, purpose: OtpPurpose): Promise<string> {
    // Invalidate any existing unused OTPs for same email + purpose
    await OtpModel.deleteMany({ email: email.toLowerCase(), purpose, isUsed: false });

    const otp = generateCode();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await OtpModel.create({
      email: email.toLowerCase(),
      otp,
      expiresAt,
      purpose,
      isUsed: false,
    });

    return otp;
  },

  async validate(email: string, code: string, purpose: OtpPurpose): Promise<boolean> {
    const record = await OtpModel.findOne({
      email: email.toLowerCase(),
      purpose,
      isUsed: false,
      expiresAt: { $gt: new Date() },
    });

    if (!record || record.otp !== code) {
      return false;
    }

    // Mark used, then delete
    record.isUsed = true;
    await record.save();
    await OtpModel.deleteOne({ _id: record._id });

    return true;
  },
};