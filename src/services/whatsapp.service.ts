import { env } from "../config/env";
import { HTTP_STATUS } from "../constants/http.constants";
import { ApiError } from "../utils/api-error";
import { logger } from "../utils/logger";

// ---------------------------------------------------------------------------
// Language → Template config
// Add new languages here as they get approved in Meta Business Manager.
// ---------------------------------------------------------------------------
const LANGUAGE_CONFIG: Record<string, {
  initiatorTemplate: string;
  initiatorLanguageCode: string;
  replyTemplate: string;
  replyLanguageCode: string;
  // How many body params the reply template expects:
  //   1 = {{1}} orgName only  (tamil, english, kannada)
  //   2 = {{1}} orgName + {{2}} jobTitle  (hindi)
  //   0 = no body params  (telugu)
  replyBodyParamCount: 0 | 1 | 2;
}> = {
  tamil: {
    initiatorTemplate: "v3_tamil_verification_initiator_blue_collar_defualt_message",
    initiatorLanguageCode: "ta",
    replyTemplate: "v2_tamil_reply_verification_initiator_blue_collar_defualt_message",
    replyLanguageCode: "ta",
    replyBodyParamCount: 1,
  },
  english: {
    initiatorTemplate: "v3_english_verification_initiator_blue_collar_defualt_message",
    initiatorLanguageCode: "en",
    replyTemplate: "v2_english_reply_verification_initiator_blue_collar_defualt_message",
    replyLanguageCode: "en",
    replyBodyParamCount: 1,
  },
  kannada: {
    initiatorTemplate: "v2_kanada_verification_initiator_blue_collar_defualt_message",
    initiatorLanguageCode: "kn",
    replyTemplate: "v2_kannada_reply_verification_initiator_blue_collar_defualt_message",
    replyLanguageCode: "kn",
    replyBodyParamCount: 2,  // {{1}} = orgName, {{2}} = jobTitle
  },
  hindi: {
    initiatorTemplate: "v3_hindi_verification_initiator_blue_collar_defualt_message",
    initiatorLanguageCode: "hi",
    replyTemplate: "v2_hindi_reply_verification_initiator_blue_collar_defualt_message",
    replyLanguageCode: "hi",
    replyBodyParamCount: 2,  // {{1}} = orgName, {{2}} = jobTitle
  },
  telugu: {
    initiatorTemplate: "v3_telugu_verification_initiator_blue_collar_defualt_message",
    initiatorLanguageCode: "te",
    replyTemplate: "v3_telugu_new_reply_verification_initiator_blue_collar_defualt_message",
    replyLanguageCode: "te",
    replyBodyParamCount: 2,  // {{1}} = orgName, {{2}} = jobTitle
  },
};

const DEFAULT_LANGUAGE = "english";

function getLanguageConfig(language: string) {
  const config = LANGUAGE_CONFIG[language];
  if (!config) {
    logger.warn(`WhatsApp: unknown language "${language}", falling back to ${DEFAULT_LANGUAGE}`);
    return LANGUAGE_CONFIG[DEFAULT_LANGUAGE];
  }
  return config;
}

// ---------------------------------------------------------------------------
// Helper — shared fetch wrapper for Meta Graph API
// ---------------------------------------------------------------------------
async function callMetaApi(body: object, logTag: string, to: string): Promise<unknown> {
  if (!env.whatsappPhoneNumberId || !env.whatsappAccessToken) {
    logger.error(`${logTag}: missing WhatsApp configuration`, {
      hasPhoneNumberId: !!env.whatsappPhoneNumberId,
      hasAccessToken: !!env.whatsappAccessToken,
    });
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "WhatsApp is not configured. Add WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN in the backend .env",
    );
  }

  let response: Response;
  try {
    response = await fetch(
      `https://graph.facebook.com/v20.0/${env.whatsappPhoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.whatsappAccessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      },
    );
  } catch (networkError) {
    logger.error(`${logTag}: network error calling Meta API`, {
      to,
      error: networkError instanceof Error ? networkError.message : String(networkError),
    });
    throw new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, "WhatsApp network error: could not reach Meta API");
  }

  logger.info(`${logTag}: Meta API responded`, { to, httpStatus: response.status });

  const data = await response.json().catch((parseErr) => {
    logger.error(`${logTag}: failed to parse Meta API response`, {
      to,
      httpStatus: response.status,
      parseError: parseErr instanceof Error ? parseErr.message : String(parseErr),
    });
    return null;
  });

  if (!response.ok) {
    const metaError = (data as any)?.error;
    const metaMessage =
      metaError?.error_data?.details ?? metaError?.message ?? "Meta WhatsApp API rejected the request";
    const metaCode = metaError?.code ? ` (${metaError.code})` : "";

    logger.error(`${logTag}: Meta API returned error`, {
      to,
      httpStatus: response.status,
      metaErrorCode: metaError?.code,
      metaErrorType: metaError?.type,
      metaErrorMessage: metaError?.message,
      metaErrorDetails: metaError?.error_data?.details,
      metaFbTraceId: metaError?.fbtrace_id,
    });

    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      `WhatsApp send failed${metaCode}: ${metaMessage}`,
    );
  }

  return data;
}

// ---------------------------------------------------------------------------
// 1. Verification Initiator Template
//
// Sends the "Are you interested?" message to the candidate.
// Template variables:
//   {{1}} = candidate name
//   {{2}} = org name
//   {{3}} = job title
//   {{4}} = location
//   {{5}} = experience range
// Button (index 0) — QUICK_REPLY: "ஆர்வமாக உள்ளேன்!" / "Yes, I'm Interested!"
//   Payload: "YES:<candidateId>"  ← webhook uses this to identify the exact candidate
// ---------------------------------------------------------------------------
export const sendWhatsAppVerificationInitiator = async ({
  to,
  candidateName,
  orgName,
  jobTitle,
  location,
  experienceRange,
  candidateId,
  language,
}: {
  to: string;
  candidateName: string;
  orgName: string;
  jobTitle: string;
  location: string;
  experienceRange: string;
  candidateId: string;
  language: string;
}): Promise<string> => {
  const config = getLanguageConfig(language);

  const requestBody = {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: config.initiatorTemplate,
      language: { code: config.initiatorLanguageCode },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", parameter_name: "name",             text: candidateName.trim()  || "Candidate"     },
            { type: "text", parameter_name: "company",          text: orgName.trim()         || "Company"       },
            { type: "text", parameter_name: "job_title",        text: jobTitle.trim()        || "the role"      },
            { type: "text", parameter_name: "location",         text: location.trim()        || "Not specified" },
            { type: "text", parameter_name: "experience_range", text: experienceRange.trim() || "Not specified" },
          ],
        },
        // Single quick-reply button — payload carries candidateId so the webhook
        // identifies the exact candidate even if the same phone is in multiple workflows.
        {
          type: "button",
          sub_type: "quick_reply",
          index: "0",
          parameters: [{ type: "payload", payload: `YES:${candidateId}` }],
        },
      ],
    },
  };

  logger.info("WhatsApp: sending initiator template", {
    to,
    candidateId,
    language,
    templateName: config.initiatorTemplate,
    templateLanguage: config.initiatorLanguageCode,
    params: {
      name:             candidateName.trim()  || "Candidate",
      company:          orgName.trim()         || "Company",
      job_title:        jobTitle.trim()        || "the role",
      location:         location.trim()        || "Not specified",
      experience_range: experienceRange.trim() || "Not specified",
    },
    buttonPayload: `YES:${candidateId}`,
  });

  const data = await callMetaApi(requestBody, "WhatsApp initiator", to);
  const messageId = (data as any)?.messages?.[0]?.id;

  if (!messageId) {
    logger.error("WhatsApp: initiator template — Meta returned 200 but no message id", { to, candidateId, data });
    throw new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, "WhatsApp send failed: Meta did not return a message id");
  }

  logger.info("WhatsApp: initiator template sent successfully", { to, candidateId, language, wamid: messageId });
  return messageId;
};

// ---------------------------------------------------------------------------
// 2. Reply Template (sent after candidate taps YES)
//
// Sends the verification link as a "Visit Website" button.
// Template variables:
//   body {{1}} = org name
//   button URL {{1}} = verification link (dynamic URL suffix)
// ---------------------------------------------------------------------------
export const sendWhatsAppReplyTemplate = async ({
  to,
  orgName,
  jobTitle,
  verificationLink,
  language,
}: {
  to: string;
  orgName: string;
  jobTitle: string;
  verificationLink: string;
  language: string;
}): Promise<string> => {
  const config = getLanguageConfig(language);

  // Meta URL button dynamic parameter = the portion of the URL after the base URL
  // registered in the template. We pass the query string INCLUDING the leading "?"
  // so Meta builds: https://verification.userecord.io/verification + ?workflowId=xxx&candidateId=yyy
  let urlParam: string;
  try {
    const urlObj = new URL(verificationLink);
    // e.g. "?workflowId=wf_xxx&candidateId=yyy"
    urlParam = urlObj.search || "";
  } catch {
    // Fallback if URL parsing fails — pass full link
    urlParam = verificationLink;
  }

  // Build body parameters based on how many variables the template expects per language.
  // replyBodyParamCount tells us exactly what Meta approved:
  //   0 → no body component (Telugu)
  //   1 → {{1}} orgName only (Tamil, English, Kannada)
  //   2 → {{1}} orgName + {{2}} jobTitle (Hindi)
  const bodyParams: { type: string; text: string }[] = [];
  if (config.replyBodyParamCount >= 1) bodyParams.push({ type: "text", text: orgName.trim() || "Company" });
  if (config.replyBodyParamCount >= 2) bodyParams.push({ type: "text", text: jobTitle.trim() || "the role" });

  const components: object[] = [];
  if (config.replyBodyParamCount > 0) {
    components.push({ type: "body", parameters: bodyParams });
  }
  // "Visit Website" button — dynamic URL suffix
  components.push({
    type: "button",
    sub_type: "url",
    index: "0",
    parameters: [{ type: "text", text: urlParam }],
  });

  const requestBody = {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: config.replyTemplate,
      language: { code: config.replyLanguageCode },
      components,
    },
  };

  logger.info("WhatsApp: sending reply template", {
    to,
    language,
    templateName: config.replyTemplate,
    templateLanguage: config.replyLanguageCode,
    orgName,
    jobTitle,
    replyBodyParamCount: config.replyBodyParamCount,
    urlParam,
  });

  const data = await callMetaApi(requestBody, "WhatsApp reply", to);
  const messageId = (data as any)?.messages?.[0]?.id;

  if (!messageId) {
    logger.error("WhatsApp: reply template — Meta returned 200 but no message id", { to, data });
    throw new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, "WhatsApp reply send failed: no message id returned");
  }

  logger.info("WhatsApp: reply template sent successfully", { to, language, wamid: messageId });
  return messageId;
};

// ---------------------------------------------------------------------------
// 3. Plain text message — kept as fallback (not used in main flow anymore)
// ---------------------------------------------------------------------------
export const sendWhatsAppTextMessage = async ({
  to,
  text,
}: {
  to: string;
  text: string;
}): Promise<string> => {
  if (!env.whatsappPhoneNumberId || !env.whatsappAccessToken) {
    throw new Error("WhatsApp not configured");
  }

  logger.info("WhatsApp: sending text message", { to, textLength: text.length });

  let response: Response;
  try {
    response = await fetch(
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
          type: "text",
          text: { body: text, preview_url: false },
        }),
      },
    );
  } catch (networkError) {
    logger.error("WhatsApp: network error sending text message", {
      to,
      error: networkError instanceof Error ? networkError.message : String(networkError),
    });
    throw new Error("WhatsApp network error: could not reach Meta API");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const metaError = (data as any)?.error;
    logger.error("WhatsApp: text message send FAILED", {
      to,
      httpStatus: response.status,
      metaErrorCode: metaError?.code,
      metaErrorMessage: metaError?.message,
    });
    throw new Error(metaError?.message ?? "WhatsApp text send failed");
  }

  const wamid = (data as any)?.messages?.[0]?.id ?? "";
  logger.info("WhatsApp: text message sent successfully", { to, wamid });
  return wamid;
};
