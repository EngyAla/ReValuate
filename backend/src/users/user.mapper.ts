import type { User } from '../generated/prisma/client';

/** Safe user projection returned by the authentication endpoints. */
export interface AuthUserPayload {
  id: string;
  fullName: string;
  email: string;
  city: string | null;
  country: string | null;
  profileImageUrl: string | null;
  createdAt: string;
}

/** Safe user projection returned by the profile endpoints. */
export interface ProfilePayload extends AuthUserPayload {
  roleLabel: string;
}

/**
 * The single place that decides what a user looks like over the wire.
 * `passwordHash` can never reach a response because it is not part of this type.
 */
export const toAuthUser = (user: User): AuthUserPayload => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  city: user.city,
  country: user.country,
  profileImageUrl: user.profileImageUrl,
  createdAt: user.createdAt.toISOString(),
});

export const toProfileResponse = (user: User): ProfilePayload => ({
  ...toAuthUser(user),
  // Static design label from SCR-23; not a permission (OQ-31: no roles in MVP).
  roleLabel: 'Buyer & seller',
});
