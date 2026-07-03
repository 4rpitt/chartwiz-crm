/** Keeps only digits, capped at 10 (Indian mobile number). */
export const sanitizePhone = (v: string): string => v.replace(/\D/g, "").slice(0, 10);

/** True when the value is exactly 10 digits. */
export const isValidPhone = (v: string): boolean => /^\d{10}$/.test(v);
