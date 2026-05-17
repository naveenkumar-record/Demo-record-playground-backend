import mongoose from "mongoose";

import { env } from "./env";
import { logger } from "../utils/logger";

export const connectDatabase = async (): Promise<void> => {
  await mongoose.connect(env.mongoUri);
  logger.info("MongoDB connected");
};
