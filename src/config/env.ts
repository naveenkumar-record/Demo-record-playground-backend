import dotenv from "dotenv";

dotenv.config();

const nodeEnv = process.env.NODE_ENV ?? "development";

const asBoolean = (value: string | undefined, defaultValue = false): boolean => {
  if (value === undefined) {
    return defaultValue;
  }

  return value.toLowerCase() === "true";
};

const required = (key: string, fallback?: string): string => {
  const value = process.env[key] ?? fallback;
  if (!value) {
    throw new Error(`Missing environment variable: ${key}`);
  }
  return value;
};

export const env = {
  nodeEnv,
  port: Number(process.env.PORT ?? 8080),
  mongoUri: required("MONGO_URI"),
  mongoTestUri: required("MONGO_TEST_URI"),
  clientUrl: process.env.CLIENT_URL ?? "http://localhost:3000",
  assessmentPortalUrl: process.env.ASSESSMENT_PORTAL_URL ?? "http://localhost:3001",

  jwtAccessSecret: required("JWT_ACCESS_SECRET"),
  jwtRefreshSecret: required("JWT_REFRESH_SECRET"),
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? "15m",
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? "7d",

  awsRegion: process.env.AWS_REGION,
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID,
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  awsSessionToken: process.env.AWS_SESSION_TOKEN,
  awsSesFrom: process.env.AWS_SES_FROM,
  googleClientId:     process.env.GOOGLE_CLIENT_ID,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,
  // Full URL of the backend callback route registered in Google Cloud Console.
  // e.g. https://your-backend.run.app/api/v1/auth/google/callback
  googleRedirectUri:  process.env.GOOGLE_REDIRECT_URI,
  enableRealEmailInDev: asBoolean(process.env.ENABLE_REAL_EMAIL_IN_DEV, false),
  // Forces SameSite=None + Secure cookies for cross-domain deployments.
  // Set to "true" in Cloud Run (or any production host) when NODE_ENV is not "production".
  cookieSecure: asBoolean(process.env.COOKIE_SECURE, false),

  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME,
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY,
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET,

  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
  whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN,
  /** From Meta App Dashboard → Basic Settings → App Secret.
   *  Used to verify X-Hub-Signature-256 on incoming webhooks. */
  whatsappAppSecret: process.env.WHATSAPP_APP_SECRET ?? "",
  /** Template name for the initiator message sent to candidates.
   *  Must be approved in Meta Business Manager. */
  whatsappTemplateName: process.env.WHATSAPP_TEMPLATE_NAME ?? "v2_tamil_verification_initiator_blue_collar_defualt_message",
  whatsappTemplateLanguage: process.env.WHATSAPP_TEMPLATE_LANGUAGE ?? "ta",
  /** Verify token — paste this in Meta > Webhooks > Verify Token field. */
  whatsappWebhookVerifyToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN ?? "record_webhook_verify_2024",
  verificationBaseUrl: process.env.VERIFICATION_BASE_URL ?? "http://localhost:3000",
};
