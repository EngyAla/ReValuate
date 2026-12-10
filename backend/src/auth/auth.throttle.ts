// import { envInt } from '../config/env';

// /**
//  * Per-route rate limits for the authentication endpoints (brute-force
//  * protection). Values are read from the environment at module load, which is
//  * why `src/config/env.ts` loads dotenv eagerly.
//  */
// export const AUTH_THROTTLE = {
//   register: {
//     limit: envInt('REGISTER_THROTTLE_LIMIT', 5),
//     ttl: envInt('REGISTER_THROTTLE_TTL_MS', 3_600_000),
//   },
//   login: {
//     limit: envInt('LOGIN_THROTTLE_LIMIT', 10),
//     ttl: envInt('LOGIN_THROTTLE_TTL_MS', 900_000),
//   },
//   forgotPassword: {
//     limit: envInt('FORGOT_PASSWORD_THROTTLE_LIMIT', 3),
//     ttl: envInt('FORGOT_PASSWORD_THROTTLE_TTL_MS', 3_600_000),
//   },
//   refresh: {
//     limit: 60,
//     ttl: 60_000,
//   },
// } as const;
