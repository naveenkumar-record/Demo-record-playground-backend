import { Router } from "express";

import { authController } from "../controllers/auth.controller";
import { requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { authValidation } from "../validations/auth.validation";

export const authRouter = Router();

authRouter.post("/check-email", validate(authValidation.checkEmail), authController.checkEmail);
authRouter.post("/signup", validate(authValidation.signup), authController.signup);
authRouter.post("/verify-email", validate(authValidation.verifyEmail), authController.verifyEmail);
authRouter.post("/verify-signup-code", validate(authValidation.verifySignupCode), authController.verifySignupCode);
authRouter.post("/complete-signup", validate(authValidation.completeSignup), authController.completeSignup);
authRouter.post(
  "/resend-verification",
  validate(authValidation.resendVerification),
  authController.resendVerification,
);
authRouter.post("/verify-reset-code", authController.verifyResetCode)
authRouter.post("/login", validate(authValidation.login), authController.login);
// Google SSO — frontend sends access_token; backend verifies it with Google
authRouter.post("/google/login", validate(authValidation.googleLogin), authController.googleLogin);
authRouter.post("/set-password", requireAuth, validate(authValidation.setPassword), authController.setPassword);
authRouter.post(
  "/set-password-with-code",
  validate(authValidation.setPasswordWithCode),
  authController.setPasswordWithCode,
);
authRouter.post("/forgot-password", validate(authValidation.forgotPassword), authController.forgotPassword);
authRouter.post("/reset-password", validate(authValidation.resetPassword), authController.resetPassword);
authRouter.post("/refresh-token", authController.refreshToken);
authRouter.post("/logout", requireAuth, authController.logout);
authRouter.get("/profile", requireAuth, authController.getProfile);
