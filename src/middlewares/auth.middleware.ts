import { NextFunction, Response } from "express";

import { AUTH_MESSAGES } from "../constants/auth.constants";
import { HTTP_STATUS } from "../constants/http.constants";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { ApiError } from "../utils/api-error";
import { tokenService } from "../services/token.service";

export const requireAuth = (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined;

  if (!token) {
    next(new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_CREDENTIALS));
    return;
  }

  try {
    const payload = tokenService.verifyAccessToken(token);
    req.user = { userId: payload.userId, email: payload.email };
    next();
  } catch {
    next(new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_CREDENTIALS));
  }
};
