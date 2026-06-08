import app from "./src/app";
import { connectDatabase } from "./src/config/database";
import { logger } from "./src/utils/logger";

const PORT = 8080;

const startServer = async (): Promise<void> => {
  await connectDatabase();

  app.listen(PORT, () => {
    logger.info(`Server running on http://localhost:${PORT}`);
  });
};



startServer().catch((error: unknown) => {
  logger.error("Failed to start server", error);
  process.exit(1);
});
