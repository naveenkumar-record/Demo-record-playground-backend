import { JwtPayload } from "jsonwebtoken";

export type AccessTokenPayload = JwtPayload & {
  userId: string;
  email: string;
};

export type RefreshTokenPayload = JwtPayload & {
  userId: string;
  email: string;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};
