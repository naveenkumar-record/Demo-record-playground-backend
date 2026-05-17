import { z } from "zod";

const email = z.string().email("Invalid email address");
const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(64, "Password should not exceed 64 characters");
const sixDigitCode = z.string().regex(/^\d{6}$/, "Code must be 6 digits");

export const authValidation = {
  checkEmail: z.object({
    body: z.object({
      email,
    }),
  }),

  signup: z.object({
    body: z.object({
      email,
      password,
    }),
  }),

  verifySignupCode: z.object({
    body: z.object({
      email,
      code: sixDigitCode,
    }),
  }),

  completeSignup: z.object({
    body: z.object({
      signupToken: z.string().min(1, "Signup token is required"),
      password,
    }),
  }),

  verifyEmail: z.object({
    body: z.object({
      email,
      code: sixDigitCode,
    }),
  }),

  resendVerification: z.object({
    body: z.object({
      email,
    }),
  }),

  login: z.object({
    body: z.object({
      email,
      password,
    }),
  }),

  googleLogin: z.object({
    body: z.object({
      accessToken: z.string().min(1, "Google access token is required"),
    }),
  }),

  setPassword: z.object({
    body: z.object({
      password,
    }),
  }),

 setPasswordWithCode: z.object({
  body: z.object({
    resetToken: z.string().min(1, "Reset token is required."),
    password: password,
  }),
}),

  forgotPassword: z.object({
    body: z.object({
      email,
    }),
  }),

  resetPassword: z.object({
  body: z.object({
    resetToken: z.string().min(1, "Reset token is required."),
    newPassword: password,
  }),
}),
};
