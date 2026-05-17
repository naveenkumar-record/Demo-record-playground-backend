import { submitRecordStudioRecord } from "./external.service";
import { StoredWebhookEvent, WebhookStore } from "./webhook-store.service";
import { RecordStudioSkillEntry } from "../models/record-studio-record.model";
import { logger } from "../utils/logger";

let isPolling = false;

const isRecordSubmittedEvent = (
  event: StoredWebhookEvent
): event is StoredWebhookEvent & {
  orgId: string;
  keyId: string;
  mode: "test" | "live";
  courseName: string;
  skills: RecordStudioSkillEntry[];
  username: string;
  userEmail: string;
} => {
  return (
    event.event === "record_studio.record.submitted" &&
    typeof event.orgId === "string" &&
    typeof event.keyId === "string" &&
    (event.mode === "test" || event.mode === "live") &&
    typeof event.courseName === "string" &&
    Array.isArray(event.skills) &&
    event.skills.every(
      (skill) =>
        typeof skill === "object" &&
        skill !== null &&
            typeof (skill as RecordStudioSkillEntry).skillId === "string" &&
            typeof (skill as RecordStudioSkillEntry).name === "string"
    ) &&
    typeof event.username === "string" &&
    typeof event.userEmail === "string"
  );
};

export const pollEvents = async (): Promise<void> => {
  if (isPolling) return;
  isPolling = true;

  try {
    logger.info("Webhook polling started");

    const keyIds = await WebhookStore.getKeyIds();
    logger.info("Webhook polling scanned Redis indexes", {
      keyCount: keyIds.length,
    });

    for (const keyId of keyIds) {
      const events = await WebhookStore.getEvents(keyId, { limit: 100 });
      logger.info("Webhook polling fetched events", {
        keyId,
        count: events.length,
      });

      for (const event of events) {
        if (!isRecordSubmittedEvent(event)) {
          logger.warn("Skipping unsupported webhook event", {
            eventId: event.eventId,
            event: event.event,
          });
          continue;
        }

        await submitRecordStudioRecord({
          webhookEventId: event.eventId,
          orgId: event.orgId,
          keyId: event.keyId,
          mode: event.mode,
          courseName: event.courseName,
          skills: event.skills,
          username: event.username,
          userEmail: event.userEmail,
        });

        await WebhookStore.acknowledgeEvents(keyId, [event.eventId]);

        logger.info("Webhook event stored in record_studio_records", {
          keyId,
          eventId: event.eventId,
        });
      }
    }
  } catch (error) {
    logger.error("Webhook polling failed", error);
  } finally {
    isPolling = false;
  }
};
