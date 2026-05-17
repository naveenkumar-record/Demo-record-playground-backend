import Redis, { RedisOptions } from "ioredis";
import { logger } from "../utils/logger";

class RedisClient {
  private client: Redis | null = null;
  private isConnected = false;

  public async connect(): Promise<void> {
    try {
      const redisUri =
        process.env.REDIS_URL ||
        process.env.REDIS_URI ||
        "redis://localhost:6379";

      const options: RedisOptions = {
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        retryStrategy: (times: number): number | null => {
          if (times > 5) {
            logger.error("Redis connection failed after 5 attempts");
            return null;
          }

          const delay = Math.min(times * 200, 2000);
          logger.warn(`Redis retry attempt ${times} in ${delay}ms`);
          return delay;
        },
        tls: redisUri.startsWith("rediss://")
          ? { rejectUnauthorized: false }
          : undefined,
        connectTimeout: 10000,
        showFriendlyErrorStack: true,
      };

      this.client = new Redis(redisUri, options);
      this.setupEventHandlers();

      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error("Redis connection timeout"));
        }, 10000);

        this.client!.once("ready", () => {
          clearTimeout(timeout);
          this.isConnected = true;
          logger.info("Redis connected successfully");
          resolve();
        });

        this.client!.once("error", (err) => {
          clearTimeout(timeout);
          reject(err);
        });
      });
    } catch (error: any) {
      this.client?.disconnect();
      logger.error("Failed to connect to Redis", {
        error: error.message,
        stack: error.stack,
      });
      logger.warn("Application will continue without Redis webhook storage");
      this.client = null;
      this.isConnected = false;
    }
  }

  private setupEventHandlers(): void {
    if (!this.client) return;

    this.client.on("error", (err: Error): void => {
      logger.error("Redis error", { error: err.message });
      this.isConnected = false;
    });

    this.client.on("close", (): void => {
      logger.warn("Redis connection closed");
      this.isConnected = false;
    });

    this.client.on("reconnecting", (delay: number): void => {
      logger.warn(`Redis reconnecting in ${delay}ms...`);
    });

    this.client.on("end", (): void => {
      logger.warn("Redis connection ended");
      this.isConnected = false;
    });
  }

  public getClient(): Redis | null {
    return this.client;
  }

  public isRedisConnected(): boolean {
    return (
      this.isConnected &&
      this.client !== null &&
      this.client.status === "ready"
    );
  }

  public async disconnect(): Promise<void> {
    if (!this.client) return;

    try {
      await this.client.quit();
      logger.info("Redis disconnected gracefully");
    } catch (error: any) {
      logger.error("Error disconnecting Redis", { error: error.message });
      this.client.disconnect();
    }
  }

  public async ping(): Promise<boolean> {
    if (!this.client || !this.isConnected) return false;

    try {
      const result = await this.client.ping();
      return result === "PONG";
    } catch (error: any) {
      logger.error("Redis ping failed", { error: error.message });
      return false;
    }
  }
}

export default new RedisClient();
