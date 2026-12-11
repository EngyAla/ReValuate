# ReValuate — Implementation Roadmap

Seven phases, strictly ordered by dependency. Each phase ends with a **gate** that must pass before the next phase
starts, because `AGENTS.md` §5 requires "work on one feature at a time" and approval before implementation.

Effort is expressed as **S / M / L**, not calendar dates — the team sizes its own sprints.

| Phase | Focus | Features | Effort | Gate |
| --- | --- | --- | --- | --- |
| 0 | Foundation & conventions | F-00 | S | Swagger + health + error envelope on a real Neon branch |
| 1 | Identity | F-01 … F-06, F-24 (guard) | M | Auth test matrix green; no secret leaks |
| 2 | Product domain | F-07 … F-12, F-24, F-28 | L | Full create/edit/delete/list with images and ownership |
| 3 | Discovery | F-13 … F-17 | M | Catalog parity with SCR-06/07/08 |
| 4 | Dashboard | F-23 | S | KPI invariant holds on seeded data |
| 5 | ML boundary & evaluations | F-27, F-18 … F-22 | L | Mock-backed end-to-end prediction → save → history |
| 6 | Hardening & handover | F-04, F-29, docs, Postman | M | Postman collection complete; every OQ either closed or logged |

Phases 0–2 are the critical path. Phase 5 is where schedule risk concentrates, because it depends on an external
contract (OQ-18).

**Delivered so far:** phases 0–5 are implemented and verified: foundation, identity (F-01 … F-06), the product domain
(F-07 … F-12), discovery (F-13 … F-17), the dashboard summary (F-23) and the predictions/evaluations layer against the
deployed inference Space. The phase-6 hardening items remain open.
Verification at the time of writing: `tsc --noEmit` clean, 16 unit suites / 131 tests, 7 e2e suites / 121 tests of which
118 pass (the 3 failures are pre-existing `country` assertions in the identity specs, logged in
`api-specification.md` §16.6), and the real-inference group passes against the deployed Space.

---

## Phase 0 — Foundation & conventions

**Goal:** a running skeleton where any future change is a one-line addition, not a refactor.

**Deliverables**

1. NestJS project with strict TypeScript, ESLint and formatter matching team norms.
2. `.env` / `.env.example` split; `.env` git-ignored from the first commit.
3. Prisma 7 set-up: `prisma.config.ts`, the `prisma-client` generator with an explicit output, the PostgreSQL
   **driver adapter** (`@prisma/adapter-pg`) and a `PrismaService` that connects during module init.
4. Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) and a global exception filter that emits
   the error envelope from `api-specification.md` §1.2.
5. Response envelope interceptor.
6. Request-id middleware + `X-Request-Id` header.
7. Swagger at `/docs` with a bearer-auth definition (enabled by `SWAGGER_ENABLED`).
8. `GET /health` with a database ping.
9. `prisma/migrations/20261201213448_init_identity` — the identity tables only (option B below); the product
   tables land in phase 2 with their own migration.

**Files (expected shape)**

```
src/main.ts
src/app.module.ts
src/app.setup.ts
src/config/{configuration.ts,config.module.ts,env.ts,env.validation.ts}
src/common/{interceptors,guards,filters,decorators,middleware,exceptions,constants,types,utils,validators}/
src/prisma/{prisma.module.ts,prisma.service.ts}
src/health/{health.module.ts,health.controller.ts}
prisma/schema.prisma
prisma/migrations/20261201213448_init_identity/migration.sql
prisma.config.ts
.env.example
```

**Tests**

- `GET /health` → 200 and `database: "up"` against a dev branch.
- Unknown route → 404 with the standard envelope and a `requestId`.
- A deliberately invalid DTO → 400 with `details[]`.
- `prisma migrate deploy` from an empty database creates the schema.
- `.env` is not tracked (`git status` clean after adding it).

**Caveat / decision point**

Option **(B)** was taken: the first migration contains `users`, `refresh_tokens` and `password_reset_tokens` only.
`listing_price` (OQ-17), the colour modelling (OQ-08) and `status` (OQ-22) are product concerns and are decided when
phase 2 starts, so the identity slice ships without waiting for them. Do not use `db push` to unblock either way.

**Gate:** the above tests pass on a Neon dev branch, and Swagger renders every route.

---

## Phase 1 — Identity (auth, profile, ownership guard)

**Goal:** every later endpoint can assume a trustworthy `currentUser`.

**Order inside the phase**

1. `F-01` register (+ hashing, email normalisation).
2. `F-02` login + refresh token table usage + `rememberMe` TTL split.
3. `F-03` logout with revocation.
4. `F-24` the ownership guard/decorator — written here even though it is only *used* in phase 2.
5. `F-05` read profile, `F-06` update profile.
6. `F-04` forgot/reset password — shipped with the SMTP contract; a missing `SMTP_HOST` is a configuration error,
   not a code change.

**Files:** `src/auth/*`, `src/users/*`, `src/mail/*` (SMTP transport), `src/cloudinary/*` (avatar storage),
`src/common/decorators/current-user.decorator.ts`, `src/common/guards/jwt-auth.guard.ts`, plus the
`refresh_tokens` / `password_reset_tokens` tables in the identity migration.

**Tests (per endpoint: success + failure + edge)**

| Case | Expected |
| --- | --- |
| Register valid | 201, `user` returned, no tokens, `passwordHash` absent from body |
| Register weak password (`abcdefgh`) | 400 with the password rule |
| Register duplicate email (different case) | 409 |
| Register password mismatch | 400 |
| Login valid / invalid password / unknown email | 200 / 401 / 401 with identical bodies |
| Login `rememberMe` true vs false | different `refreshToken` expiry |
| Refresh repeated (same token, any delay) | 200 every time, same `refreshToken`, no extra row |
| Logout then refresh | 200 with `Logged out successfully.`, idempotent on repeat; refresh → 401 |
| `GET /users/me` without token | 401 |
| `PATCH /users/me` empty body | 400 |
| `PATCH /users/me` email owned by another user | 409 |
| Password hash never logged | assert the log output in the test |
| Avatar upload with wrong magic bytes | 415 even when the file claims `image/png` |
| Avatar upload with Cloudinary unset | 503 `IMAGE_STORAGE_NOT_CONFIGURED`, nothing persisted |
| Avatar delete | 200 with `Avatar deleted successfully.`, also when no image was set |

**Gate:** the whole matrix green; a grep over logs and responses finds no token or hash.

---

## Phase 2 — Product domain

**Goal:** sellers can create, read, update, delete and list their own products with images.

**Order inside the phase**

1. `F-07` vocabulary + `GET /catalog/options` (everything else validates against it).
2. `F-28` condition/pilling label mapping as a single constant.
3. `F-08` create product (JSON first, then the multipart variant with images).
4. `F-09` image upload, delete, reorder; enforce MIME, size and minimum-count rules.
5. `F-10` update, `F-11` delete, `F-12` my products.
6. Re-run the ownership matrix from `F-24` against every product route.

**Tests**

- Create with all 16 attributes → 201, `conditionLabel` correct.
- Create missing `cut` → 422 naming `cut` only.
- Create `condition: 6` → 400/422; `condition: "4"` coerced; `condition: 4.5` rejected.
- Create with `ownerId` in the body → 400 (never trusted).
- Create with 0 images → 422 `PRODUCT_IMAGE_REQUIRED`.
- Create with a `.gif` → 415; with an 11 MB file → 413.
- Update by another user → 403; unknown id → 404.
- Delete → 204, then `GET` → 404, and images/predictions/evaluations cascaded.
- My products never include another user's rows, even with crafted query params.
- `GET /catalog/options` returns every vocabulary in UI order.

**Gate:** the create → edit → delete lifecycle works end-to-end via Postman on a real Neon branch, and the seeded
screenshot product ("Vintage denim jacket": Men / Other / Jacket / M / All / 100% Cotton / Blue / Regular / Plain /
Denim / No / 4 / No Stains / No Smell / 5 / No Holes) round-trips identically through `POST` → `GET`.

---

## Phase 3 — Discovery (catalog + detail)

**Goal:** the browsing experience matches SCR-06, SCR-07, SCR-08.

**Order**

1. `F-14` keyword search (`q`) + chip filter (category/type).
2. `F-15` facet filters with OR-within / AND-across semantics.
3. `F-16` sorting + pagination `meta`.
4. `F-17` empty-result contract and `appliedFilters` echo.
5. `F-13` product detail with `attributes` + `attributeLabels` + `isOwner`.

**Tests**

- `GET /products` default page returns 6 items and correct `totalPages`.
- `q=velvet cape` → 200, `total: 0`, `appliedFilters.q` echoed.
- `category=LADIES&MEN` → OR; adding `type=JEANS` → AND.
- `condition=9` → 400; `brand=Nike` → 400 (unknown value).
- `pageSize=100` → clamped to 24; `page=99` → 200 with empty `data`.
- `sort=price_asc` monotonic; `sort=recommended` documented behaviour asserted.
- Detail of another user's product → 200 with `isOwner: false`.
- Detail of unknown id → 404.
- Trigram index is actually used (assert with `EXPLAIN` once, during review).

**Gate:** the frontend can build SCR-06/07/08 without a single client-side filter.

---

## Phase 4 — Dashboard

**Goal:** SCR-05 renders from one call.

**Status:** delivered as `GET /dashboard/summary` (§8.1 of the API specification): one `$transaction` of six reads,
`groupBy` for both breakdowns, and `id` as the tiebreaker on the two recent lists. No schema change was needed — the
existing `products` and `evaluations` tables already carry every column the aggregates read.

**Order**

1. `F-23` aggregates with `groupBy` (products, evaluated, usage breakdown, price breakdown).
2. Recent lists (3 each).
3. Assert the invariant in a dedicated test.

**Tests**

- Empty account → zeros and empty arrays, 200.
- Seeded screenshot dataset (12 products, 9 evaluated, 5/2/2, 3/4/2) → exact numbers.
- After deleting an evaluated product → all four figures drop consistently.
- After saving a second evaluation for the same product → counts unchanged (upsert, not append).
- No N+1: assert a single query count for the endpoint.

**Gate:** the numbers on the dashboard are explainable by the database alone — no hardcoding anywhere.

---

## Phase 5 — ML boundary & evaluations

**Goal:** the prediction flow works end-to-end with the mock provider, and the Http adapter becomes a drop-in once
the contract is published.

**Order**

1. `F-27` provider interface + `MockMlProvider` + configuration switch. **No HTTP adapter yet.**
2. `F-18` price prediction, `F-19` usage prediction, `F-20` combined, each writing `Prediction` audit rows.
3. `F-21` save evaluation (upsert) with the attribute snapshot.
4. `F-22` history list with three filters + detail.
5. Wire the dashboards to evaluations (already done in phase 4 — verify).
6. Only after the contract meeting (OQ-18): `HttpMlProvider` + integration test against the real service.

**Tests**

- Price prediction returns one of three labels and echoes `priceCategories` with exactly one `selected: true`.
- Usage prediction returns one of three pathways.
- Product with a missing attribute → 422, and **no** outbound call (assert the mock was not invoked).
- Mock returns `"50-100"` (hyphen instead of en dash) → still normalised/validated; mock returns garbage → 502.
- Combined with one model failing → 502 `ML_PARTIAL_FAILURE`, no fabricated label.
- Save evaluation twice → one row, `evaluatedAt` updated.
- History filters: `q`, `priceCategory`, `usage`, and combinations; empty result → 200.
- History never returns another user's evaluations.
- Snapshot has exactly 16 keys, matching the canonical list.

**Gate:** with `ML_PROVIDER=mock`, the full journey SCR-17 → 18 → 21 → 22 → 05 works against real data.
Switching to `ML_PROVIDER=http` changes nothing outside `src/predictions/ml/`.

---

## Phase 6 — Hardening & handover

**Goal:** shippable, documented, and reviewable by the team.

**Work items**

1. `F-04` password reset (if deferred from phase 1) + rate limiting on auth endpoints.
2. `F-29` seller fields returned as `null`/`0` with a documented note (no Reviews module).
3. Security pass: helmet, CORS allow-list, payload size limits, no secrets in responses/logs,
   `forbidNonWhitelisted` still on.
4. Swagger completeness: every endpoint has summary, body, responses, auth notice.
5. Postman collection in the folder structure from `api-specification.md` §14, with tests per request.
6. A dev seed script reproducing the screenshot dataset (12 products, 9 evaluations).
7. `README`-level run instructions: env vars, migrations, seed, Swagger URL.
8. Final OQ triage: close what was decided, keep the rest with an owner and a date.

**Gate:** a second developer can clone, configure, migrate, seed and exercise every endpoint from Postman in under
an hour, with no verbal instructions.

---

## 1. Decision gates (blocking)

These must be answered **before** the phase that depends on them, or the phase ships with a documented placeholder.

| OQ | Question | Blocks | Fallback if unanswered |
| --- | --- | --- | --- |
| OQ-17 | Where does `listingPrice` come from? | Phase 0/2 | Seller-entered required field (recommended) |
| OQ-08 | Colours single/multi; full vocabulary lists | Phase 0/2 | `ProductColor` join table + minimal enums |
| OQ-07 | Complete brand/type lists | Phase 2 | Start with the proven values + `OTHER` |
| OQ-22 | Hard vs soft delete | Phase 0/2 | Hard delete; keep `status` column unused |
| OQ-11 | Password reset delivery | Phase 1/6 | Ship endpoint, log token in dev only |
| OQ-18 | ML contract | Phase 5 (Http only) | `MockMlProvider` in all environments |
| OQ-16 | One evaluation vs append-only | Phase 5 | Upsert on `product_id` (matches SCR-05 arithmetic) |
| OQ-33 | Image storage | Phase 2 | Local disk in dev, swap via config later |
| OQ-01 | Public catalog? | Phase 3 | Members-only (as screenshotted) |
| OQ-36 | Meaning of `recommended` | Phase 3 | `newest` DESC, documented as temporary |

---

## 2. Risk register

| # | Risk | Impact | Mitigation |
| --- | --- | --- | --- |
| R1 | ML contract arrives late or changes shape | Blocks the visible selling point | F-27 abstraction + mock provider keeps the whole flow testable from day one |
| R2 | `listingPrice` unresolved | Blocks product creation, catalog cards, dashboard | Decide in phase 0; seller-entered is the only defensible default |
| R3 | Vocabulary lists incomplete | DTO/enums churn, migrations per value | `OTHER` / additive enum migrations; options endpoint means the frontend never hardcodes |
| R4 | Prisma 7 driver-adapter misconfiguration on Neon | Nothing runs | Validate with a health check in phase 0; pooled vs direct URL documented |
| R5 | Enum values differ between DB, API and UI | Silent data corruption | One source: enums in Prisma, mirrored in `catalog/options`, asserted by a test |
| R6 | Condition-label drift | Inconsistent labels across 3 screens | Single constant (F-28), never stored in the DB |
| R7 | Prediction runs mistaken for history | Wrong dashboard numbers | Explicit `Prediction` vs `Evaluation` split + invariant test |
| R8 | Over-fetching / N+1 in catalog and dashboard | Slow screens | `select`/`include` discipline, `groupBy`, one query-count test per list endpoint |
| R9 | Image upload leaking into the repo or DB | Repo bloat, slow queries | URL + key only in the DB; upload dir git-ignored (OQ-33) |
| R10 | Scope creep from `Analytics`, favourites, reviews | Delays MVP | Explicitly parked as P2 with recommendations |

---

## 3. Commit plan

`AGENTS.md` §7: feature-based messages, one feature per commit, never push without approval.

Suggested sequence (first 12 commits):

```
chore: bootstrap nestjs project with strict typescript
chore: configure prisma 7 with postgres driver adapter and neon
feat(common): add response envelope, exception filter and request id
feat(health): add health endpoint with database check
feat(prisma): add initial schema migration
feat(auth): add registration with password hashing
feat(auth): add login, refresh rotation and logout
feat(users): add profile read and update
feat(products): add catalog options endpoint and attribute vocabulary
feat(products): add product creation with attributes and image upload
feat(products): add update, delete and my-products listing
feat(catalog): add search, facets, sorting and pagination
```

Rules: `schema.prisma` + its migration + the service change in the *same* commit; never commit `.env`; never amend a
pushed commit; no `--no-verify`.

**State of the working tree:** the phase 0 + phase 1 slice is implemented but **not committed** — the repository
owner reviews and performs every Git operation. The messages above describe the intended granularity; splitting the
slice along `chore: bootstrap…`, `feat(auth)…`, `feat(users)…` keeps each feature reviewable on its own.

---

## 4. Definition of done (every feature)

A feature is done only when **all** of the following are true:

- [ ] Specification in `api-specification.md` implemented exactly (fields, codes, envelope).
- [ ] DTO validation with field-level messages; `forbidNonWhitelisted` respected.
- [ ] Ownership/permission rules enforced server-side and covered by a test.
- [ ] Swagger decorators present, responses documented, examples realistic.
- [ ] Postman request with success + failure assertions.
- [ ] Automated tests: happy path, at least two failure paths, at least one edge case.
- [ ] `npm run build`, `npx jest` and `npm run test:e2e` executed, with the output reported — never "should pass".
- [ ] No secret, hash or token in any response, log or error message.
- [ ] No unrelated refactor bundled into the commit.
- [ ] Behaviour that deviates from the screens is recorded in `open-questions.md`.

---

## 5. Verification checkpoints for the team review

| Checkpoint | When | Who |
| --- | --- | --- |
| Spec review (this document set) | now | Engy + Rahma Elnady + Rahma AbdElaleem |
| OQ triage meeting | before phase 0 | whole team |
| ML contract meeting | before phase 5 Http adapter | Rahma Hosam + Engy |
| Phase 0/1 demo | after phase 1 | whole team |
| Product lifecycle demo | after phase 2 | Rahma Elnady (frontend integration) |
| Full journey demo (create → evaluate → history → dashboard) | after phase 5 | whole team |
| Handover walkthrough | after phase 6 | Engy |

---

## 6. Explicitly not planned

- Microservices, queues, websockets, GraphQL, CQRS.
- Caching layer (Redis) — the only cache is the `catalog/options` HTTP cache.
- Background workers — the ML call is synchronous and bounded.
- Admin panel, moderation, notifications, reviews, favourites, payments (all P2, none evidenced).
- Numeric price regression (the UI states three times that no exact price exists).
- Image-based classification (stated four times that images are not model inputs).
