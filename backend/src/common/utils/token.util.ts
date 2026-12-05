import { createHash, randomBytes } from 'node:crypto';

/**
 * Lifetime helper for opaque credentials (refresh tokens, reset tokens).
 *
 * Only the SHA-256 digest is persisted: a database leak exposes hashes, not
 * replayable tokens, and a lookup by digest stays a single indexed query.
 */
export const generateOpaqueToken = (byteLength = 48): string =>
  randomBytes(byteLength).toString('base64url');

export const hashToken = (token: string): string =>
  createHash('sha256').update(token, 'utf8').digest('hex');

/**
 * Converts a human duration ("15m", "7d", "900s", "12" -> seconds) to seconds.
 * Used for JWT `expiresIn` and for the `expiresIn` field in auth responses.
 */
export const parseDurationToSeconds = (value: string, fallbackSeconds: number): number => {
  const match = /^(\d+)\s*(ms|s|m|h|d)?$/i.exec(value.trim());
  if (!match) {
    return fallbackSeconds;
  }
  const amount = Number.parseInt(match[1], 10);
  const unit = (match[2] ?? 's').toLowerCase();

  switch (unit) {
    case 'ms':
      return Math.max(1, Math.floor(amount / 1000));
    case 'm':
      return amount * 60;
    case 'h':
      return amount * 3600;
    case 'd':
      return amount * 86_400;
    default:
      return amount;
  }
};
