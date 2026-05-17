import jwt, { SignOptions } from "jsonwebtoken";

import { env } from "../config/env";
import { AccessTokenPayload, AuthTokens, RefreshTokenPayload } from "../interfaces/auth.interface";

export const tokenService = {
  generateAccessToken(payload: AccessTokenPayload): string {
    const options: SignOptions = { expiresIn: env.jwtAccessExpiresIn as SignOptions["expiresIn"] };
    return jwt.sign(payload, env.jwtAccessSecret, options);
  },

  generateRefreshToken(payload: RefreshTokenPayload): string {
    const options: SignOptions = { expiresIn: env.jwtRefreshExpiresIn as SignOptions["expiresIn"] };
    return jwt.sign(payload, env.jwtRefreshSecret, options);
  },

  verifyAccessToken(token: string): AccessTokenPayload {
    return jwt.verify(token, env.jwtAccessSecret) as AccessTokenPayload;
  },

  verifyRefreshToken(token: string): RefreshTokenPayload {
    return jwt.verify(token, env.jwtRefreshSecret) as RefreshTokenPayload;
  },

  issueAuthTokens(input: { userId: string; email: string }): AuthTokens {
    const accessToken = this.generateAccessToken({ userId: input.userId, email: input.email });
    const refreshToken = this.generateRefreshToken({ userId: input.userId, email: input.email });

    return { accessToken, refreshToken };
  },
  issueResetToken(payload: { userId: string; email: string }): string {
  const options: SignOptions = { expiresIn: "15m" };
  return jwt.sign(payload, env.jwtAccessSecret, options);
},

verifyResetToken(token: string): { userId: string; email: string } | null {
  try {
    return jwt.verify(token, env.jwtAccessSecret) as { userId: string; email: string };
  } catch {
    return null;
  }
},
};
