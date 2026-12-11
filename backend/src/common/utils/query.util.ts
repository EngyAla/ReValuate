/**
 * Query-string helpers shared by the list endpoints.
 *
 * A repeatable facet may arrive in either shape a client produces:
 * `?category=Ladies&category=Men` or `?category=Ladies,Men`.
 */
export const toCsvList = ({ value }: { value: unknown }): unknown => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }

  const raw = Array.isArray(value) ? value : [value];
  const list = raw
    .flatMap((entry) => String(entry).split(','))
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  return list.length > 0 ? list : undefined;
};

export const toCsvNumberList = ({ value }: { value: unknown }): unknown => {
  const list = toCsvList({ value });
  return Array.isArray(list) ? list.map((entry) => Number(entry)) : list;
};

/** `?page=` arrives as a string; `enableImplicitConversion` is deliberately off. */
export const toOptionalNumber = ({ value }: { value: unknown }): unknown =>
  value === undefined || value === null || value === '' ? undefined : Number(value);

export const toTrimmedString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * PostgreSQL `LIKE` treats `%` and `_` as wildcards even inside a bound
 * parameter. A member searching for "50%" means those three characters, so the
 * term has to be escaped before it reaches a `contains` filter.
 */
export const escapeLikePattern = (value: string): string =>
  value.replace(/[\\%_]/g, (character) => `\\${character}`);
