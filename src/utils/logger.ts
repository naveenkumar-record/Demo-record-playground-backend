export const logger = {
  info: (message: string, data?: unknown) => {
    if (data !== undefined) {
      // eslint-disable-next-line no-console
      console.log(`[INFO] ${message}`, data);
      return;
    }
    // eslint-disable-next-line no-console
    console.log(`[INFO] ${message}`);
  },
  error: (message: string, error?: unknown) => {
    if (error !== undefined) {
      // eslint-disable-next-line no-console
      console.error(`[ERROR] ${message}`, error);
      return;
    }
    // eslint-disable-next-line no-console
    console.error(`[ERROR] ${message}`);
  },
  warn: (message: string, data?: unknown) => {
    if (data !== undefined) {
      // eslint-disable-next-line no-console
      console.warn(`[WARN] ${message}`, data);
      return;
    }
    // eslint-disable-next-line no-console
    console.warn(`[WARN] ${message}`);
  },
};
