import { randomBytes, createHash } from 'node:crypto';

import { parseDurationToSeconds, generateOpaqueToken, hashToken } from './token.util';

describe('token.util', () => {
  describe('generateOpaqueToken', () => {
    it('produces url-safe, unique tokens of the requested size', () => {
      const first = generateOpaqueToken(32);
      const second = generateOpaqueToken(32);

      expect(first).not.toEqual(second);
      expect(first).toMatch(/^[A-Za-z0-9_-]+$/);
      // 32 random bytes -> 43 base64url characters (no padding).
      expect(first).toHaveLength(43);
    });
  });

  describe('hashToken', () => {
    it('returns a deterministic sha-256 hex digest', () => {
      const token = 'refresh-token-value';
      const expected = createHash('sha256').update(token, 'utf8').digest('hex');

      expect(hashToken(token)).toEqual(expected);
      expect(hashToken(token)).toHaveLength(64);
      expect(hashToken('other')).not.toEqual(hashToken(token));
    });

    it('never returns the input token', () => {
      const token = randomBytes(16).toString('hex');
      expect(hashToken(token)).not.toContain(token);
    });
  });

  describe('parseDurationToSeconds', () => {
    it.each([
      ['15m', 900],
      ['900s', 900],
      ['1h', 3600],
      ['7d', 604_800],
      ['45', 45],
      ['500ms', 1],
    ])('converts %s to %i seconds', (input, expected) => {
      expect(parseDurationToSeconds(input, 1)).toBe(expected);
    });

    it('falls back for unparseable values', () => {
      expect(parseDurationToSeconds('soon', 900)).toBe(900);
      expect(parseDurationToSeconds('', 120)).toBe(120);
    });
  });
});
