/* Minimal leveled logger (no external dependency). */
const ts = () => new Date().toISOString();

export const logger = {
  info: (...a: unknown[]) => console.log(`[${ts()}] INFO `, ...a),
  warn: (...a: unknown[]) => console.warn(`[${ts()}] WARN `, ...a),
  error: (...a: unknown[]) => console.error(`[${ts()}] ERROR`, ...a),
  debug: (...a: unknown[]) =>
    process.env.NODE_ENV !== "production" && console.debug(`[${ts()}] DEBUG`, ...a),
};
