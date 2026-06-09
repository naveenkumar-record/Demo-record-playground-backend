import mongoose, { Connection } from "mongoose";

import { env } from "./env";
import { logger } from "../utils/logger";

// Created eagerly so model files can register schemas against it before the
// TCP connection is opened. Mongoose queues operations until openUri resolves.
export const testConn: Connection = mongoose.createConnection();

export const connectDatabase = async (): Promise<void> => {
  await Promise.all([
    mongoose.connect(env.mongoUri),
    testConn.openUri(env.mongoTestUri),
  ]);
  logger.info("MongoDB connected (live + test)");
};
