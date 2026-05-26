import { env } from "../config/env";
import { HTTP_STATUS } from "../constants/http.constants";
import { ApiError } from "../utils/api-error";
import { logger } from "../utils/logger";

type SendWhatsAppTemplateInput = {
  to: string;
  name: string;
  verificationLink: string;
};

export const sendWhatsAppVerificationTemplate = async ({
  to,
  name,
  verificationLink,
}: SendWhatsAppTemplateInput): Promise<string> => {
  const candidateName = name.trim();
  const link = verificationLink.trim();

  if (!candidateName) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Candidate name is required for the WhatsApp template");
  }

  if (!link) {
    throw new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, "Verification link is missing for the WhatsApp template");
  }

  if (!env.whatsappPhoneNumberId || !env.whatsappAccessToken) {
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "WhatsApp is not configured. Add WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN in the backend .env",
    );
  }

  const response = await fetch(
    `https://graph.facebook.com/v20.0/${env.whatsappPhoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.whatsappAccessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: env.whatsappTemplateName,
          language: { code: env.whatsappTemplateLanguage },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", parameter_name: "name", text: candidateName },
                { type: "text", parameter_name: "link", text: link },
              ],
            },
          ],
        },
      }),
    },
  );

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const metaError = data?.error;
    const metaMessage = metaError?.error_data?.details ?? metaError?.message ?? "Meta WhatsApp API rejected the request";
    const metaCode = metaError?.code ? ` (${metaError.code})` : "";

    logger.error("WhatsApp template send failed", {
      to,
      status: response.status,
      metaError,
    });

    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      `WhatsApp send failed${metaCode}: ${metaMessage}`,
    );
  }

  const messageId = data?.messages?.[0]?.id;
  if (!messageId) {
    logger.error("WhatsApp template send response missing message id", { to, data });
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "WhatsApp send failed: Meta did not return a message id",
    );
  }

  return messageId;
};
