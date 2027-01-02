// Web version of fast-serve-app helpers/idempotency.ts (expo-crypto there).
export const generateIdempotencyKey = (): string => crypto.randomUUID();
