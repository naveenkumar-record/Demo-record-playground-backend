import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";

import { env } from "../config/env";
import { logger } from "../utils/logger";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";

type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
};

const hasSesConfig = Boolean(
  env.awsRegion && env.awsAccessKeyId && env.awsSecretAccessKey && env.awsSesFrom,
);

const sesClient = hasSesConfig
  ? new SESv2Client({
      region: env.awsRegion,
      credentials: {
        accessKeyId: env.awsAccessKeyId as string,
        secretAccessKey: env.awsSecretAccessKey as string,
        ...(env.awsSessionToken ? { sessionToken: env.awsSessionToken } : {}),
      },
    })
  : null;

export const emailService = {
  async sendEmail({ to, subject, html }: SendEmailInput): Promise<void> {
    const requireRealEmail = env.nodeEnv === "production" || env.enableRealEmailInDev;

    if (!requireRealEmail) {
      logger.info(`Email simulation mode is enabled (dev). Email to ${to}: ${subject}`);
      logger.info(`Email body: ${html}`);
      return;
    }

    if (!sesClient || !env.awsSesFrom) {
      throw new ApiError(
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        "Email service is unavailable. AWS SES is not configured.",
      );
    }

    try {
      await sesClient.send(
        new SendEmailCommand({
          FromEmailAddress: env.awsSesFrom,
          Destination: { ToAddresses: [to] },
          Content: {
            Simple: {
              Subject: { Data: subject },
              Body: {
                Html: { Data: html },
              },
            },
          },
        }),
      );
    } catch (error) {
      logger.error("AWS SES send failed", error);
      const errorName =
        typeof error === "object" && error !== null && "name" in error
          ? String((error as { name?: unknown }).name)
          : "UnknownError";

      if (env.nodeEnv !== "production") {
        throw new ApiError(
          HTTP_STATUS.INTERNAL_SERVER_ERROR,
          `Email service is unavailable (${errorName}). Check AWS credentials, region, SES identity, and AWS_SESSION_TOKEN if using temporary credentials.`,
        );
      }

      throw new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, "Email service is unavailable");
    }
  },
};
