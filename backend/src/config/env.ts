import 'dotenv/config';

/**
 * Low level environment readers.
 *
 * `dotenv` is loaded here (and not only inside `ConfigModule`) because a few
 * decorator values - rate limit overrides in particular - are evaluated while
 * modules are being defined, which happens before Nest bootstraps ConfigModule.
 * Loading the file twice is harmless: dotenv never overrides existing keys.
 */

export const envString = (name: string, fallback = ''): string => {
  const value = process.env[name];
  return value === undefined || value === '' ? fallback : value;
};

export const envInt = (name: string, fallback: number): number => {
  const parsed = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const envBool = (name: string, fallback: boolean): boolean => {
  const value = process.env[name];
  if (value === undefined || value === '') {
    return fallback;
  }
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

export const envList = (name: string): string[] =>
  envString(name)
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
