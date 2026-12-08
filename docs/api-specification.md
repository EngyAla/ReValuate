# ReValuate — API Specification

REST API for the ReValuate backend. Features **F-00 to F-22** — foundation, authentication, profile, catalog,
product management and the ML boundary — are implemented. Two designs are still contracts only: the dashboard (§8)
and the deferred image endpoints (§6.5). Section 16 records exactly what is live.

## 0. Status of this document

- Endpoints marked **[MVP]** are directly evidenced by a screenshot.
- Endpoints marked **[SUPPORT]** are required for an evidenced screen to work (e.g. the options endpoint that feeds
  the 16 dropdowns).
- Endpoints marked **[PENDING]** are designed but blocked by an open question; they must not be implemented until
  the referenced OQ is answered.
- Endpoints marked **[IMPLEMENTED]** exist in the codebase today, carry Swagger decorators and are covered by the
  unit and e2e suites (§16.4).

Every endpoint gets a Swagger annotation and a Postman request (`AGENTS.md` §6). Postman tests must assert both the
success and at least one failure path. The implemented ones live in
`postman/collections/smart-thrift-store-api.json`.

---

## 1. Conventions

| Topic | Decision |
| --- | --- |
| Base path | `/api/v1` (global prefix, URI versioning) |
| Content type | `application/json; charset=utf-8`; `multipart/form-data` for uploads only |
| Auth | `Authorization: Bearer <accessToken>` |
| Access token TTL | 15 minutes (default, configurable) |
| Refresh token | Opaque, hashed at rest, stable for the session lifetime; TTL differs by `rememberMe` (OQ-03) |
| IDs | UUID v4 strings |
| Dates | ISO-8601 UTC with `Z` (`2026-02-14T09:31:00.000Z`) |
| Money | none in MVP: a listing carries no price until OQ-17 is answered (the ML output is a range, not a price) |
| Pagination | `?page=1&pageSize=12`; `page` 1-based; the default depends on the endpoint (12 catalog and my products, 10 history), clamped to 24 |
| Correlation | Every response carries `X-Request-Id`; the same id appears in error bodies |
| CORS | Allow-list from `CORS_ORIGIN` |
| Rate limiting | Auth endpoints throttled (see §11); read endpoints unthrottled in MVP |
| Swagger | Available in non-production; disabled in production unless explicitly enabled |

### 1.1 Success envelope

Single resource:

```json
{ "data": { "id": "0f8c…" } }
```

Collection:

```json
{
  "data": [ /* … */ ],
  "meta": {
    "page": 1,
    "pageSize": 6,
    "total": 12,
    "totalPages": 2,
    "appliedFilters": { "q": "velvet cape", "category": [], "type": [], "size": [], "brand": [], "condition": [], "sort": "recommended" }
  }
}
```

`appliedFilters` is what lets SCR-07 echo the query and offer "Clear filters & browse" reliably.

Destructive endpoints without anything to return answer `204` with no body (`reset-password`, and product/image deletes).
Where a confirmation is useful, the endpoint answers `200` with the message wrapped: `{ "data": { "message": "…" } }`
— currently `POST /auth/logout` and `DELETE /users/me/avatar`.

### 1.2 Error envelope

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Request validation failed",
    "details": [
      { "field": "condition", "message": "condition must be an integer between 1 and 5" }
    ],
    "requestId": "8f2b1c7e-…"
  }
}
```

`details` is present only for validation-type errors. `message` is always safe to show to a user.
Stack traces, SQL, provider payloads and internal identifiers never appear.

### 1.3 Status codes in use

| Code | When |
| --- | --- |
| `200` | successful read / update / prediction |
| `201` | resource created (register, product, avatar, evaluation) |
| `202` | accepted with no body of interest (forgot password) |
| `204` | destructive success with no body to return (reset password, product delete) |
| `400` | malformed request, bad enum value, bad query param, missing or extra creation photos |
| `401` | missing/invalid/expired token, bad credentials |
| `403` | authenticated but not the owner |
| `404` | resource not found (or soft-deleted) |
| `409` | conflict (duplicate email) |
| `413` | upload exceeds its configured size ceiling (5 MB avatar, 10 MB product photo) |
| `415` | unsupported upload MIME type |
| `422` | semantically incomplete model inputs (`PRODUCT_ATTRIBUTES_INCOMPLETE`); no outbound call is made |
| `429` | rate limited |
| `500` | unhandled server error |
| `502` | ML layer unreachable, returned an invalid label, or the image host rejected an upload |
| `503` | a dependency is not configured or not reachable (database, SMTP, Cloudinary) |

### 1.4 Permission matrix

| Endpoint | Guest | Member (non-owner) | Owner |
| --- | --- | --- | --- |
| `POST /auth/register`, `/auth/login`, `/auth/forgot-password`, `/auth/reset-password` | ✔ | ✔ | ✔ |
| `POST /auth/refresh`, `/auth/logout` | ✔ (with refresh token) | ✔ | ✔ |
| `GET /catalog/options` | ✔ | ✔ | ✔ |
| `GET /products`, `GET /products/:id` | ✘ | ✔ | ✔ |
| `GET /users/me`, `PATCH /users/me`, `POST /users/me/avatar` | ✘ | ✔ | ✔ |
| `GET /users/me/products` | ✘ | ✔ | ✔ |
| `POST /products` | ✘ | ✔ | ✔ |
| `PATCH/DELETE /products/:id` | ✘ | 403 | ✔ |
| `POST /products/:id/predictions/*`, `POST /products/:id/evaluations` | ✘ | 403 | ✔ |
| `GET /evaluations`, `GET /evaluations/:id` | ✘ | own only (foreign ids answer 404) | own only |
| `GET /dashboard/summary` | ✘ | ✔ | ✔ (design only, §8) |
| `GET /health` | ✔ | ✔ | ✔ |

---

## 2. Authentication — `auth`

### 2.1 `POST /auth/register` **[MVP]**

Screens: SCR-02.

**Request**

```json
{
  "fullName": "Nour Ahmed",
  "email": "nour@example.com",
  "password": "Thrift2026",
  "confirmPassword": "Thrift2026"
}
```

| Field | Type | Rules |
| --- | --- | --- |
| `fullName` | string | required, trimmed, 2–80 chars |
| `email` | string | required, valid email, ≤254 chars, normalised to lower case |
| `password` | string | required, 8–72 chars, ≥1 letter and ≥1 digit |
| `confirmPassword` | string | required, must equal `password`; **never persisted** |

**201**

```json
{
  "data": {
    "user": { "id": "…", "fullName": "Nour Ahmed", "email": "nour@example.com", "city": null, "country": "Egypt", "profileImageUrl": null, "createdAt": "2026-02-14T09:31:00.000Z" }
  }
}
```

**Errors:** `400 VALIDATION_FAILED` (weak password, mismatch, bad email), `409 EMAIL_ALREADY_REGISTERED`,
`429 RATE_LIMITED`.

Notes: the response never contains `passwordHash`. Register creates the account only — it does **not** return tokens and does not open a session, so
the client calls `POST /auth/login` next.

---

### 2.2 `POST /auth/login` **[MVP]**

Screens: SCR-03.

**Request**

```json
{ "email": "nour@example.com", "password": "Thrift2026", "rememberMe": true }
```

**200** — `user` + `accessToken` + `refreshToken` + `expiresIn`.

**Errors:** `401 INVALID_CREDENTIALS` for both unknown email and wrong password, with identical body and comparable
timing (always run a dummy hash comparison when the user does not exist). `429 RATE_LIMITED` after
`LOGIN_MAX_ATTEMPTS` within `LOGIN_WINDOW`.

`rememberMe: true` → refresh TTL `REMEMBER_ME_TTL` (default 30 days); `false` → `REFRESH_TTL` (default 7 days).

---

### 2.3 `POST /auth/refresh` **[MVP]**

**Request**

```json
{ "refreshToken": "9f1c…" }
```

**200** — new `accessToken` + the same `refreshToken` + `expiresIn`.
**Errors:** `401 INVALID_REFRESH_TOKEN` (unknown, expired, or revoked by logout/password reset).

The refresh token is the handle of the session, not a one-time ticket. It is valid for its whole lifetime (7 days, or 30
with `rememberMe`) and is echoed back unchanged, so refreshing writes nothing: repeating a call, retrying it, running it
concurrently or from a second tab all succeed, and the 7/30-day policy never slides. Nothing is revoked by a refresh, so
a retry can never sign the user - or another device - out. The token stops working only when the session ends: logout,
a password reset, or expiry.

Earlier revisions rotated the token on every refresh and answered a replay of the superseded token with
`revokeAllSessions()` once a 60-second grace window had passed. That made the token a client had just been given
disappear a minute after the first refresh (a lost response, a second tab or a cached copy was enough) and took every
device down with it. Since a refresh cannot distinguish a retry from a stolen copy, the token is now stable and only
explicit session-ending events revoke it.

---

### 2.4 `POST /auth/logout` **[IMPLEMENTED]**

Public route. Body: `{ "refreshToken": "9f1c…" }` (**required**).

**200** with the confirmation message, including when the token was already revoked (idempotent):

```json
{ "data": { "message": "Logged out successfully." } }
```

Only the presented session is revoked; other devices stay signed in, and an unknown token is a silent no-op. Because the
refresh token never changes while the session is alive, the final copy the client holds is always the one that ends the
session. Access tokens are not blacklisted — they are short-lived and simply expire.

Revised from the first draft, which required an access token and treated the refresh token as optional: the refresh
token is what identifies the session, and a client whose access token has already expired must still be able to log
out. Omitting it returns `400 VALIDATION_FAILED`.

---

### 2.5 `POST /auth/forgot-password` **[IMPLEMENTED]**

Screens: SCR-04.

**Request:** `{ "email": "nour@example.com" }`

**202** always, with the same body:

```json
{ "data": { "message": "If an account exists for this email, a reset link has been sent." } }
```

No branching on existence and no distinguishable timing. Rate limited per IP
(`FORGOT_PASSWORD_THROTTLE_LIMIT` / `_TTL_MS`).

The token is 32 random bytes, stored only as a SHA-256 hash, single-use, valid for
`PASSWORD_RESET_TOKEN_TTL_MINUTES` (60 by default). Requesting again invalidates the previous unused token, so only
one link is ever live per account. The mail links to `${PASSWORD_RESET_URL}?token=…` and is sent over SMTP
(`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`) — the provider is configured
through the environment, never in code.

Without `SMTP_HOST` the application still starts: in development the attempt is logged with a masked recipient and
**no** token, and in production the endpoint answers `503 MAIL_DELIVERY_NOT_CONFIGURED` before any account lookup.

---

### 2.6 `POST /auth/reset-password` **[IMPLEMENTED]**

**Request:** `{ "token": "…", "password": "Thrift2026", "confirmPassword": "Thrift2026" }`

**204.** Consumes the token atomically, replaces the password hash and revokes every refresh token of that user.
**Errors:** `400 RESET_TOKEN_INVALID` (unknown/expired/used), `400 VALIDATION_FAILED` (weak password or mismatch —
validation runs before the token is consumed, so a rejected password never burns the link).

No screen exists for this endpoint — it is specified so the flow is complete once UX adds the page.

---

## 3. Users — `users`

### 3.1 `GET /users/me` **[IMPLEMENTED]**

Screens: SCR-23.

**200**

```json
{
  "data": {
    "id": "…",
    "fullName": "Nour Ahmed",
    "email": "nour@example.com",
    "city": "Cairo",
    "country": "Egypt",
    "profileImageUrl": "https://…/avatar.jpg",
    "roleLabel": "Buyer & seller",
    "counts": { "products": 12, "evaluations": 9 },
    "createdAt": "2026-02-14T09:31:00.000Z"
  }
}
```

`roleLabel` is a static label from the design ("Sample profile · Buyer & seller"), not a permission.
`counts` feed the two shortcut cards. They are **not returned yet**: they need the product and evaluation tables,
which arrive with F-07+; the field is added with them (see `feature-breakdown.md` F-05). The profile payload never
contains `passwordHash` or `profileImagePublicId`.

---

### 3.2 `PATCH /users/me` **[IMPLEMENTED]**

Screens: SCR-24, SCR-25.

**Request** (at least one field)

```json
{ "fullName": "Nour Ahmed", "email": "nour@example.com", "city": "Cairo" }
```

| Field | Rules |
| --- | --- |
| `fullName` | 2–80 chars, trimmed, non-empty if present |
| `email` | valid, unique, lower-cased |
| `city` | 2–80 chars, or `null` to clear |

**200** → same payload as `GET /users/me`.
**Errors:** `400 VALIDATION_FAILED`, `409 EMAIL_ALREADY_REGISTERED`, `401 UNAUTHENTICATED`.

`country` is **not** editable (OQ-30). Password is **not** editable here (no screen).

The DTO whitelist rejects unknown fields instead of ignoring them, so `role`, `status`, `id`, `passwordHash` or
`country` in the body produce `400 VALIDATION_FAILED` — mass assignment is impossible by construction.

---

### 3.3 `POST /users/me/avatar` **[IMPLEMENTED]**

`multipart/form-data` with `file`. The type is decided by the file's leading bytes, never by the extension or the
declared content type: JPEG, PNG or WebP up to `UPLOAD_AVATAR_MAX_BYTES` (5 MB by default).

**201** → the updated profile (same payload as `GET /users/me`) with `profileImageUrl` set.
**Errors:** `400 VALIDATION_FAILED` (no file), `401 UNAUTHENTICATED`, `413 FILE_TOO_LARGE`,
`415 UNSUPPORTED_MEDIA_TYPE`, `502 UPLOAD_FAILED` (the image host rejected the file),
`503 IMAGE_STORAGE_NOT_CONFIGURED` (Cloudinary credentials missing).

The asset is uploaded to `${CLOUDINARY_FOLDER}/profiles`; only the secure URL reaches the client. The previous asset
is deleted after the new one is persisted, so a failed upload never leaves the account without an image.

#### `DELETE /users/me/avatar` **[IMPLEMENTED]**

**200** with the confirmation message, also when no image was set:

```json
{ "data": { "message": "Avatar deleted successfully." } }
```

The asset is removed from Cloudinary best-effort and the database reference is always cleared.

---

### 3.4 `GET /users/me/products` **[IMPLEMENTED]**

Screens: SCR-09. Returns only the caller's products, newest first.

**Query:** `page` (default 1), `pageSize` (default 12, max 24), optional `q` (matches name, brand and type),
optional `sort` (`newest` default, or `recommended`, which currently means the same order).

**200**

```json
{
  "data": [
    {
      "id": "…",
      "name": "Vintage denim jacket",
      "coverImageUrl": "https://…",
      "imageCount": 3,
      "attributes": {
        "cut": ["Regular", "C-Collar"], "stains": "No Stains", "smell": "No Smell", "season": "All",
        "condition": 4, "pattern": "No Pattern", "material": "100% Cotton", "pilling": 5, "size": "M",
        "holes": "No Holes", "colors": ["Black", "White"], "trend": "Denim", "category": "Ladies",
        "brand": "H&M", "type": "Jacket", "styleHoles": false
      },
      "seller": {
        "id": "…", "fullName": "Nour Ahmed", "displayName": "Nour A.",
        "profileImageUrl": null, "city": "Cairo"
      },
      "isOwner": true,
      "latestEvaluation": {
        "priceCategory": "FROM_50_TO_100",
        "priceCategoryLabel": "50–100",
        "usageOutcome": "REUSE",
        "usageOutcomeLabel": "Reuse",
        "evaluatedAt": "2026-12-07T09:12:44.000Z",
        "isStale": false
      },
      "createdAt": "2026-12-07T08:40:00.000Z",
      "updatedAt": "2026-12-07T08:40:00.000Z"
    }
  ],
  "meta": {
    "page": 1, "pageSize": 12, "total": 4, "totalPages": 1,
    "appliedFilters": { "q": null, "sort": "newest" }
  }
}
```

Rows use the same card shape as the catalog (§5.1), so the dashboard and the catalog cannot drift apart.
`latestEvaluation` is `null` when the product has never been evaluated, which is how the UI decides between
"Evaluate" and "View evaluation".

---

## 4. Reference data — `catalog` **[IMPLEMENTED]**

### 4.1 `GET /catalog/options`

Public, cacheable (`Cache-Control: public, max-age=3600`). Feeds every Add Product dropdown and every catalog facet.

The dataset labels are the wire values: the backend never translates them, so what the UI shows is exactly what the
models receive. `value` is the dataset label and `label` is its display string (identical today, so a future display
rename does not touch stored rows).

**200** (abridged — every list holds the full vocabulary)

```json
{
  "data": {
    "category": [ { "value": "Ladies", "label": "Ladies" }, { "value": "Men", "label": "Men" }, { "value": "Children", "label": "Children" }, { "value": "Unisex", "label": "Unisex" } ],
    "brand": [ { "value": "H&M", "label": "H&M" }, { "value": "Lindex", "label": "Lindex" }, { "value": "Åhléns", "label": "Åhléns" } ],
    "type": [ { "value": "Jacket", "label": "Jacket" }, { "value": "Shirt", "label": "Shirt" }, { "value": "Dress", "label": "Dress" } ],
    "size": [ { "value": "M", "label": "M" }, { "value": "L", "label": "L" }, { "value": "KIDS", "label": "KIDS" }, { "value": "3XL+", "label": "3XL+" }, { "value": "ONESIZE", "label": "ONESIZE" } ],
    "season": [ { "value": "All", "label": "All" }, { "value": "Summer", "label": "Summer" } ],
    "material": [ { "value": "100% Cotton", "label": "100% Cotton" } ],
    "colors": [ { "value": "Black", "label": "Black" }, { "value": "White", "label": "White" } ],
    "cut": [ { "value": "Regular", "label": "Regular" }, { "value": "C-Collar", "label": "C-Collar" } ],
    "pattern": [ { "value": "No Pattern", "label": "No Pattern" } ],
    "trend": [ { "value": "Denim", "label": "Denim" } ],
    "stains": [ { "value": "No Stains", "label": "No Stains" } ],
    "smell": [ { "value": "No Smell", "label": "No Smell" } ],
    "holes": [ { "value": "No Holes", "label": "No Holes" } ],
    "condition": [ { "value": 1, "label": "1" }, { "value": 2, "label": "2" }, { "value": 3, "label": "3" }, { "value": 4, "label": "4" }, { "value": 5, "label": "5" } ],
    "pilling": [ { "value": 1, "label": "1" }, { "value": 5, "label": "5" } ],
    "styleHoles": [ { "value": true, "label": "Yes" }, { "value": false, "label": "No" } ],
    "priceCategory": [ { "value": "UNDER_50", "label": "Less than 50" }, { "value": "FROM_50_TO_100", "label": "50–100" }, { "value": "FROM_100_TO_150", "label": "100–150" } ],
    "circularUsage": [ { "value": "REUSE", "label": "Reuse" }, { "value": "EXPORT", "label": "Export" }, { "value": "RECYCLE", "label": "Recycle" } ]
  }
}
```

Sizes: 4 categories, 73 brands, 22 types, 10 sizes, 5 seasons, 79 materials, 15 colours, 11 cuts, 15 patterns,
7 trends. The arrays live in `src/catalog/catalog.constants.ts` and are the single source of truth for the DTO
validators, the database `CHECK` constraints and every label the API renders.

`priceCategory` and `circularUsage` are the **output** vocabularies (§7), returned here so the UI never hardcodes
them. `sortOptions` is absent on purpose: the implemented `sort` values are documented in §5.1.

---

## 5. Catalog — `products` (collection)

### 5.1 `GET /products` **[IMPLEMENTED]**

Screens: SCR-06, SCR-07 and the landing-page teaser (SCR-01). Requires an access token (OQ-01 resolved: the catalog
is member-only).

This is **discovery**, not the caller's own shelf: the query is platform-wide and is never narrowed by `ownerId`. A
caller sees every seller's listings, and `isOwner` tells the UI which cards it may act on. The personal feed is §5.2.

**Query parameters**

| Param | Type | Default | Notes |
| --- | --- | --- | --- |
| `q` | string | — | ≤100 chars; case-insensitive over `name`, `brand`, `type`, `material` |
| `category` | string[] | — | dataset values; repeated or comma separated |
| `type` | string[] | — | dataset values |
| `size` | string[] | — | dataset values |
| `brand` | string[] | — | dataset values |
| `condition` | int[] | — | `1..5` |
| `sort` | enum | `recommended` | `recommended` or `newest` (identical ordering today, §16.5) |
| `page` | int | `1` | 1-based |
| `pageSize` | int | `12` | clamped to 24 |

`minPrice`/`maxPrice` are not exposed: the design hides the price filter (OQ-14) and no price column exists.

**200**

```json
{
  "data": [
    {
      "id": "…",
      "name": "Vintage denim jacket",
      "coverImageUrl": "https://res.cloudinary.com/…/jacket.jpg",
      "imageCount": 3,
      "attributes": {
        "cut": ["Regular", "C-Collar"], "stains": "No Stains", "smell": "No Smell", "season": "All",
        "condition": 4, "pattern": "No Pattern", "material": "100% Cotton", "pilling": 5,
        "size": "M", "holes": "No Holes", "colors": ["Black", "White"], "trend": "Denim",
        "category": "Ladies", "brand": "H&M", "type": "Jacket", "styleHoles": false
      },
      "seller": { "id": "…", "fullName": "Nour Ahmed", "displayName": "Nour A.", "profileImageUrl": null, "city": "Cairo" },
      "isOwner": false,
      "latestEvaluation": {
        "priceCategory": "FROM_50_TO_100", "priceCategoryLabel": "50–100",
        "usageOutcome": "REUSE", "usageOutcomeLabel": "Reuse",
        "evaluatedAt": "2026-12-07T09:12:44.000Z", "isStale": false
      },
      "createdAt": "2026-12-07T08:40:00.000Z",
      "updatedAt": "2026-12-07T08:40:00.000Z"
    }
  ],
  "meta": {
    "page": 1, "pageSize": 12, "total": 1, "totalPages": 1,
    "appliedFilters": { "q": null, "category": ["Ladies"], "type": [], "size": [], "brand": [], "condition": [], "sort": "recommended" }
  }
}
```

**Rules**

- Empty result → `200`, `data: []`, `total: 0`. Never `404`, never `204`.
- Unknown facet value → `400 VALIDATION_FAILED` with `details[]`.
- Values inside one facet are OR-ed; different facets are AND-ed.
- `attributes` is the 16-key model-input projection; `name` and the photos are listing metadata and never appear
  inside it.
- `latestEvaluation` is the saved evaluation for that product, or `null`. `isStale: true` means the product was edited
  after it was saved (§7.5).
- `isOwner` lets the UI suppress owner actions; `seller.displayName` is first name + surname initial (`Nour A.`).
- Ordering is total: every sort resolves to `createdAt desc, id desc`, so a page boundary can never repeat or skip a row
  when two listings share a timestamp.
- `q` is matched literally: `%` and `_` are escaped before the query reaches the database, so searching `50%` looks for
  that string and not "anything followed by anything".

### 5.2 `GET /users/me/products` **[IMPLEMENTED]**

The "My products" screen. Same envelope and pagination as §5.1, scoped to the caller. It accepts `q` (over `name`,
`brand`, `type`), `sort` (default `newest`), `page` and `pageSize` only: the screen has no facet chips, so the catalog
facets of §5.1 are not part of this contract and `meta.appliedFilters` echoes just `q` and `sort`.

This is the opposite surface to §5.1: a management feed that only ever contains the caller's rows. The two share the
card payload, never the ownership predicate — discovery has none, this one is `ownerId = caller`.

---

## 6. Products — `products` (single resource)

### 6.1 `POST /products` **[IMPLEMENTED]**

Screens: SCR-11 → SCR-14.

The 3-step wizard is a **single** request. Because a product must exist with at least one image (SCR-15) and the
catalog cards need it immediately (SCR-14), creation is atomic: attributes and images travel together.

**Content type:** `multipart/form-data`

| Part | Type | Content |
| --- | --- | --- |
| `payload` | text | JSON string of the fields below |
| `images` | file[] | 1–6 files, JPG/PNG/WebP, ≤10 MB each, first = cover |

**`payload`**

```json
{
  "name": "Vintage denim jacket",
  "category": "Ladies",
  "brand": "H&M",
  "type": "Jacket",
  "size": "M",
  "season": "All",
  "material": "100% Cotton",
  "colors": ["Black", "White"],
  "cut": ["Regular", "C-Collar"],
  "pattern": "No Pattern",
  "trend": "Denim",
  "styleHoles": false,
  "condition": 4,
  "stains": "No Stains",
  "smell": "No Smell",
  "pilling": 5,
  "holes": "No Holes"
}
```

`name` is listing metadata. The other 16 keys are the model inputs: every value must be one returned by
`GET /catalog/options`; `colors` and `cut` are non-empty string arrays (never comma-joined strings), `condition` and
`pilling` are integers 1–5, `styleHoles` is a boolean.

**201**

```json
{
  "data": {
    "id": "…",
    "name": "Vintage denim jacket",
    "coverImageUrl": "https://res.cloudinary.com/…/jacket.jpg",
    "imageCount": 1,
    "attributes": { "cut": ["Regular", "C-Collar"], "stains": "No Stains", "…": "16 keys" },
    "seller": { "id": "…", "fullName": "Nour Ahmed", "displayName": "Nour A.", "profileImageUrl": null, "city": "Cairo" },
    "isOwner": true,
    "latestEvaluation": null,
    "attributeLabels": { "cut": "Regular, C-Collar", "condition": "4", "styleHoles": "No", "…": "16 labels" },
    "images": [ { "id": "…", "url": "https://…", "sortOrder": 0 } ],
    "createdAt": "2026-12-07T08:40:00.000Z",
    "updatedAt": "2026-12-07T08:40:00.000Z"
  }
}
```

**Errors**

| Code | HTTP | Condition |
| --- | --- | --- |
| `VALIDATION_FAILED` | 400 | unknown dataset value, `condition`/`pilling` outside 1–5, empty `colors`/`cut`, non-boolean `styleHoles`, malformed `payload` JSON |
| `BAD_REQUEST` | 400 | a field the caller may not set (`ownerId`, images in the payload) |
| `PRODUCT_IMAGE_REQUIRED` | 400 | zero photos attached |
| `IMAGE_LIMIT_REACHED` | 400 | more than 6 photos |
| `FILE_TOO_LARGE` | 413 | a photo exceeds 10 MB |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | the bytes are not JPG/PNG/WebP (magic-byte check, not the declared type) |
| `IMAGE_STORAGE_NOT_CONFIGURED` | 503 | Cloudinary credentials are absent |
| `UPLOAD_FAILED` | 502 | Cloudinary rejected the upload |

**Rules**

- The owner comes from the token; `ownerId` inside `payload` is rejected, never silently ignored.
- Photos are uploaded first; if the row insert fails the uploaded assets are deleted again, so a failed create leaves
  no orphans and a product never exists without a cover.
- The product is published immediately (no draft/approval state, OQ-23).
- A photo upload that Cloudinary rejects answers `502`, never a fake success (§16.5).

### 6.2 `GET /products/:id` **[IMPLEMENTED]**

Screens: SCR-08, and the review step of the wizard.

Returns the §5.1 shape plus `attributeLabels` and the full ordered `images` array. Any member may read any product;
`isOwner` decides which actions the UI shows. Unknown id → `404 PRODUCT_NOT_FOUND`.

`attributeLabels` renders the same 16 values for the review screen (`"Yes"/"No"`, `"4"`, lists joined with `", "`).

### 6.3 `PATCH /products/:id` **[IMPLEMENTED]**

Screens: SCR-16 (no image control — OQ-25).

**Request** — any non-empty subset of the create fields:

```json
{ "name": "Vintage denim jacket", "condition": 3, "stains": "Minor Stains" }
```

**200** → same shape as `GET /products/:id`.

**Errors:** `403 FORBIDDEN` (not owner), `404 PRODUCT_NOT_FOUND`, `400 VALIDATION_FAILED` (empty body, `null` for any
attribute, unknown dataset value, `ownerId`).

**Rules**

- Only the keys that were sent are written.
- Editing does **not** delete the saved evaluation. The response reports `latestEvaluation.isStale: true` when the
  stored snapshot no longer matches the product (OQ-16).
- `createdAt` is immutable; `updatedAt` is bumped.
- Updating never calls the models: product management works while the inference service is down.

### 6.4 `DELETE /products/:id` **[IMPLEMENTED]**

Screens: SCR-10. **204** on success, **403** not owner, **404** unknown id.

The confirmation dialog is client-side. The delete cascades to `product_images` and `evaluations` (so the product
also leaves the prediction history and the dashboard counts), and the Cloudinary assets are removed best-effort: a
failed CDN call is logged but never makes the product undeletable.

### 6.5 Image management endpoints — **[DEFERRED]**

`POST /products/:id/images`, `DELETE /products/:id/images/:imageId` and `PATCH /products/:id/images/order` were
designed but are not implemented: the approved scope covers adding photos with the listing only. `PATCH` therefore
has no image control, matching SCR-16. Adding them later does not change the shapes above.

---

## 7. Machine learning boundary — `predictions` and `evaluations` **[IMPLEMENTED]**

All prediction endpoints are **synchronous** and owner-only. The frontend shows a blocking spinner (SCR-18: "No
result is shown until the models respond").

Common response fragment:

```json
{
  "productId": "…",
  "generatedAt": "2026-12-07T09:31:02.140Z",
  "attributes": { "cut": ["Regular"], "stains": "No Stains", "…": "16 keys" }
}
```

### 7.1 `POST /products/:id/predictions/price` **[IMPLEMENTED]**

Screens: SCR-19. No request body: the product row is the input.

**200**

```json
{
  "data": {
    "productId": "…",
    "generatedAt": "2026-12-07T09:31:02.140Z",
    "attributes": { "…": "16 keys" },
    "price": {
      "priceCategory": "FROM_50_TO_100",
      "priceCategoryLabel": "50–100",
      "probabilities": [
        { "value": "UNDER_50", "label": "Less than 50", "probability": 0.31 },
        { "value": "FROM_50_TO_100", "label": "50–100", "probability": 0.43 },
        { "value": "FROM_100_TO_150", "label": "100–150", "probability": 0.26 }
      ]
    }
  }
}
```

`probabilities` is always the three classes in catalogue order, so the segmented control never hardcodes them. They
are the model's own numbers, rounded to four decimals — never synthesised.

**Errors**

| Code | HTTP | Condition |
| --- | --- | --- |
| `FORBIDDEN` | 403 | caller is not the owner |
| `PRODUCT_NOT_FOUND` | 404 | unknown product |
| `PRODUCT_ATTRIBUTES_INCOMPLETE` | 422 | one of the 16 attributes is missing or outside its domain; the models are not called |
| `ML_UNAVAILABLE` | 502 | transport failure or a non-2xx answer |
| `ML_INVALID_RESPONSE` | 502 | a label outside `UNDER_50 / FROM_50_TO_100 / FROM_100_TO_150`, or unparseable JSON |
| `ML_TIMEOUT` | 504 | exceeded `ML_TIMEOUT_MS` |

**Persistence:** none. The approved scope has no `predictions` audit table; only saved evaluations are stored (§16.5).

### 7.2 `POST /products/:id/predictions/usage` **[IMPLEMENTED]**

Screens: SCR-20. Same envelope, replacing `price` with:

```json
{
  "usage": {
    "usageOutcome": "REUSE",
    "usageOutcomeLabel": "Reuse",
    "probabilities": [
      { "value": "REUSE", "label": "Reuse", "probability": 0.9033 },
      { "value": "EXPORT", "label": "Export", "probability": 0.0367 },
      { "value": "RECYCLE", "label": "Recycle", "probability": 0.06 }
    ]
  }
}
```

`usageOutcome` is a **single** value ("The model returns one outcome per item", SCR-20).

### 7.3 `POST /products/:id/predictions` **[IMPLEMENTED]**

Screens: SCR-17 ("Evaluate Both"), SCR-21.

**200** — the §7.1 and §7.2 blocks side by side under one `generatedAt`:

```json
{
  "data": {
    "productId": "…",
    "generatedAt": "2026-12-07T09:31:02.140Z",
    "attributes": { "…": "16 keys" },
    "price": { "priceCategory": "FROM_50_TO_100", "priceCategoryLabel": "50–100", "probabilities": ["…"] },
    "usage": { "usageOutcome": "REUSE", "usageOutcomeLabel": "Reuse", "probabilities": ["…"] }
  }
}
```

**Rules**

- The two results are independent; nothing is averaged, derived or inferred.
- Partial failure: if one model succeeds and the other fails, the response is `502 ML_PARTIAL_FAILURE` with
  `details: [{ "field": "usage", "message": "ML_UNAVAILABLE: the usage model did not return a usable result" }]` and
  no result body at all. Returning the successful half would require a UI state that does not exist (OQ-27).
- If both models fail, the precise code of the first failure is returned instead of a generic one.

### 7.4 `POST /products/:id/evaluations` **[IMPLEMENTED]**

Screens: SCR-21 (Save Evaluation), SCR-22, SCR-05.

**Request:** no body. The labels the client saw are not trusted: the endpoint re-runs both models against the product
**as it is now**, then upserts the single evaluation row for that product. The product may have been edited between
the prediction screens and the save, and a stored result that paired new attributes with old labels would corrupt the
history and the dashboard counts.

**201**

```json
{
  "data": {
    "id": "…",
    "product": { "id": "…", "name": "Vintage denim jacket", "thumbnailUrl": "https://…" },
    "priceCategory": "FROM_50_TO_100",
    "priceCategoryLabel": "50–100",
    "usageOutcome": "REUSE",
    "usageOutcomeLabel": "Reuse",
    "attributeSnapshot": { "…": "the 16 values that were classified" },
    "attributeLabels": { "…": "the same 16, rendered" },
    "evaluatedAt": "2026-12-07T09:32:00.000Z",
    "isStale": false,
    "createdAt": "2026-12-07T09:32:00.000Z",
    "updatedAt": "2026-12-07T09:32:00.000Z"
  }
}
```

**Rules**

- Upsert on `product_id`: saving twice replaces the row and refreshes `evaluatedAt`, so SCR-05's arithmetic
  (evaluated products = sum of both breakdowns) stays valid (OQ-16).
- Owner-only: `404 PRODUCT_NOT_FOUND`, `403 FORBIDDEN`. Model failures follow §7.1's table; nothing is written when
  the models fail.
- `attributeSnapshot` is stored as `jsonb`; `isStale` is computed on read, so history is never rewritten.

### 7.5 `GET /evaluations` **[IMPLEMENTED]**

Screens: SCR-22. This is the endpoint behind the UI route titled **"Prediction history"**. The API noun is
`evaluations` because a row is a saved evaluation, not a raw prediction; the UI label is a presentation concern.

**Query:** `q` (product name, ≤100 chars), `priceCategory`, `usage` (repeatable or comma separated), `sort`
(`evaluated_desc` default, `evaluated_asc`), `page`, `pageSize` (default 10, max 24). "All" is expressed by omitting
the parameter, never by sending `All`.

**200**

```json
{
  "data": [
    {
      "id": "…",
      "product": { "id": "…", "name": "Vintage denim jacket", "thumbnailUrl": "https://…" },
      "priceCategory": "FROM_50_TO_100",
      "priceCategoryLabel": "50–100",
      "usageOutcome": "REUSE",
      "usageOutcomeLabel": "Reuse",
      "evaluatedAt": "2026-12-07T09:32:00.000Z",
      "isStale": false
    }
  ],
  "meta": {
    "page": 1, "pageSize": 10, "total": 1, "totalPages": 1,
    "appliedFilters": { "q": null, "priceCategory": [], "usage": [], "sort": "evaluated_desc" }
  }
}
```

Callers only ever see their own evaluations. No matches → `200` with `total: 0`. Unknown filter values →
`400 VALIDATION_FAILED`.

### 7.6 `GET /evaluations/:id` **[IMPLEMENTED]**

Screens: SCR-22 ("View Details") → SCR-21 rendering.

Returns the same shape as §7.4's response, including `attributeSnapshot` and `attributeLabels`, so the summary screen
can be re-rendered from history without re-running the models.

Another member's evaluation answers `404 EVALUATION_NOT_FOUND`, exactly like an unknown id: the endpoint must not
reveal which products other members have evaluated.

### 7.7 External inference contract

Documented separately so nobody has to read the NestJS code to integrate the models.

| Topic | Value |
| --- | --- |
| Base URL | `ML_API_BASE_URL`, default `https://rahma-hosam-revaluate-api.hf.space` (trailing slashes stripped) |
| Price path | `POST {base}/predict/price` |
| Usage path | `POST {base}/predict/usage` |
| Auth | none today; no invented header is sent |
| Content type | `application/json` request *and* response |
| Timeout | `ML_TIMEOUT_MS` (default 20 s, accepted range 1–120 s) → `504 ML_TIMEOUT` |

**Request body** — exactly these 16 keys, no metadata:

```json
{
  "cut": ["Regular", "C-Collar"],
  "stains": "No Stains",
  "smell": "No Smell",
  "season": "All",
  "condition": 4,
  "pattern": "No Pattern",
  "material": "100% Cotton",
  "pilling": 5,
  "size": "M",
  "holes": "No Holes",
  "colors": ["Black", "White"],
  "trend": "Denim",
  "category": "Ladies",
  "brand": "H&M",
  "type": "Jacket",
  "styleholes": false
}
```

Note the model's spelling: **`styleholes`**, all lowercase, while the API and the database use `styleHoles`.

**Responses captured from the deployed service (2026-12-07)**

```json
POST /predict/price  →  200
{ "predicted_price_range": "50-100", "probabilities": { "100-150": 0.26, "50-100": 0.43, "<50": 0.31 } }

POST /predict/usage  →  200
{ "predicted_usage": "Reuse", "probabilities": { "Export": 0.0367, "Recycle": 0.06, "Reuse": 0.9033 } }
```

**Mapping**

| Upstream | API code | Label |
| --- | --- | --- |
| `predicted_price_range: "<50"` | `UNDER_50` | `Less than 50` |
| `predicted_price_range: "50-100"` | `FROM_50_TO_100` | `50–100` |
| `predicted_price_range: "100-150"` | `FROM_100_TO_150` | `100–150` |
| `predicted_usage: "Reuse"` | `REUSE` | `Reuse` |
| `predicted_usage: "Export"` | `EXPORT` | `Export` |
| `predicted_usage: "Recycle"` | `RECYCLE` | `Recycle` |

`predicted_usage` is matched case-insensitively; probability keys are read with their upstream capitalisation.
Anything outside these values is a contract change and answers `ML_INVALID_RESPONSE` rather than a guess.

---

## 8. Dashboard — `dashboard`

### 8.1 `GET /dashboard/summary` **[IMPLEMENTED]**

Screens: SCR-05. Requires an access token; every figure is scoped to the caller.

**200**

```json
{
  "data": {
    "totals": {
      "products": 12,
      "evaluatedProducts": 9,
      "usagePredictions": 5,
      "exportPredictions": 2,
      "recyclePredictions": 2
    },
    "usageBreakdown": [
      { "usage": "REUSE", "label": "Reuse", "count": 5 },
      { "usage": "EXPORT", "label": "Export", "count": 2 },
      { "usage": "RECYCLE", "label": "Recycle", "count": 2 }
    ],
    "priceBreakdown": [
      { "priceCategory": "UNDER_50", "label": "Less than 50", "count": 3 },
      { "priceCategory": "FROM_50_TO_100", "label": "50–100", "count": 4 },
      { "priceCategory": "FROM_100_TO_150", "label": "100–150", "count": 2 }
    ],
    "recentProducts": [
      { "id": "…", "name": "Vintage denim jacket", "createdAt": "2026-02-10T12:00:00.000Z" }
    ],
    "recentEvaluations": [
      { "id": "…", "productName": "Vintage denim jacket", "usage": "REUSE", "usageLabel": "Reuse", "evaluatedAt": "2026-02-14T09:32:00.000Z" }
    ]
  }
}
```

**Rules**

- Every count is scoped to the caller.
- All three breakdown entries are always present, including zero counts (bars render at 0).
- Invariant to be asserted in tests: `sum(usageBreakdown.count) === sum(priceBreakdown.count) === totals.evaluatedProducts`.
- `recentProducts` / `recentEvaluations` are capped at 3, newest first (`createdAt desc, id desc` / `evaluatedAt desc, id desc`).
- Implemented with `groupBy` queries — no per-row loops. The six reads run in one `$transaction`, so the breakdowns and
  the KPI cards always describe the same instant.
- `totals.usagePredictions` / `exportPredictions` / `recyclePredictions` are read back out of `usageBreakdown`, so a KPI
  card cannot disagree with its chart.

---

## 9. Health

### 9.1 `GET /health`

**200**

```json
{ "data": { "status": "ok", "database": "up", "uptimeSeconds": 1234, "version": "0.1.0" } }
```

`503` with `status: "degraded"` when the database ping fails. No auth. Not rate limited. Excluded from Swagger auth
requirements.

---

## 10. Error code catalogue

| Code | HTTP | Meaning |
| --- | --- | --- |
| `VALIDATION_FAILED` | 400 | DTO/query validation failed; `details[]` lists fields |
| `BAD_REQUEST` | 400 | Malformed path or body the DTO layer cannot describe (bad UUID, unparseable `payload`) |
| `UNAUTHENTICATED` | 401 | Missing/expired/invalid access token |
| `INVALID_CREDENTIALS` | 401 | Wrong email or password (single message for both) |
| `INVALID_REFRESH_TOKEN` | 401 | Unknown, expired, revoked or reused refresh token |
| `RESET_TOKEN_INVALID` | 400 | Unknown/expired/consumed password-reset token |
| `FORBIDDEN` | 403 | Authenticated, not the owner of the resource |
| `PRODUCT_NOT_FOUND` | 404 | Unknown or deleted product |
| `EVALUATION_NOT_FOUND` | 404 | Unknown evaluation, or one owned by someone else |
| `NOT_FOUND` | 404 | Route not found |
| `EMAIL_ALREADY_REGISTERED` | 409 | Duplicate email |
| `FILE_TOO_LARGE` | 413 | Upload exceeds the size limit |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Upload bytes are not JPG/PNG/WebP (checked by magic bytes) |
| `PRODUCT_IMAGE_REQUIRED` | 400 | No photo was attached at creation |
| `IMAGE_LIMIT_REACHED` | 400 | More than six photos |
| `PRODUCT_ATTRIBUTES_INCOMPLETE` | 422 | One or more of the 16 inputs missing; no outbound call |
| `RATE_LIMITED` | 429 | Too many attempts |
| `ML_UNAVAILABLE` | 502 | ML layer unreachable, non-2xx, or transport failure |
| `ML_INVALID_RESPONSE` | 502 | Unparseable body or a label outside the closed vocabulary |
| `ML_PARTIAL_FAILURE` | 502 | One of the two models failed during "Evaluate Both" |
| `UPLOAD_FAILED` | 502 | The image host rejected the upload (assets are discarded) |
| `ML_TIMEOUT` | 504 | ML call exceeded `ML_TIMEOUT_MS` |
| `INTERNAL_ERROR` | 500 | Unhandled server error (details never leaked) |
| `IMAGE_STORAGE_NOT_CONFIGURED` | 503 | Cloudinary credentials are absent; uploads are refused, not faked |
| `MAIL_DELIVERY_NOT_CONFIGURED` | 503 | SMTP is absent and the environment is production |
| `SERVICE_UNAVAILABLE` | 503 | Health check could not reach the database |

`LAST_IMAGE_REMOVAL_FORBIDDEN` belongs to the deferred image endpoints (§6.5) and does not exist in the codebase yet.

Every error body includes `requestId`, which is also returned in the `X-Request-Id` header, so a frontend report maps
to a server log line.

---

## 11. Rate limiting (MVP defaults)

| Scope | Limit |
| --- | --- |
| `POST /auth/login` | 10 attempts / 15 min per email+IP |
| `POST /auth/register` | 5 / hour per IP |
| `POST /auth/forgot-password` | 3 / hour per email, 10 / hour per IP |
| Prediction endpoints | 30 / hour per user (protects the ML service) |
| Everything else | none in MVP |

Values live in configuration; they are starting points for discussion, not requirements from the UI.

---

## 12. ML integration boundary

### 12.1 Principle

The API contract in this document is **backend-owned and stable**; the upstream model contract is documented in §7.7.

Two things cross the boundary:

1. **Inbound to the ML layer:** the 16 attribute values exactly as the dataset spells them (`"No Stains"`,
   `"100% Cotton"`, `["Black","White"]`, `styleholes`) — no tokens, no one-hot encoding, no comma-joined lists.
2. **Outbound from the ML layer:** one label from a closed vocabulary — `UNDER_50 | FROM_50_TO_100 |
   FROM_100_TO_150`, or `REUSE | EXPORT | RECYCLE` — plus the model's own class probabilities.

The API stores and returns **codes**, not upstream labels, and renders human labels from `src/catalog/catalog.constants.ts`.
That keeps the en dash (`50–100`) and the wording under application control while the model keeps its own spelling.

### 12.2 Module layout

| File | Responsibility |
| --- | --- |
| `machine-learning.service.ts` | The only HTTP client: URL, timeout, status handling, JSON parsing, `ML_*` error mapping, combined call |
| `product-to-ml.mapper.ts` | `Product` → 16-field payload under the upstream field names; refuses an incomplete product with `422` |
| `prediction.mapper.ts` | Upstream response → API codes/labels/probabilities; rejects anything outside the vocabulary |
| `predictions.service.ts` | Ownership (`ProductsService.requireOwned`) + one model call per endpoint |
| `evaluations.service.ts` | Save (re-runs both models, upsert), history with filters, private detail |
| `predictions.controller.ts`, `evaluations.controller.ts` | Thin HTTP layer with Swagger decorators |

There is no mock provider and no `ML_PROVIDER` switch: the deployed service is reachable, and the alternative was a
second code path that could drift from the real contract. Tests use the real service plus a stubbed `fetch` for the
failure paths (§12.4).

### 12.3 Failure policy

| Situation | API behaviour | Persisted |
| --- | --- | --- |
| Attribute missing or outside its domain | `422 PRODUCT_ATTRIBUTES_INCOMPLETE`, no outbound call | nothing |
| ML unreachable / non-2xx | `502 ML_UNAVAILABLE` | nothing |
| Timeout (`ML_TIMEOUT_MS`) | `504 ML_TIMEOUT` | nothing |
| Label outside the vocabulary / unparseable body | `502 ML_INVALID_RESPONSE` | nothing |
| Both-mode, one fails | `502 ML_PARTIAL_FAILURE` with the failing model in `details` | nothing |
| Both-mode, both fail | the first failure's precise code | nothing |
| Model answers | `200` (or `201` when saving) | evaluations only, when saved |

No retry inside the request path: the UI offers a manual retry, and an automatic retry would multiply the load on a
free inference Space. Nothing is fabricated to fill a gap.

### 12.4 Test strategy (honest split)

- **Unit** (`machine-learning.service.spec.ts`): `fetch` is replaced with a spy, so `ML_UNAVAILABLE`, `ML_TIMEOUT`,
  `ML_INVALID_RESPONSE`, `ML_PARTIAL_FAILURE`, URL composition and payload shape are asserted deterministically.
- **End-to-end** (`test/machine-learning.e2e-spec.ts`): most cases stub `fetch` the same way, but a dedicated
  `real inference service (network)` group calls the **deployed** Space through the full HTTP stack and asserts the
  codes returned. Set `SKIP_REAL_ML=true` to skip only that group (offline machines), and treat a skip as "not
  verified", never as a pass.

---

## 13. Environment variables

Names only — values are never committed (`AGENTS.md` §7). `.env.example` lists all of them.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV`, `PORT`, `API_PREFIX` | runtime mode, HTTP port, global prefix (default `api/v1`) |
| `DATABASE_URL` | pooled PostgreSQL/Neon connection string used by Prisma 7 through `@prisma/adapter-pg` |
| `SHADOW_DATABASE_URL` | optional shadow database for `prisma migrate dev` |
| `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN` | access-token signing and lifetime (15 minutes by default) |
| `REFRESH_TOKEN_TTL_DAYS`, `REFRESH_REMEMBER_ME_TTL_DAYS` | refresh lifetimes: 7 days, or 30 when `rememberMe` is set |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES`, `PASSWORD_RESET_URL` | reset lifetime and the frontend page that consumes the token |
| `BCRYPT_ROUNDS` | hashing cost (12) |
| `CORS_ORIGIN` | comma separated allowed origins |
| `THROTTLE_TTL_MS`, `THROTTLE_LIMIT` | default rate-limit window and allowance |
| `LOGIN_THROTTLE_*`, `REGISTER_THROTTLE_*`, `FORGOT_PASSWORD_THROTTLE_*` | per-route overrides; `*` is `_LIMIT` or `_TTL_MS` |
| `UPLOAD_AVATAR_MAX_BYTES` | avatar size ceiling (5 MB) |
| `UPLOAD_PRODUCT_IMAGE_MAX_BYTES` | product-photo ceiling (10 MB) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER` | image hosting; empty credentials leave the app running with uploads disabled (503) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | reset-mail delivery; left empty in development |
| `SWAGGER_ENABLED` | expose Swagger outside development |
| `ML_API_BASE_URL` | inference base URL; the paths are fixed at `/predict/price` and `/predict/usage` |
| `ML_TIMEOUT_MS` | per-call timeout, 1000–120000 ms (default 20000) |

Refresh tokens are opaque random strings stored as SHA-256 hashes, so there is no `JWT_REFRESH_SECRET`: nothing
about them can be forged, and a leaked database row cannot be replayed.

---

## 14. Postman deliverable

`AGENTS.md` §6 requires documented requests per endpoint. Everything implemented ships in
`postman/collections/smart-thrift-store-api.json` with the environment template
`postman/environments/development.example.json`. Login writes `accessToken` and `refreshToken` back into the
environment, register writes `userId`, product creation writes `productId`, the disposable copy writes
`disposableProductId` and an evaluation save writes `evaluationId`, so nothing has to be copied by hand.

```
Smart Thrift Store API (collection)
├── 00 - Foundation      health
├── 01 - Authentication  register · login · refresh · logout · forgot · reset
├── 02 - Profile         me · update me · avatar (upload/remove)
├── 03 - Catalog         options · browse (filters) · empty result · unknown facet
├── 04 - Products        create (multipart) · no photo · detail · my products · update · null attribute · delete
├── 05 - Predictions     price · usage · both · unknown product · save evaluation
├── 06 - History         list · filters · invalid filter · detail · unknown id (404)
└── 07 - Dashboard       summary · unauthenticated (401)
```

Each request documents its success path and at least one failure path in its description, and its test script
asserts the contract of this document. The external inference calls are documented separately in §7.7 rather than as
their own collection: they are not part of this API's surface, and sending them by hand needs the exact dataset
values.

---

## 15. Open questions that change this contract

| OQ | Status | Effect on the API |
| --- | --- | --- |
| OQ-01 | resolved | catalog and product detail require an access token |
| OQ-04 | open | adds favourites endpoints and `isFavorited` semantics |
| OQ-12 | open | adds seller rating fields |
| OQ-14 | resolved | no `minPrice`/`maxPrice`: the design hides the filter |
| OQ-16 | resolved | one current evaluation per product (upsert); `isStale` instead of appending |
| OQ-17 | resolved for MVP | no `listingPrice`/`description`/measurements in the payload |
| OQ-21 | resolved | delete confirmation is client-side only |
| OQ-22 | resolved for MVP | hard delete with cascade; no `deletedAt` |
| OQ-26/27 | resolved | 20 s default timeout; partial failure answers `502 ML_PARTIAL_FAILURE` |
| OQ-34 | resolved | `q` matches name, brand, type, material (catalog) and name, brand, type (my products) |
| OQ-35 | resolved | the catalog lists every member's products; `isOwner` marks the caller's |
| OQ-36 | open | `sort=recommended` currently equals `newest`; no ranking signal exists |

---

## 16. Implementation status — F-00 to F-23

### 16.1 Endpoints that exist

| Method | Path | Success | Notes |
| --- | --- | --- | --- |
| `GET` | `/health` | `200` | `503 SERVICE_UNAVAILABLE` when `SELECT 1` fails |
| `POST` | `/auth/register` | `201` | creates the account only, returns `user`; sign in for a session |
| `POST` | `/auth/login` | `200` | `rememberMe` selects the refresh lifetime |
| `POST` | `/auth/refresh` | `200` | issues a new access token; the refresh token is unchanged |
| `POST` | `/auth/logout` | `200` | public, revokes the presented session, idempotent |
| `POST` | `/auth/forgot-password` | `202` | identical body for known and unknown addresses |
| `POST` | `/auth/reset-password` | `204` | consumes the token, revokes all sessions |
| `GET` | `/users/me` | `200` | own profile only |
| `PATCH` | `/users/me` | `200` | `fullName`, `email`, `city`; unknown fields rejected |
| `POST` | `/users/me/avatar` | `201` | multipart `file`, JPEG/PNG/WebP via magic bytes |
| `DELETE` | `/users/me/avatar` | `200` | also a no-op when no image is set |
| `GET` | `/users/me/products` | `200` | own listings, filters + pagination |
| `GET` | `/catalog/options` | `200` | public, cacheable, 18 vocabularies |
| `GET` | `/products` | `200` | catalog with filters and pagination |
| `POST` | `/products` | `201` | multipart `payload` + 1–6 `images` |
| `GET` | `/products/:id` | `200` | attributes, labels, images, seller, `isOwner` |
| `PATCH` | `/products/:id` | `200` | owner-only, partial update, never nulls an attribute |
| `DELETE` | `/products/:id` | `204` | owner-only, cascades rows, deletes assets best-effort |
| `POST` | `/products/:id/predictions/price` | `200` | synchronous, owner-only, not persisted |
| `POST` | `/products/:id/predictions/usage` | `200` | synchronous, owner-only, not persisted |
| `POST` | `/products/:id/predictions` | `200` | both models; `502 ML_PARTIAL_FAILURE` on a half-answer |
| `POST` | `/products/:id/evaluations` | `201` | re-runs both models, upserts the product's evaluation |
| `GET` | `/evaluations` | `200` | own history with filters + pagination |
| `GET` | `/evaluations/:id` | `200` | snapshot + labels; foreign ids answer `404` |
| `GET` | `/dashboard/summary` | `200` | KPIs, zero-filled breakdowns and the 3 + 3 recent lists (§8) |

Not implemented: the image-management endpoints (§6.5).

### 16.2 Error codes

`VALIDATION_FAILED`, `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`,
`EMAIL_ALREADY_REGISTERED`, `INVALID_CREDENTIALS`, `INVALID_REFRESH_TOKEN`, `RESET_TOKEN_INVALID`, `RATE_LIMITED`,
`UNSUPPORTED_MEDIA_TYPE`, `FILE_TOO_LARGE`, `UPLOAD_FAILED`, `IMAGE_STORAGE_NOT_CONFIGURED`,
`MAIL_DELIVERY_NOT_CONFIGURED`, `SERVICE_UNAVAILABLE`, `PRODUCT_NOT_FOUND`, `PRODUCT_IMAGE_REQUIRED`,
`IMAGE_LIMIT_REACHED`, `PRODUCT_ATTRIBUTES_INCOMPLETE`, `EVALUATION_NOT_FOUND`, `ML_UNAVAILABLE`, `ML_TIMEOUT`,
`ML_INVALID_RESPONSE`, `ML_PARTIAL_FAILURE`, `INTERNAL_ERROR`.

### 16.3 Where the code lives

| Module | Path | Responsibility |
| --- | --- | --- |
| Configuration | `src/config` | typed `APP_CONFIG` provider + fail-fast environment validation |
| Common | `src/common` | envelope interceptor, exception filter, guards, decorators, upload/query utils |
| Prisma | `src/prisma` | `PrismaService` on `@prisma/adapter-pg`, `$connect` on boot |
| Health | `src/health` | liveness probe with a real database round-trip |
| Auth | `src/auth` | register, login, refresh, logout, password reset, throttling |
| Users | `src/users` | profile read/update, avatar upload/removal |
| Catalog | `src/catalog` | the 18 dataset vocabularies and `GET /catalog/options` |
| Products | `src/products` | CRUD, ownership, images, catalog and "my products" queries |
| Machine learning | `src/machine-learning` | external client, mappers, predictions, saved evaluations |
| Dashboard | `src/dashboard` | one aggregate query path for the KPIs, breakdowns and recent lists |
| Cloudinary | `src/cloudinary` | reusable upload/delete wrapper, lazy client |
| Mail | `src/mail` | SMTP transport or a logged development fallback |

### 16.4 Verification

| Suite | Command | Result |
| --- | --- | --- |
| Compile | `npx tsc --noEmit` | passes |
| Unit | `npx jest` | 16 suites, 131 tests, all pass |
| End-to-end | `npx jest --config test/jest-e2e.json` with `TEST_DATABASE_URL` set | 7 suites, 121 tests: 118 pass, 3 pre-existing failures unrelated to these features (§16.6) |
| Real inference | `test/machine-learning.e2e-spec.ts` → `real inference service (network)` | passes against the deployed Space: price `50-100`, usage `Reuse` |

The e2e suites boot the real `AppModule` (guards, pipe, filter, interceptor) against a disposable PostgreSQL
instance with the migrations applied; they skip when `TEST_DATABASE_URL` is absent. Only Cloudinary is replaced.

### 16.5 Recorded deviations from this document

1. **Wire values are dataset labels**, not tokens: `"Ladies"`, `"100% Cotton"`, `["Black","White"]`. The database
   stores the same strings, so no translation layer can drift; closed sets are additionally enforced by `CHECK`
   constraints.
2. **No `listingPrice`, `description`, measurements or currency.** The 16 inputs plus `name` and photos are the
   listing; a price would be a seller-entered number with no screen to enter it (OQ-17).
3. **One `Evaluation` row per product, no `predictions` audit table.** Raw predictions are not stored; only Save
   Evaluation persists, and it re-runs the models so the snapshot and the labels always describe the same garment.
4. **`PRODUCT_IMAGE_REQUIRED` and `IMAGE_LIMIT_REACHED` answer `400`**, not `422`: they are request-shape problems,
   and the transport ceiling sits above the business limit so the error can name the real limit.
5. **`sort=recommended` equals `newest`.** There is no popularity or relevance signal; pretending otherwise would be
   a lie in the catalog.
6. **Probabilities are returned** (`probabilities[]` in catalogue order) in addition to the predicted code. They are
   the model's numbers rounded to four decimals, never synthesised, and they let the UI show confidence honestly.
7. **Image-management endpoints are deferred** (§6.5); `PATCH /products/:id` has no image control, matching SCR-16.
8. **`@nestjs/config` is not used**: the only release compatible with Nest 11 in this registry is ESM-only, so the
   project owns a small typed configuration provider with the same immutable-object shape.
9. **Logout is public**, `PATCH /users/me` rejects unknown fields, and the reset body uses `password` +
   `confirmPassword` — as recorded in earlier revisions of this document.

### 16.6 Still open

- 3 failing assertions in `test/auth.e2e-spec.ts` and `test/users.e2e-spec.ts` expect `country: "Egypt"`, while the
  schema, DTO and implementation have no `country` write path (the column stays `null`). Pre-existing and unrelated
  to products or ML; they need a decision (add `country` to the profile DTO or drop the assertions).
- OQ-11: which mail provider and from-address production should use (the SMTP contract is in place).
- OQ-33: the avatar (5 MB) and product-photo (10 MB) ceilings come from configuration, not from UX sign-off.
- Whether the catalog should stay member-only (OQ-01) once the landing-page teaser needs anonymous access.
