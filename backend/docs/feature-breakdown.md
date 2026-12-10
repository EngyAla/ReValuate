# ReValuate — Feature Breakdown

Scope of this document: **backend features only**. Each feature is one unit of work that can be implemented,
tested, and committed independently, per `AGENTS.md` §5 ("Work on one feature at a time").

Feature IDs (`F-xx`) are used across all documents. `P0` = required for a demoable product, `P1` = required for
completeness, `P2` = deferred pending a decision.

---

## 1. Feature catalogue

| ID | Feature | Module | Priority | Phase | Depends on | Screens |
| --- | --- | --- | --- | --- | --- | --- |
| F-00 | Project foundation & API conventions | `app`, `common`, `prisma`, `health` | P0 | 0 | — | all |
| F-01 | Register account | `auth` | P0 | 1 | F-00 | SCR-02 |
| F-02 | Login + refresh session ("Remember me") | `auth` | P0 | 1 | F-01 | SCR-03 |
| F-03 | Logout (token revocation) | `auth` | P0 | 1 | F-02 | SCR-23 |
| F-04 | Forgot password / reset password | `auth` | P1 | 1 | F-01 | SCR-04 |
| F-05 | Read own profile | `users` | P0 | 1 | F-02 | SCR-23 |
| F-06 | Update own profile | `users` | P0 | 1 | F-05 | SCR-24, SCR-25 |
| F-07 | Product attribute vocabulary & filter metadata | `catalog` | P0 | 2 | F-00 | SCR-06, SCR-11, SCR-12 |
| F-08 | Create product (16 attributes + name) | `products` | P0 | 2 | F-01, F-07 | SCR-11→14 |
| F-09 | Product image upload & management | `products` | P0 | 2 | F-08 | SCR-11, SCR-08, SCR-15 |
| F-10 | Update product | `products` | P0 | 2 | F-08 | SCR-16 |
| F-11 | Delete product with confirmation | `products` | P0 | 2 | F-08 | SCR-10 |
| F-12 | My products listing | `products` | P0 | 2 | F-08 | SCR-09 |
| F-13 | Product detail | `products` | P0 | 3 | F-08, F-09 | SCR-08 |
| F-14 | Catalog keyword search & chip filter | `catalog` | P0 | 3 | F-08 | SCR-06, SCR-07 |
| F-15 | Catalog facet filters (category/size/brand/condition) | `catalog` | P0 | 3 | F-14 | SCR-06 |
| F-16 | Sorting & pagination | `catalog` | P0 | 3 | F-14 | SCR-06 |
| F-17 | Empty-result & filter-state contract | `catalog` | P0 | 3 | F-14 | SCR-07 |
| F-18 | Price-category prediction | `predictions` | P0 | 5 | F-08, F-27 | SCR-19 |
| F-19 | Circular-pathway prediction | `predictions` | P0 | 5 | F-08, F-27 | SCR-20 |
| F-20 | Combined evaluation (both models) | `predictions` | P0 | 5 | F-18, F-19 | SCR-17, SCR-21 |
| F-21 | Save evaluation | `predictions` | P0 | 5 | F-20 | SCR-21 |
| F-22 | Prediction history with filters | `predictions` | P0 | 5 | F-21 | SCR-22 |
| F-23 | Dashboard summary (KPIs + charts + recents) | `dashboard` | P0 | 4 | F-08, F-21 | SCR-05 |
| F-24 | Ownership & authorization enforcement | `common` | P0 | 2 | F-02 | cross-cutting |
| F-25 | "Analytics" surface | `dashboard` | P2 | 7 | F-23 | nav only |
| F-26 | Favourites / wishlist | `products` | P2 | 7 | F-08 | SCR-01, SCR-06 |
| F-27 | ML provider abstraction (contract-agnostic) | `predictions` | P0 | 5 | — | — |
| F-28 | Condition rating → display label | `products` | P0 | 2 | F-08 | SCR-06, SCR-08, SCR-09 |
| F-29 | Seller summary block (rating / review count) | `products` | P2 | 7 | — | SCR-08 |

> F-23 sits in phase 4 (before ML) because the dashboard can be delivered with zeroed/chart-only aggregates while
> predictions are still landing; the KPI numbers simply become meaningful once F-21 ships. If the team prefers,
> F-23 can move after F-22 with no design change.

**Implementation status of this slice:** F-00, F-01, F-02, F-03, F-04, F-05 and F-06 are implemented and verified
(`npm run build`, 35 unit tests, 42 end-to-end tests against a migrated PostgreSQL instance). F-07 onwards are
planned. Where the shipped behaviour deliberately differs, the acceptance criterion below carries a note.

---

## 2. Dependency graph

```
F-00 foundation
 ├─ F-01 register ─► F-02 login ─► F-03 logout
 │                     ├─ F-04 forgot/reset (P1)
 │                     └─ F-05 profile ─► F-06 update
 └─ F-07 vocabulary
        └─ F-08 create product ─┬─ F-09 images
                                ├─ F-10 update
                                ├─ F-11 delete
                                ├─ F-12 my products
                                ├─ F-13 detail
                                ├─ F-28 condition labels
                                └─ F-14 search ─┬─ F-15 facets
                                                ├─ F-16 sort/paging
                                                └─ F-17 empty contract

F-24 ownership guard  ── wraps every product/evaluation write

F-27 ML provider ─► F-18 price ─┐
                 └► F-19 usage ─┴─ F-20 combined ─► F-21 save ─► F-22 history
                                                                  └─► F-23 dashboard
```

**Hard blockers to be aware of during planning:**

- F-08 cannot ship without a decision on **listing price** (OQ-17) and on the **brand/type/material/cut/pattern/colour
  vocabularies** (OQ-07, OQ-08).
- F-18/F-19 cannot ship without **F-27**; F-27 ships with a deterministic fake provider so the API, persistence and
  tests exist before the real contract lands.
- F-23 numbers depend on F-21 semantics: "products evaluated" counts **saved evaluations**, not prediction runs.
- F-28 is small but touches three screens; if it slips, catalog and detail show a raw integer, which the UI does
  not expect.

---

## 3. Feature specifications

Legend: **AC** = acceptance criteria. Every AC below is testable and should appear as a Postman case.

### F-00 — Project foundation & API conventions

**Status: implemented.**

Bootstrap the NestJS application, Prisma 7 client with the PostgreSQL driver adapter, configuration validation,
global validation pipe, global exception filter, response envelope, request logging, Swagger, and a health endpoint.

**AC**
1. `GET /health` returns `200` with DB connectivity status.
2. Unknown route → `404` in the standard error envelope.
3. Any thrown `HttpException` → same envelope shape, no stack trace, no internal detail.
4. Invalid DTO body → `400` with per-field messages.
5. Swagger UI lists every route with a summary, tags and documented responses.
6. `.env` is git-ignored; a committed `.env.example` names every variable without values.
7. `prisma migrate deploy` on a clean Neon branch creates the schema; no `db push` anywhere in scripts.

**Out of scope:** repository abstractions, interceptors for caching, microservice scaffolding.

---

### F-01 — Register account

**Status: implemented.**

**AC**
1. `POST /auth/register` with name, email, password (and client-only `confirmPassword`) → `201`.
2. Password shorter than 8, or without a letter or digit → `400` with the rule violated.
3. Malformed email → `400`.
4. Duplicate email (case-insensitive) → `409`, no user created.
5. Response contains `user` only — no tokens and **never** `passwordHash`; the session is opened separately by
   `POST /auth/login` (F-02).
6. Email is normalised (trimmed, lower-cased) before storage and comparison.
7. Password is hashed; the plaintext is never logged.
8. `confirmPassword` is never stored; mismatch → `400` (frontend mirrors the check).

**Open dependency:** OQ-10 (email verification), OQ-03 (token lifetimes).

---

### F-02 — Login + refresh session

**Status: implemented.**

**AC**
1. `POST /auth/login` valid credentials → `200` with `accessToken`, `refreshToken`, `user`.
2. Unknown email **and** wrong password both → `401 INVALID_CREDENTIALS` with the same message and comparable
   timing (a dummy bcrypt hash is verified when the account does not exist).
3. `rememberMe: true` issues a longer refresh lifetime than `false`; both documented (OQ-03).
4. Refresh token is persisted (hashed) and revocable; it stays valid for the whole session (no rotation), so repeated
   refreshes never invalidate the copy a client holds.
5. `POST /auth/refresh` with a valid token → new access token + the same refresh token; with an expired/revoked token → `401`.
6. Access token expiry is short (15 min default) and enforced by the guard.

---

### F-03 — Logout

**Status: implemented.**

**AC**
1. `POST /auth/logout` revokes the presented refresh token → `200` with
   `{ "data": { "message": "Logged out successfully." } }`.
2. After logout, `POST /auth/refresh` with the revoked token → `401`.
3. Logout is public because the refresh token identifies the session: a missing token → `400`; an unknown or
   already revoked token → `200` with the same message (idempotent). This keeps logout usable after the access token
   has expired.

---

### F-04 — Forgot / reset password (P1)

**Status: implemented.**

**AC**
1. `POST /auth/forgot-password` with any email → `202` and the same body/text regardless of existence.
2. When the email exists, a single-use, time-limited token is stored (hashed) and a reset link is dispatched.
3. Repeated requests within a short window are rate-limited (no mail flooding).
4. `POST /auth/reset-password` with a valid token + new password → `204`, token consumed, all refresh tokens for
   that user revoked.
5. Invalid/expired/reused token → `400` with a generic message.
6. New password is validated by the same rules as registration.

**Mail delivery:** OQ-11 is answered at the implementation level by the SMTP contract (`SMTP_HOST`, `SMTP_PORT`,
`SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`). No provider is hardcoded. Without `SMTP_HOST` the app
starts and the send is skipped: development logs a warning with a masked recipient and **never** the token, and
production answers `503 MAIL_DELIVERY_NOT_CONFIGURED` instead of pretending to send. The provider identity itself
remains an operational choice. No reset screen exists, so the flow is API-complete but UI-pending.

---

### F-05 — Read own profile

**Status: implemented.**

**AC**
1. `GET /users/me` → identity card data: `fullName`, `email`, `city`, `country`, `profileImageUrl`,
   `roleLabel` ("Buyer & seller"), plus counters `productCount` and `evaluationCount` for the two shortcut cards.
   *As built:* the counters are deferred to F-12/F-22, when the product and evaluation tables exist; until then the
   fields are **absent** rather than zero, so the UI cannot display a number that is quietly wrong.
2. Requires a valid access token (`401` otherwise).
3. Response never contains `passwordHash`, token values, or internal flags.

---

### F-06 — Update own profile

**Status: implemented.**

**AC**
1. `PATCH /users/me` accepts `fullName`, `email`, `city` — all optional, at least one required. The avatar is
   changed only through `POST /users/me/avatar` / `DELETE /users/me/avatar`, so an image URL can never be injected.
2. Empty string / whitespace-only values → `400`.
3. Email changed to another user's → `409`; unchanged email → accepted silently (idempotent).
4. Name length bounded (2–80), city bounded (2–80).
5. Response returns the updated profile in the same shape as F-05.
6. Partial updates do not null out untouched fields.
7. Unknown fields (`role`, `status`, `id`, `passwordHash`, `country`) → `400`, never silently ignored.
8. Avatar upload accepts JPEG/PNG/WebP detected from the bytes, rejects anything larger than
   `UPLOAD_AVATAR_MAX_BYTES` with `413`, and answers `503` when Cloudinary is not configured.
9. `DELETE /users/me/avatar` → `200` with `{ "data": { "message": "Avatar deleted successfully." } }`, also when no
   image was set.

**Open dependency:** OQ-29 (re-verification on email change), OQ-30 (country constant).

---

### F-07 — Product attribute vocabulary & filter metadata

The 16 attribute domains are closed vocabularies. The frontend must not hardcode labels; it fetches them.

**AC**
1. `GET /catalog/options` (or equivalent) returns every enum with `value` (API token) and `label` (display text)
   for: category, brand, type, size, season, material, colors, cut, pattern, trend, stains, smell, holes,
   plus the numeric ranges for `condition`, `pilling`, and the boolean label pair for `styleHoles`.
2. Order matches the UI order exactly (e.g. trend: No Trend, Denim, Sports, 70S, 80S, 90S, Leather;
   size: KIDS, XS, S, M, L, XL, 3XL+).
3. The endpoint is cacheable and requires no auth (it is reference data).
4. Values are the single source of truth shared by DTO validation, DB enums and the UI.

**Open dependency:** OQ-07, OQ-08 — several vocabularies are only partially visible in the screenshots.

---

### F-08 — Create product

Implements the 3-step wizard (SCR-11 → SCR-13) as a **single** create operation; the wizard is a frontend state
machine, not three backend resources.

**AC**
1. `POST /products` with `name` + all 16 attributes → `201` with the full product resource including `id`.
2. Missing any of the 16 attributes → `422` listing **every** missing/invalid field.
3. `condition` and `pilling` outside `1..5` → `422`. Non-integer → `400`.
4. Any enum value outside the vocabulary → `400`.
5. `name` required, trimmed, 2–120 chars; `name` is **not** one of the model inputs.
6. Owner is taken from the access token — a client-supplied `ownerId` is ignored/rejected.
7. Product becomes **visible in the catalog immediately** after creation (no draft/approval state).
8. Response includes the computed `conditionLabel` and an `isOwner: true` flag.
9. Creation is transactional with its image rows (see F-09): a failure leaves no orphan product.

**Open dependency:** OQ-17 (price), OQ-23 (publish state).

---

### F-09 — Product image upload & management

**AC**
1. Accepts `JPG`, `PNG`, `WebP` only; other MIME types → `415` with field context.
2. Each file ≤ 10 MB; oversize → `413`.
3. A product must end up with **at least one** image; creating a product without one → `422`
   (SCR-15 mandates it, even though the image is not a model input).
4. Multiple images supported, ordered, first = cover; cover order is returned in `GET /products/:id`.
5. Images can be replaced/removed/reordered by the owner only.
6. Stored outside the repo tree with a content-independent key; the DB stores the URL + metadata, never binary.
7. Failed upload → the product record is not left half-created.

**Open dependency:** OQ-25 (no image control on the Edit screen), OQ-33 (storage backend: local disk vs S3 vs
Cloudinary — must be decided before implementation).

---

### F-10 — Update product

**AC**
1. `PATCH /products/:id` (or `PUT`) accepts the same 16 attributes + name; all remain mandatory when supplied.
2. Non-owner → `403`; missing id → `404`; **the two must not be confusable** (use `404` for unknown id,
   `403` only when the caller is known and unauthorised).
3. Validation identical to F-08 (shared DTO).
4. Response mirrors F-08 and refreshes the detail screen.
5. `updatedAt` changes; `createdAt` is immutable.
6. Editing does not silently mutate previously saved evaluations (see OQ-16 for the staleness rule).

---

### F-11 — Delete product

**AC**
1. `DELETE /products/:id` by the owner → `204`, product no longer readable (`404` afterwards).
2. Non-owner → `403`; unknown id → `404`.
3. Requirement is a destructive action, and the UI confirms first (SCR-10) — the API is a single confirmed call,
   no "pending deletion" state.
4. Dependent rows (images, evaluations, predictions, favourites) are handled per the cascade rule in
   [database-design.md](./database-design.md#8-delete--cascade-rules).
5. Deleting a product removes it from the dashboard counts and prediction history.

**Open dependency:** OQ-22 — hard delete vs soft delete (`deletedAt`) and whether history is preserved.

---

### F-12 — My products listing

**AC**
1. `GET /users/me/products` returns only the caller's products, newest first.
2. Each item carries what the card needs: `id`, `name`, `coverImageUrl`, `brandLabel`, `typeLabel`,
   `conditionLabel`.
3. Paginated even though the mock shows a fixed grid (OQ-20).
4. Empty list → `200` with `items: []` and no error.
5. Never leaks another user's items, regardless of query parameters.

---

### F-13 — Product detail

**AC**
1. `GET /products/:id` returns: name, `listingPrice`, currency, `conditionRating` + `conditionLabel`,
   description, `brand`, `type`, `size`, `cut`/fit, `material` + `fabricWeight`, measurements (chest/length/sleeve),
   free-text "details worth knowing", all images (ordered), seller summary
   (`displayName`, `city`, `ratingAverage`, `reviewCount`), `isOwner`, `breadcrumb` hints (`typeLabel`).
2. Unknown/deleted id → `404`.
3. Any authenticated member may read any product; only the owner gets `isOwner: true`.
4. Fields the model does not define (description, measurements, fabric weight) are nullable and must not break
   the response when absent.
5. `Evaluate Product` is only meaningful for the owner → the endpoint must expose ownership so the UI can hide it.

**Depends on OQ-17** — see the gap list; several returned fields have no source until it is answered.

---

### F-14 — Catalog keyword search & chip filter

**AC**
1. `q` matches at least `name`; ideally `brand`/`type`/`description` (OQ-34 defines the exact field set and
   whether the match is `ILIKE` or full-text).
2. Matching is case-insensitive and diacritic-tolerant; `"velvet cape"` with no match → `200` + `total: 0`.
3. Chip filter accepts a parameterised facet, not a magic string: chips map to `category` **or** `type`.
4. `All pieces` clears the chip filter without clearing other filters.
5. Only published products of **other** users? — depends on OQ-35 (are my own items in the catalog?).
6. `q` longer than 100 chars → `400`.

---

### F-15 — Catalog facet filters

**AC**
1. Multi-select filters supported for `category`, `size`, `brand`, and `condition` (comma-separated or repeated
   params).
2. Multiple values within one facet are OR-ed; different facets are AND-ed.
3. Unknown facet value → `400` (reject typos rather than silently returning everything).
4. Condition filter accepts `1..5` integers.
5. Price filter is **not** implemented (hidden in the design, OQ-14) — the API must not expose a half-built one.

---

### F-16 — Sorting & pagination

**AC**
1. `sort=recommended` accepted as the default and documented as to what it actually resolves to (OQ-36).
2. Additional sorts: `newest`, `price_asc`, `price_desc` (cheap to add, and needed by the landing page ordering).
3. `page` (1-based) and `pageSize` (default 6, max 24 — catalog renders 6 per page).
4. Response `meta` carries `page`, `pageSize`, `total`, `totalPages` so the numeric paginator can render.
5. Out-of-range `page` → `200` with empty `items` (not `400`).
6. `pageSize` above the max is clamped, not rejected.

---

### F-17 — Empty-result & filter-state contract

**AC**
1. Zero results → `200` with `items: []`, `total: 0`, `meta` and an echo of the **applied** filters + query.
2. The response is identical in shape to a non-empty page (same keys) so the client has one code path.
3. Never `404`, never `204` for an empty list.

---

### F-18 — Price-category prediction

**AC**
1. `POST /products/:id/predictions/price` (owner only) → `200` with:
   `{ priceCategory, priceCategoryLabel, attributeSnapshot, modelVersion?, predictedAt }`.
2. `priceCategory` ∈ `UNDER_50 | FROM_50_TO_100 | FROM_100_TO_150`; anything else returned by the ML layer →
   `502` with a clear internal error, and **nothing** persisted as a valid result.
3. Product missing any of the 16 attributes → `422` before any outbound call.
4. Non-owner → `403`.
5. Each call persists a `Prediction` audit row (`model = PRICE`) whether it succeeds or fails (failure stores the
   error, not a label).
6. The flow is synchronous and bounded by a timeout (OQ-26).

---

### F-19 — Circular-pathway prediction

Same as F-18 with `POST /products/:id/predictions/usage` and the closed vocabulary `REUSE | EXPORT | RECYCLE`
plus `usageLabel`. The model returns exactly **one** outcome per item (SCR-20).

---

### F-20 — Combined evaluation

**AC**
1. `POST /products/:id/predictions` (or `/evaluate`) runs **both** models and returns two independent results:
   `{ price: {...}, usage: {...}, attributeSnapshot, evaluatedAt }`.
2. The two calls are independent: a failure of one model → the response must not present a fabricated value for it.
   Contract for partial failure: `502` with which model failed (OQ-27).
3. No derived/aggregate price is computed — the screen states three times that no exact price is produced.
4. Results are **not persisted** by this call; persistence is F-21 (SCR-21 has an explicit Save button).
5. Latency is bounded; the UI shows a blocking spinner (SCR-18).

---

### F-21 — Save evaluation

**AC**
1. `POST /products/:id/evaluations` (owner only) with a price category + pathway → `201` with the saved evaluation.
2. Rejects a payload whose product does not belong to the caller (`403`) or does not exist (`404`).
3. A product has **at most one current evaluation** (upsert) so history and dashboard counts stay consistent with
   SCR-05 (`Products evaluated` = sum of both breakdowns = 9). Re-saving replaces it and updates `evaluatedAt`.
   *If the team wants an append-only history instead, SCR-22 rows must be grouped by product — see OQ-16.*
4. The saved row stores the attribute snapshot used at save time.
5. Saving twice yields exactly one history row and does not double-count KPIs.

---

### F-22 — Prediction history with filters

**AC**
1. `GET /predictions` (or `/users/me/evaluations`) returns the caller's saved evaluations, newest first, paginated.
2. Filters: `q` (matches product name), `priceCategory`, `usage`; `All` = parameter omitted.
3. Each row: `id`, product `{ id, name, thumbnailUrl }`, `priceCategory` + label, `usage` + label, `evaluatedAt`.
4. Filtering by a value with no matches → `200` with an empty page.
5. Rows are scoped to the caller; no cross-user leakage.
6. `GET /predictions/:id` returns the full snapshot for "View Details".

---

### F-23 — Dashboard summary

**AC**
1. `GET /dashboard/summary` returns, scoped to the caller, one object in the §8.1 shape:
   `totals { products, evaluatedProducts, usagePredictions, exportPredictions, recyclePredictions }`,
   `usageBreakdown: [{ usage, label, count }]`,
   `priceBreakdown: [{ priceCategory, label, count }]`,
   `recentProducts: [3]`, `recentEvaluations: [3]`.
2. Both breakdowns list **all** vocabulary values including zero counts (so empty bars render).
3. `sum(usageBreakdown.count) === sum(priceBreakdown.count) === totals.evaluatedProducts`. This invariant must be
   asserted in tests — it is what SCR-05 visually promises.
4. `recentProducts` ordered by `createdAt desc`; `recentEvaluations` by `evaluatedAt desc`; ties broken by `id desc`.
5. A user with zero data → all zeros and empty arrays, `200`.
6. One aggregate query path — no N+1 (use `groupBy`).

---

### F-24 — Ownership & authorization enforcement

**AC**
1. A reusable guard/decorator resolves "current user" from the access token.
2. Every product/evaluation write resolves ownership **from the database**, never from the request body.
3. Unauthenticated → `401`; authenticated but not owner → `403`; unknown resource → `404`.
4. Tests assert the full matrix: owner vs other member vs guest for read, update, delete, predict, save.
5. No endpoint accepts a client-supplied `ownerId`/`userId` as authority for a write.

---

### F-25 — Analytics surface (P2)

Only a nav item exists. No screen, no charts, no data contract.
**Recommendation:** do not build. Map the nav item to the dashboard or hide it (OQ-15).

---

### F-26 — Favourites / wishlist (P2)

Heart icons appear on landing cards and catalog cards; no favourites screen exists.
**Recommendation:** defer to post-MVP. If approved: `POST/DELETE /products/:id/favorite` and
`GET /users/me/favorites`, plus a `Favorite` join table and an `isFavorited` flag on catalog items (OQ-04).

---

### F-27 — ML provider abstraction

**AC**
1. A backend-internal interface exposes exactly two operations (`predictPrice`, `predictUsage`), each taking the
   canonical 16-attribute input object and returning a validated domain result.
2. Two implementations: a **local deterministic provider** (for development/tests, no network) and an **HTTP adapter**
   written only after the ML contract is published.
3. Selection is configuration-driven (`ML_PROVIDER=mock|http`); no code change to switch.
4. All outbound payload mapping, timeouts, retries and error normalisation live in this module — nothing else in the
   codebase knows how the ML layer is called.
5. **No assumption about the ML payload is encoded** in shared types: only the two domain outputs and the 16 inputs
   are shared vocabulary.

---

### F-28 — Condition rating → display label

**AC**
1. `condition` (1–5) and `pilling` (1–5) are stored numerically.
2. A single mapping produces the label shown in catalog/detail/dashboard (`Excellent condition`, `Good condition`,
   …). The exact mapping is OQ-09; the implementation must be one constant, not three copies.
3. API returns both the number and the label so no client re-derives it.

---

### F-29 — Seller summary (P2)

`GET /products/:id` exposes `seller.ratingAverage` and `seller.reviewCount`. No screen writes reviews.
**Recommendation:** return `null`/`0` with a documented "not implemented" note, rather than inventing a Reviews module.

---

## 4. Traceability matrix

| Screen | Features | Endpoint(s) | Entities touched |
| --- | --- | --- | --- |
| SCR-01 | F-14, F-16, F-26 | `GET /products` | Product, ProductImage, User |
| SCR-02 | F-01 | `POST /auth/register` | User, RefreshToken |
| SCR-03 | F-02, F-04 | `POST /auth/login`, `POST /auth/refresh` | User, RefreshToken |
| SCR-04 | F-04 | `POST /auth/forgot-password` | User, PasswordResetToken |
| SCR-05 | F-23 | `GET /dashboard/summary` | Product, Evaluation |
| SCR-06 | F-14, F-15, F-16 | `GET /products`, `GET /catalog/options` | Product, User |
| SCR-07 | F-17 | `GET /products` | — |
| SCR-08 | F-13, F-29 | `GET /products/:id` | Product, ProductImage, User |
| SCR-09 | F-12 | `GET /users/me/products` | Product |
| SCR-10 | F-11 | `DELETE /products/:id` | Product (+ cascade) |
| SCR-11 | F-07, F-08, F-09 | `GET /catalog/options`, `POST /products` | Product, ProductImage |
| SCR-12 | F-07, F-08 | `POST /products` | Product |
| SCR-13 | F-08 | `POST /products` | Product |
| SCR-14 | F-08 | (create response) | Product |
| SCR-15 | F-09 | `POST /products`, `POST /products/:id/images` | ProductImage |
| SCR-16 | F-10 | `PATCH /products/:id` | Product |
| SCR-17 | F-18, F-19, F-20 | `POST /products/:id/predictions*` | Product, Prediction |
| SCR-18 | F-20 | (pending state) | — |
| SCR-19 | F-18 | `POST .../predictions/price` | Prediction |
| SCR-20 | F-19 | `POST .../predictions/usage` | Prediction |
| SCR-21 | F-20, F-21 | `POST .../predictions`, `POST .../evaluations` | Prediction, Evaluation |
| SCR-22 | F-22 | `GET /predictions`, `GET /predictions/:id` | Evaluation, Product |
| SCR-23 | F-05, F-03 | `GET /users/me`, `POST /auth/logout` | User |
| SCR-24 | F-06 | `PATCH /users/me` | User |
| SCR-25 | F-06 | (update response) | User |

---

## 5. Deliberately excluded from this breakdown

| Excluded | Reason |
| --- | --- |
| Orders, payments, cart, checkout | No screen, no entity, no mention anywhere |
| Messaging between users | No screen |
| Review authoring, star ratings | Display only; no write surface (F-29) |
| Notification centre, email templates beyond reset link | No screen |
| Admin/moderation tools | No screen, no role (OQ-31) |
| Image-based classification | Screens state four times that images are not model inputs |
| Numeric price regression | Screens state three times that no exact price is produced |
| Public/static CMS pages | Static, no backend contract |
