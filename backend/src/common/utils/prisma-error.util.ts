/**
 * Prisma reports unique-constraint violations as `P2002` with the offending
 * column(s) in `meta.target`. The generated client's error classes are not
 * imported here so this helper works with any Prisma client instance, including
 * the ones created inside transactions.
 */
export const isUniqueConstraintError = (error: unknown, field?: string): boolean => {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const candidate = error as { code?: unknown; message?: unknown; meta?: { target?: unknown } };
  if (candidate.code !== 'P2002') {
    return false;
  }
  if (!field) {
    return true;
  }

  const target = candidate.meta?.target;
  if (Array.isArray(target)) {
    return target.includes(field);
  }
  if (typeof target === 'string') {
    return target.includes(field);
  }

  // With the driver adapter Prisma 7 sometimes reports only the constraint
  // name ("users_email_key") in the message, leaving `meta.target` empty.
  return (
    typeof candidate.message === 'string' &&
    candidate.message.toLowerCase().includes(field.toLowerCase())
  );
};

/** Prisma's "record required but not found" (`P2025`). */
export const isRecordNotFoundError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  (error as { code?: unknown }).code === 'P2025';
