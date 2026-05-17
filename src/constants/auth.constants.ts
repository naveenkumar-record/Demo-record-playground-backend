export const AUTH_MESSAGES = {
  SIGNUP_SUCCESS: "Signup successful. Verification code sent to email.",
  EMAIL_STATUS_FETCHED: "Email status fetched.",
  EMAIL_VERIFIED: "Email verified successfully.",
  LOGIN_SUCCESS: "Login successful.",
  GOOGLE_LOGIN_SUCCESS: "Google login successful.",
  PASSWORD_SET_SUCCESS: "Password set successfully.",
  LOGOUT_SUCCESS: "Logout successful.",
  PROFILE_FETCHED: "Profile fetched.",
  VERIFICATION_CODE_RESENT: "Verification code resent.",
  FORGOT_PASSWORD_SENT: "Reset code has been sent.",
  PASSWORD_RESET_SUCCESS: "Password reset successful.",
  INVALID_CREDENTIALS: "Invalid email or password.",
  PASSWORD_LOGIN_NOT_AVAILABLE:
    "Password login is not available for this account. Sign in with Google and set a password.",
  EMAIL_ALREADY_EXISTS: "An account with this email already exists.",
  EMAIL_NOT_VERIFIED: "Email is not verified.",
  GOOGLE_NOT_CONFIGURED: "Google sign-in is not configured.",
  INVALID_GOOGLE_TOKEN: "Invalid Google token.",
  GOOGLE_EMAIL_NOT_VERIFIED: "Google email is not verified.",
  INVALID_OR_EXPIRED_CODE: "Code is invalid or expired.",
  INVALID_REFRESH_TOKEN: "Invalid refresh token.",
  RESET_CODE_VERIFIED: "Reset code verified successfully.",
  SIGNUP_CODE_VERIFIED: "Signup code verified successfully.",
  SIGNUP_COMPLETE: "Account created successfully.",
} as const;

export const OTP_EXPIRY_MINUTES = 10;
export const REFRESH_COOKIE_NAME = "refreshToken";
