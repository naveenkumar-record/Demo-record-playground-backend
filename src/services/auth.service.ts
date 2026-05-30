import { AUTH_MESSAGES } from "../constants/auth.constants";
import { HTTP_STATUS } from "../constants/http.constants";
import { env } from "../config/env";
import { UserDocument, UserModel } from "../models/user.model";
import { ApiError } from "../utils/api-error";
import { comparePassword, hashPassword } from "../utils/password";
import { emailService } from "./email.service";
import { otpService } from "./member-otp.service";
import { tokenService } from "./token.service";
import { resetPasswordTemplate, verificationTemplate } from "../views/email-templates";
import { MemberOrganizationModel } from "../models/member-organization.model";
import { MemberUserAccessModel } from "../models/member-user-access.model";

const hasAnyOrganization = async (userId: string): Promise<boolean> => {
  const owned = await MemberOrganizationModel.findOne({ userId }).select("_id").lean();
  if (owned) return true;
  const invited = await MemberUserAccessModel.findOne({ userId }).select("_id").lean();
  return Boolean(invited);
};

/**
 * Verify a Google OAuth access_token server-side by calling Google's tokeninfo
 * endpoint. Returns the verified email — rejects if the token is invalid, expired,
 * or the email is not verified by Google.
 *
 * This MUST happen on the backend so the email cannot be spoofed by a client
 * that simply crafts a POST body with any email they want.
 */
const verifyGoogleAccessToken = async (accessToken: string): Promise<{ email: string }> => {
  if (!env.googleClientId) {
    throw new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, AUTH_MESSAGES.GOOGLE_NOT_CONFIGURED);
  }

  const res = await fetch(
    `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
    { signal: AbortSignal.timeout(10_000) },
  );

  if (!res.ok) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_GOOGLE_TOKEN);
  }

  const info = (await res.json()) as {
    email?: string;
    email_verified?: string;
    aud?: string;
    azp?: string;
    error_description?: string;
  };

  if (info.error_description || !info.email) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_GOOGLE_TOKEN);
  }

  if (info.email_verified !== "true") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.GOOGLE_EMAIL_NOT_VERIFIED);
  }

  // aud or azp must match our client — prevents tokens issued for other apps
  const audience = info.aud ?? info.azp ?? "";
  if (audience !== env.googleClientId) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_GOOGLE_TOKEN);
  }

  return { email: info.email.toLowerCase() };
};

type AuthUserProfile = {
  userId: string;
  email: string;
  isEmailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const toAuthUserProfile = (
  user: Pick<UserDocument, "userId" | "email" | "isEmailVerified" | "createdAt" | "updatedAt">,
): AuthUserProfile => {
  return {
    userId: user.userId,
    email: user.email,
    isEmailVerified: user.isEmailVerified,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};


export const authService = {
  /** Register a new refresh token for a user (one entry per device/session). */
  async addSession(userId: string, refreshToken: string) {
    await UserModel.findOneAndUpdate(
      { userId },
      { $push: { refreshTokens: refreshToken } },
    );
  },

  async checkEmail(input: { email: string }) {
    const user = await UserModel.findOne({ email: input.email.toLowerCase() }).select("password");
    if (!user) {
      return { exists: false, hasPassword: false };
    }

    return {
      exists: true,
      hasPassword: Boolean(user.password),
    };
  },
async verifyResetCode(input: { email: string; code: string }) {
  const user = await UserModel.findOne({ email: input.email.toLowerCase() });
  if (!user) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
  }

  const isValid = await otpService.validate(user.email, input.code, "password_reset");
  if (!isValid) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
  }

  const resetToken = tokenService.issueResetToken({ userId: user.userId, email: user.email });
  return { resetToken };
},

async resetPassword(input: { resetToken: string; newPassword: string }) {

  const payload = tokenService.verifyResetToken(input.resetToken);

  if (!payload) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
  }

  const user = await UserModel.findOne({ email: payload.email.toLowerCase() });
  if (!user) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
  }

  user.password = await hashPassword(input.newPassword);
  await user.save();
},


  async signup(input: { email: string; password: string }) {
    const email = input.email.toLowerCase();
    const existing = await UserModel.findOne({ email });

    if (existing && existing.isEmailVerified) {
      throw new ApiError(HTTP_STATUS.CONFLICT, AUTH_MESSAGES.EMAIL_ALREADY_EXISTS);
    }

    const passwordHash = await hashPassword(input.password);
    const user =
      existing ??
      new UserModel({
        email,
        isEmailVerified: false,
      });

    user.password = passwordHash;
    user.isEmailVerified = false;
    await user.save();

    const otp = await otpService.generate(user.email, "email_verification");
    await emailService.sendEmail({
      to: user.email,
      subject: `Your Record verification code is ${otp}`,
      html: verificationTemplate(otp),
    });

    return { email: user.email, userId: user.userId };
  },

  async verifySignupCode(input: { email: string; code: string }) {
    const user = await UserModel.findOne({ email: input.email.toLowerCase() });
    if (!user) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
    }

    const isValid = await otpService.validate(user.email, input.code, "email_verification");
    if (!isValid) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
    }

    const signupToken = tokenService.issueResetToken({ userId: user.userId, email: user.email });
    return { signupToken };
  },

  async completeSignup(input: { signupToken: string; password: string }) {
    const payload = tokenService.verifyResetToken(input.signupToken);
    if (!payload) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
    }

    const user = await UserModel.findOne({ email: payload.email.toLowerCase() });
    if (!user) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
    }

    user.password = await hashPassword(input.password);
    user.isEmailVerified = true;
    await user.save();

    const hasOrganization = await hasAnyOrganization(user.userId);
    return { ...toAuthUserProfile(user), hasOrganization };
  },

  async verifyEmail(input: { email: string; code: string }) {
    const user = await UserModel.findOne({ email: input.email.toLowerCase() });
    if (!user) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
    }

    const isValid = await otpService.validate(user.email, input.code, "email_verification");
    if (!isValid) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
    }

    user.isEmailVerified = true;
    await user.save();

    const hasOrganization = await hasAnyOrganization(user.userId);
    return { ...toAuthUserProfile(user), hasOrganization };
  },

  async resendVerification(input: { email: string }) {
    const user = await UserModel.findOne({ email: input.email.toLowerCase() });
    if (!user || user.isEmailVerified) {
      return;
    }

    const otp = await otpService.generate(user.email, "email_verification");
    await emailService.sendEmail({
      to: user.email,
      subject: `Your Record verification code is ${otp}`,
      html: verificationTemplate(otp),
    });
  },

  async login(input: { email: string; password: string }) {
    const user = await UserModel.findOne({ email: input.email.toLowerCase() });

    if (!user) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_CREDENTIALS);
    }

    if (!user.password) {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.PASSWORD_LOGIN_NOT_AVAILABLE);
    }

    const isPasswordValid = await comparePassword(input.password, user.password);
    if (!isPasswordValid) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_CREDENTIALS);
    }

    if (!user.isEmailVerified) {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.EMAIL_NOT_VERIFIED);
    }

    return {
      ...toAuthUserProfile(user),
      hasOrganization: await hasAnyOrganization(user.userId),
    };
  },

  async googleLogin(accessToken: string) {
    // Server-side verification: confirm the token is genuine and get the real email
    const googleUser = await verifyGoogleAccessToken(accessToken);

    let user = await UserModel.findOne({ email: googleUser.email });

    if (!user) {
      user = new UserModel({
        email: googleUser.email,
        isEmailVerified: true,
      });
    } else {
      user.isEmailVerified = true;
    }

    await user.save();

    return {
      user:            toAuthUserProfile(user),
      hasPassword:     Boolean(user.password),
      hasOrganization: await hasAnyOrganization(user.userId),
    };
  },

  async setPassword(input: { userId: string; password: string }) {
    const user = await UserModel.findOne({ userId: input.userId });
    if (!user) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_CREDENTIALS);
    }

    user.password = await hashPassword(input.password);
    await user.save();

    const hasOrganization = await hasAnyOrganization(user.userId);
    return { hasOrganization };
  },

  async setPasswordWithCode(input: { resetToken: string; password: string }) {
  const payload = tokenService.verifyResetToken(input.resetToken);
  if (!payload) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
  }

  const user = await UserModel.findOne({ email: payload.email.toLowerCase() });
  if (!user) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.INVALID_OR_EXPIRED_CODE);
  }

  user.password = await hashPassword(input.password);
  await user.save();

  const hasOrganization = await hasAnyOrganization(user.userId);
  return { hasOrganization };
},

  async forgotPassword(input: { email: string }) {
    const user = await UserModel.findOne({ email: input.email.toLowerCase() });
    if (!user) {
      return;
    }

    const otp = await otpService.generate(user.email, "password_reset");
    await emailService.sendEmail({
      to: user.email,
      subject: `Your Record password reset code is ${otp}`,
      html: resetPasswordTemplate(otp),
    });
  },

 

  async refresh(refreshToken: string): Promise<{ userId: string; email: string; newRefreshToken: string }> {
    let payload;
    try {
      payload = tokenService.verifyRefreshToken(refreshToken);
    } catch {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_REFRESH_TOKEN);
    }

    const user = await UserModel.findOne({ userId: payload.userId });
    if (!user || !user.refreshTokens.includes(refreshToken)) {
      // Unknown token — possible reuse attack; wipe all sessions for safety
      if (user) {
        user.refreshTokens = [];
        await user.save();
      }
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_REFRESH_TOKEN);
    }

    // Rotate: remove old token, push new one
    const newRefreshToken = tokenService.generateRefreshToken({ userId: user.userId, email: user.email });
    user.refreshTokens = user.refreshTokens.filter((t) => t !== refreshToken);
    user.refreshTokens.push(newRefreshToken);
    await user.save();

    return { userId: user.userId, email: user.email, newRefreshToken };
  },

  async logout(userId: string, refreshToken: string) {
    await UserModel.findOneAndUpdate(
      { userId },
      { $pull: { refreshTokens: refreshToken } },
    );
  },
};