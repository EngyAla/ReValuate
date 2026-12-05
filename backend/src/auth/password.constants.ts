/** Shared password policy used by register and reset-password. */
export const PASSWORD_MIN_LENGTH = 8;

/**
 * 72 is the longest value bcrypt actually uses; longer input would be silently
 * truncated, which would make two different passwords interchangeable.
 */
export const PASSWORD_MAX_LENGTH = 72;

/** At least one letter and one digit; everything else is allowed. */
export const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)[\s\S]+$/;

export const PASSWORD_MESSAGE =
  'password must be 8-72 characters long and contain at least one letter and one digit';
