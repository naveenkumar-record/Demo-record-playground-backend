import { Request, Response } from "express";
import { AUTH_MESSAGES, REFRESH_COOKIE_NAME } from "../constants/auth.constants";
import { HTTP_STATUS } from "../constants/http.constants";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler } from "../helpers/async-handler";
import { authService } from "../services/auth.service";
import { tokenService } from "../services/token.service";
import { userService } from "../services/user.service";
import { apiResponse } from "../utils/api-response";
import { env } from "../config/env";

// NODE_ENV may be left as "development" in Cloud Run .env files by mistake.
// COOKIE_SECURE=true in env lets us force proper cross-domain cookie flags
// without changing NODE_ENV on the host.
const isProduction = env.nodeEnv === "production" || env.cookieSecure;

const setRefreshCookie = (res: Response, refreshToken: string): void => {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: isProduction ? "none" : "lax",
    secure:   isProduction,
    maxAge:   7 * 24 * 60 * 60 * 1000,
  });
};

const clearRefreshCookie = (res: Response): void => {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: isProduction ? "none" : "lax",
    secure:   isProduction,
  });
};

export const authController = {
  checkEmail: asyncHandler(async (req: Request, res: Response) => {
    const data = await authService.checkEmail(req.body);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.EMAIL_STATUS_FETCHED,
        data,
      }),
    );
  }),

  signup: asyncHandler(async (req: Request, res: Response) => {
    const data = await authService.signup(req.body);

    res.status(HTTP_STATUS.CREATED).json(
      apiResponse({
        message: AUTH_MESSAGES.SIGNUP_SUCCESS,
        data,
      }),
    );
  }),

  verifyEmail: asyncHandler(async (req: Request, res: Response) => {
    const user = await authService.verifyEmail(req.body);
    const tokens = tokenService.issueAuthTokens({ userId: user.userId, email: user.email });
    await authService.addSession(user.userId, tokens.refreshToken);

    setRefreshCookie(res, tokens.refreshToken);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.EMAIL_VERIFIED,
        data: {
          accessToken: tokens.accessToken,
          user,
        },
      }),
    );
  }),

  verifySignupCode: asyncHandler(async (req: Request, res: Response) => {
    const { signupToken } = await authService.verifySignupCode(req.body);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.SIGNUP_CODE_VERIFIED,
        data: { signupToken },
      }),
    );
  }),

  completeSignup: asyncHandler(async (req: Request, res: Response) => {
    const user = await authService.completeSignup(req.body);
    const tokens = tokenService.issueAuthTokens({ userId: user.userId, email: user.email });
    await authService.addSession(user.userId, tokens.refreshToken);

    setRefreshCookie(res, tokens.refreshToken);

    res.status(HTTP_STATUS.CREATED).json(
      apiResponse({
        message: AUTH_MESSAGES.SIGNUP_COMPLETE,
        data: {
          accessToken: tokens.accessToken,
          user,
          hasOrganization: user.hasOrganization,
        },
      }),
    );
  }),

  
verifyResetCode: asyncHandler(async (req: Request, res: Response) => {
  const { resetToken } = await authService.verifyResetCode(req.body);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({
      message: AUTH_MESSAGES.RESET_CODE_VERIFIED,
      data: { resetToken },
    }),
  );
}),

resetPassword: asyncHandler(async (req: Request, res: Response) => {
  await authService.resetPassword(req.body);

  clearRefreshCookie(res);
  res.status(HTTP_STATUS.OK).json(
    apiResponse({
      message: AUTH_MESSAGES.PASSWORD_RESET_SUCCESS,
    }),
  );
}),
  resendVerification: asyncHandler(async (req: Request, res: Response) => {
    await authService.resendVerification(req.body);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.VERIFICATION_CODE_RESENT,
      }),
    );
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const user = await authService.login(req.body);
    const tokens = tokenService.issueAuthTokens({ userId: user.userId, email: user.email });
    await authService.addSession(user.userId, tokens.refreshToken);

    setRefreshCookie(res, tokens.refreshToken);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.LOGIN_SUCCESS,
        data: {
          accessToken: tokens.accessToken,
          user,
          hasOrganization: user.hasOrganization,
        },
      }),
    );
  }),

  /**
   * Google SSO — receives a verified email from the frontend
   * (frontend fetched it from Google's userinfo API using the access_token
   * returned by @react-oauth/google after the user consented).
   */
  googleLogin: asyncHandler(async (req: Request, res: Response) => {
    const { accessToken: googleAccessToken } = req.body as { accessToken: string };

    const result = await authService.googleLogin(googleAccessToken);
    const tokens = tokenService.issueAuthTokens({ userId: result.user.userId, email: result.user.email });
    await authService.addSession(result.user.userId, tokens.refreshToken);

    setRefreshCookie(res, tokens.refreshToken);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.GOOGLE_LOGIN_SUCCESS,
        data: {
          accessToken:     tokens.accessToken,
          user:            result.user,
          hasPassword:     result.hasPassword,
          hasOrganization: result.hasOrganization,
        },
      }),
    );
  }),

  setPassword: asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      res.status(HTTP_STATUS.UNAUTHORIZED).json(
        apiResponse({
          success: false,
          message: AUTH_MESSAGES.INVALID_CREDENTIALS,
        }),
      );
      return;
    }

    const result = await authService.setPassword({
      userId: req.user.userId,
      password: req.body.password,
    });

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.PASSWORD_SET_SUCCESS,
        data: { hasOrganization: result.hasOrganization },
      }),
    );
  }),

  setPasswordWithCode: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.setPasswordWithCode(req.body);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.PASSWORD_SET_SUCCESS,
        data: { hasOrganization: result.hasOrganization },
      }),
    );
  }),

  forgotPassword: asyncHandler(async (req: Request, res: Response) => {
    await authService.forgotPassword(req.body);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.FORGOT_PASSWORD_SENT,
      }),
    );
  }),

  

  refreshToken: asyncHandler(async (req: Request, res: Response) => {
    const refreshToken = req.cookies[REFRESH_COOKIE_NAME] as string | undefined;
    if (!refreshToken) {
      res.status(HTTP_STATUS.UNAUTHORIZED).json(
        apiResponse({
          success: false,
          message: AUTH_MESSAGES.INVALID_REFRESH_TOKEN,
        }),
      );
      return;
    }

    const { userId, email, newRefreshToken } = await authService.refresh(refreshToken);
    const accessToken = tokenService.generateAccessToken({ userId, email });
    setRefreshCookie(res, newRefreshToken);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.LOGIN_SUCCESS,
        data: { accessToken },
      }),
    );
  }),

  logout: asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const refreshToken = req.cookies[REFRESH_COOKIE_NAME] as string | undefined;
    if (req.user && refreshToken) {
      await authService.logout(req.user.userId, refreshToken);
    }

    clearRefreshCookie(res);
    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.LOGOUT_SUCCESS,
      }),
    );
  }),

  getProfile: asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      res.status(HTTP_STATUS.UNAUTHORIZED).json(
        apiResponse({
          success: false,
          message: AUTH_MESSAGES.INVALID_CREDENTIALS,
        }),
      );
      return;
    }

    const user = await userService.findByUserId(req.user.userId);
    if (!user) {
      res.status(HTTP_STATUS.UNAUTHORIZED).json(
        apiResponse({
          success: false,
          message: AUTH_MESSAGES.INVALID_CREDENTIALS,
        }),
      );
      return;
    }

    res.status(HTTP_STATUS.OK).json(
      apiResponse({
        message: AUTH_MESSAGES.PROFILE_FETCHED,
        data: {
          user: {
            userId: user.userId,
            email: user.email,
            isEmailVerified: user.isEmailVerified,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
          },
        },
      }),
    );
  }),
};
