import { randomUUID } from "crypto";
import redisClient from "../config/redis";
import { logger } from "../utils/logger";

const EVENT_TTL_SECONDS = 30 * 24 * 60 * 60;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export type WebhookEventPayload = {
  event: string;
  recordId?: string;
  recordVerificationId?: string;
  [key: string]: unknown;
};

export type StoredWebhookEvent = WebhookEventPayload & {
  eventId: string;
  storedAt: string;
};

export class WebhookStore {
  private static getRedis() {
    const client = redisClient.getClient();
    if (!client || !redisClient.isRedisConnected()) {
      throw new Error("Redis is not connected");
    }
    return client;
  }

  static async storeEvent(
    keyId: string,
    payload: WebhookEventPayload
  ): Promise<string> {
    const redis = this.getRedis();
    const eventId = randomUUID();
    const timestamp = Date.now();

    const event = {
      eventId,
      ...payload,
      storedAt: new Date(timestamp).toISOString(),
    };

    const eventKey = `webhook:events:${keyId}:${eventId}`;
    const indexKey = `webhook:index:${keyId}`;

    await redis
      .pipeline()
      .set(eventKey, JSON.stringify(event), "EX", EVENT_TTL_SECONDS)
      .zadd(indexKey, timestamp, eventId)
      .expire(indexKey, EVENT_TTL_SECONDS)
      .exec();

    logger.info("Webhook event stored", {
      eventId,
      keyId,
      event: payload.event,
      recordVerificationId: payload.recordVerificationId,
    });

    return eventId;
  }

  static async getEvents(
    keyId: string,
    options: { limit?: number; since?: number } = {}
  ): Promise<StoredWebhookEvent[]> {
    const redis = this.getRedis();
    const indexKey = `webhook:index:${keyId}`;
    const limit = Math.min(
      Math.max(options.limit ?? DEFAULT_LIMIT, 1),
      MAX_LIMIT
    );
    const since = options.since ?? 0;

    const eventIds = await redis.zrangebyscore(
      indexKey,
      since || "-inf",
      "+inf",
      "LIMIT",
      0,
      limit
    );

    if (!eventIds.length) return [];

    const keys = eventIds.map((id) => `webhook:events:${keyId}:${id}`);
    const results = await redis.mget(...keys);

    const events: StoredWebhookEvent[] = [];
    for (const raw of results) {
      if (!raw) continue;

      try {
        events.push(JSON.parse(raw) as StoredWebhookEvent);
      } catch {
        logger.warn("Skipping corrupted webhook event payload");
      }
    }

    return events;
  }

  static async acknowledgeEvents(
    keyId: string,
    eventIds: string[]
  ): Promise<number> {
    if (!eventIds.length) return 0;

    const redis = this.getRedis();
    const pipeline = redis.pipeline();

    for (const eventId of eventIds) {
      pipeline.zrem(`webhook:index:${keyId}`, eventId);
      pipeline.del(`webhook:events:${keyId}:${eventId}`);
    }

    await pipeline.exec();

    logger.info("Webhook events acknowledged", {
      keyId,
      count: eventIds.length,
    });

    return eventIds.length;
  }

  static async getPendingCount(keyId: string): Promise<number> {
    const redis = this.getRedis();
    return redis.zcard(`webhook:index:${keyId}`);
  }

  static async getKeyIds(): Promise<string[]> {
    const redis = this.getRedis();
    const keyIds = new Set<string>();
    let cursor = "0";

    do {
      const [nextCursor, keys] = await redis.scan(
        cursor,
        "MATCH",
        "webhook:index:*",
        "COUNT",
        100
      );
      cursor = nextCursor;

      for (const key of keys) {
        const keyId = key.replace("webhook:index:", "");
        if (keyId) keyIds.add(keyId);
      }
    } while (cursor !== "0");

    return [...keyIds];
  }
}
