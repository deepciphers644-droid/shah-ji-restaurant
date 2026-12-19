function formatTimestamp(): string {
  return new Date().toISOString();
}

export const logger = {
  info(message: string): void {
    console.info(`[${formatTimestamp()}] [INFO] ${message}`);
  },
  warn(message: string, detail?: unknown): void {
    if (detail !== undefined) {
      console.warn(`[${formatTimestamp()}] [WARN] ${message}`, detail);
      return;
    }
    console.warn(`[${formatTimestamp()}] [WARN] ${message}`);
  },
  error(message: string, detail?: unknown): void {
    if (detail !== undefined) {
      console.error(`[${formatTimestamp()}] [ERROR] ${message}`, detail);
      return;
    }
    console.error(`[${formatTimestamp()}] [ERROR] ${message}`);
  },
};
