# ReValuate — API Specification

REST API for the ReValuate backend. Features **F-00 to F-06** (foundation, authentication, profile) are implemented;
every other endpoint here is still a design contract for review by Rahma Elnady (frontend) and Rahma Hosam (ML
boundary). Section 16 records exactly what is live.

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
| Money | `"650.00"` (string, 2 decimals) + sibling `currency: "EGP"` — no floats in JSON |
| Pagination | `?page=1&pageSize=6`; `page` 1-based; `pageSize` default 6, clamped to 24 |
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
| `201` | resource created (register, product, image, evaluation) |
| `202` | accepted with no body of interest (forgot password) |
| `204` | destructive success with no body to return (reset password, product/image deletes) |
| `400` | malformed request, bad enum value, bad query param |
| `401` | missing/invalid/expired token, bad credentials |
| `403` | authenticated but not the owner |
| `404` | resource not found (or soft-deleted) |
| `409` | conflict (duplicate email) |
| `413` | upload exceeds 10 MB |
| `415` | unsupported upload MIME type |
| `422` | semantically incomplete (missing model attributes, no image) |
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
| `GET /products` | per OQ-01 | ✔ | ✔ |
| `GET /products/:id` | per OQ-01 | ✔ | ✔ |
| `GET /users/me`, `PATCH /users/me`, `POST /users/me/avatar` | ✘ | ✔ | ✔ |
| `GET /users/me/products` | ✘ | ✔ | ✔ |
| `POST /products` | ✘ | ✔ | ✔ |
| `PATCH/DELETE /products/:id`, image mutations | ✘ | 403 | ✔ |
| `POST /products/:id/predictions/*`, `POST /products/:id/evaluations` | ✘ | 403 | ✔ |
| `GET /evaluations`, `GET /evaluations/:id` | ✘ | own only | own only |
| `GET /dashboard/summary` | ✘ | ✔ | ✔ |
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

### 3.4 `GET /users/me/products` **[MVP]**

Screens: SCR-09. Returns only the caller's products, newest first.

**Query:** `page`, `pageSize`, optional `q`, optional `sort` (`newest` default).

**200**

```json
{
  "data": [
    {
      "id": "…",
      "name": "Vintage denim jacket",
      "coverImageUrl": "https://…",
      "brand": "OTHER",
      "brandLabel": "Other",
      "type": "JACKET",
      "typeLabel": "Jacket",
      "size": "M",
      "condition": 4,
      "conditionLabel": "Good condition",
      "listingPrice": "650.00",
      "currency": "EGP",
      "hasEvaluation": true,
      "createdAt": "2026-02-10T12:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 12, "total": 4, "totalPages": 1 }
}
```

`hasEvaluation` lets the UI distinguish "Evaluate" from "View evaluation" if it ever wants to.

---

## 4. Reference data — `catalog`

### 4.1 `GET /catalog/options` **[SUPPORT]**

Feeds every dropdown in SCR-11/SCR-12 and every facet in SCR-06. Public, cacheable
(`Cache-Control: public, max-age=3600`).

**200**

```json
{
  "data": {
    "category": [ { "value": "LADIES", "label": "Ladies" }, { "value": "MEN", "label": "Men" }, { "value": "CHILDREN", "label": "Children" }, { "value": "UNISEX", "label": "Unisex" } ],
    "brand": [ { "value": "HM", "label": "H&M" }, { "value": "LINDEX", "label": "Lindex" }, { "value": "KAPPAHL", "label": "Kappahl" }, { "value": "OTHER", "label": "Other" } ],
    "type": [ { "value": "JACKET", "label": "Jacket" }, { "value": "SHIRT", "label": "Shirt" }, { "value": "DRESS", "label": "Dress" }, { "value": "JEANS", "label": "Jeans" }, { "value": "BAG", "label": "Bag" }, { "value": "SNEAKERS", "label": "Sneakers" }, { "value": "OTHER", "label": "Other" } ],
    "size": [ { "value": "KIDS", "label": "KIDS" }, { "value": "XS", "label": "XS" }, { "value": "S", "label": "S" }, { "value": "M", "label": "M" }, { "value": "L", "label": "L" }, { "value": "XL", "label": "XL" }, { "value": "XXXL_PLUS", "label": "3XL+" }, { "value": "ONESIZE", "label": "One size" } ],
    "season": [ { "value": "ALL", "label": "All" }, { "value": "SUMMER", "label": "Summer" }, { "value": "SPRING", "label": "Spring" }, { "value": "AUTUMN", "label": "Autumn" }, { "value": "WINTER", "label": "Winter" } ],
    "material": [ { "value": "COTTON_100", "label": "100% Cotton" } ],
    "colors": [ { "value": "BLUE", "label": "Blue" } ],
    "cut": [ { "value": "REGULAR", "label": "Regular" } ],
    "pattern": [ { "value": "PLAIN", "label": "Plain" } ],
    "trend": [ { "value": "NO_TREND", "label": "No Trend" }, { "value": "DENIM", "label": "Denim" }, { "value": "SPORTS", "label": "Sports" }, { "value": "SEVENTIES", "label": "70S" }, { "value": "EIGHTIES", "label": "80S" }, { "value": "NINETIES", "label": "90S" }, { "value": "LEATHER", "label": "Leather" } ],
    "damageLevel": [ { "value": "NONE", "label": "None" }, { "value": "MINOR", "label": "Minor" }, { "value": "MAJOR", "label": "Major" } ],
    "styleHoles": [ { "value": true, "label": "Yes" }, { "value": false, "label": "No" } ],
    "conditionScale": [ { "value": 1, "label": "1" }, { "value": 2, "label": "2" }, { "value": 3, "label": "3" }, { "value": 4, "label": "4" }, { "value": 5, "label": "5" } ],
    "pillingScale": [ { "value": 1, "label": "1" }, { "value": 2, "label": "2" }, { "value": 3, "label": "3" }, { "value": 4, "label": "4" }, { "value": 5, "label": "5" } ],
    "priceCategory": [ { "value": "UNDER_50", "label": "Less than 50" }, { "value": "FROM_50_TO_100", "label": "50–100" }, { "value": "FROM_100_TO_150", "label": "100–150" } ],
    "circularUsage": [ { "value": "REUSE", "label": "Reuse" }, { "value": "EXPORT", "label": "Export" }, { "value": "RECYCLE", "label": "Recycle" } ],
    "sortOptions": [ { "value": "recommended", "label": "Recommended" }, { "value": "newest", "label": "Newest" }, { "value": "price_asc", "label": "Price: low to high" }, { "value": "price_desc", "label": "Price: high to low" } ]
  }
}
```

Truncated lists (`material`, `colors`, `cut`, `pattern`, `brand`, `type`, `size`) are the values proven by the
screenshots; the remainder comes from OQ-07 / OQ-08. The endpoint shape does not change when values are added.
`priceCategory` order is significant (the segmented control renders in this order).

---

## 5. Catalog — `products` (collection)

### 5.1 `GET /products` **[MVP]**

Screens: SCR-06, SCR-07 and the landing-page teaser (SCR-01).

**Query parameters**

| Param | Type | Default | Notes |
| --- | --- | --- | --- |
| `q` | string | — | free text, ≤100 chars; matches name (+ description/brand/type per OQ-34) |
| `category` | enum[] | — | `LADIES,MEN,CHILDREN,UNISEX` — repeated or comma-separated |
| `type` | enum[] | — | `JACKET,SHIRT,DRESS,JEANS,BAG,SNEAKERS,OTHER` |
| `size` | enum[] | — | size vocabulary |
| `brand` | enum[] | — | brand vocabulary |
| `condition` | int[] | — | `1..5` |
| `minPrice` / `maxPrice` | decimal | — | **not exposed in MVP** — the price filter is hidden in the design (OQ-14) |
| `sort` | enum | `recommended` | `recommended`, `newest`, `price_asc`, `price_desc` |
| `page` | int | `1` | 1-based |
| `pageSize` | int | `6` | clamped to 24 |
| `featured` | bool | `false` | landing-page row (OQ-06) |

**Chip mapping (implemented client-side, documented here so it is not reinvented):**

| Chip | Query sent |
| --- | --- |
| All pieces | *(no chip filter)* |
| Ladies / Men / Unisex | `category=LADIES` / `MEN` / `UNISEX` |
| Jackets / Dresses / Jeans | `type=JACKET` / `DRESS` / `JEANS` |

**200**

```json
{
  "data": [
    {
      "id": "…",
      "name": "Vintage denim jacket",
      "coverImageUrl": "https://…",
      "listingPrice": "650.00",
      "currency": "EGP",
      "size": "M",
      "sizeLabel": "M",
      "condition": 4,
      "conditionLabel": "Good condition",
      "brandLabel": "Other",
      "typeLabel": "Jacket",
      "seller": { "displayName": "Nour A.", "city": "Cairo" },
      "isFavorited": false,
      "isOwner": false
    }
  ],
  "meta": {
    "page": 1, "pageSize": 6, "total": 6, "totalPages": 1,
    "appliedFilters": { "q": null, "category": [], "type": [], "size": [], "brand": [], "condition": [], "sort": "recommended" }
  }
}
```

**Rules**

- Empty result → `200`, `data: []`, `total: 0`. Never `404`, never `204`.
- Unknown enum value in a filter → `400 VALIDATION_FAILED`.
- Multiple values inside one facet are OR-ed; different facets are AND-ed.
- `isOwner` is computed per row so the UI can suppress owner actions in the catalog.
- `seller.displayName` = first name + surname initial (`Nour Ahmed` → `Nour A.`), derived server-side so the catalog
  and detail pages stay consistent (OQ-12).
- `isFavorited` is `false` until F-26 is approved; keep the key so the client does not change later.

---

## 6. Products — `products` (single resource)

### 6.1 `POST /products` **[MVP]**

Screens: SCR-11 → SCR-14.

The 3-step wizard is a **single** request. Because a product must exist with at least one image (SCR-15) and the
card/price surfaces need it immediately (SCR-14), creation is atomic: attributes and images travel together.

**Content type:** `multipart/form-data`

| Part | Type | Content |
| --- | --- | --- |
| `payload` | text | JSON string of the fields below |
| `images` | file[] | 1–6 files, JPG/PNG/WebP, ≤10 MB each, first = cover |

**`payload`**

```json
{
  "name": "Vintage denim jacket",
  "listingPrice": "650.00",
  "currency": "EGP",
  "category": "MEN",
  "brand": "OTHER",
  "type": "JACKET",
  "size": "M",
  "season": "ALL",
  "material": "COTTON_100",
  "colors": ["BLUE"],
  "cut": "REGULAR",
  "pattern": "PLAIN",
  "trend": "DENIM",
  "styleHoles": false,
  "condition": 4,
  "stains": "NONE",
  "smell": "NONE",
  "pilling": 5,
  "holes": "NONE"
}
```

Optional in the same payload (null when absent): `description`, `chestCm`, `lengthCm`, `sleeveCm`, `fabricWeight`,
`conditionNotes` — these come from the detail screen and are pending OQ-17.

**201**

```json
{
  "data": {
    "id": "…",
    "name": "Vintage denim jacket",
    "listingPrice": "650.00",
    "currency": "EGP",
    "condition": 4,
    "conditionLabel": "Good condition",
    "images": [ { "id": "…", "url": "https://…", "sortOrder": 0 } ],
    "isOwner": true,
    "createdAt": "2026-02-14T09:31:00.000Z"
  }
}
```

**Errors**

| Code | Condition |
| --- | --- |
| `400 VALIDATION_FAILED` | unknown enum value, `condition`/`pilling` out of 1–5, name too short, malformed `payload` JSON |
| `415 UNSUPPORTED_MEDIA_TYPE` | an image is not JPG/PNG/WebP |
| `413 FILE_TOO_LARGE` | an image exceeds 10 MB |
| `422 PRODUCT_IMAGE_REQUIRED` | zero images attached |
| `422 PRODUCT_ATTRIBUTES_INCOMPLETE` | any of the 16 attributes missing (message lists every missing field) |

**Rules**

- Owner is taken from the token; `ownerId` in the body is rejected (`400`) rather than silently ignored.
- The product is **published immediately** (no draft/approval state) — SCR-14 says "is now live" (OQ-23).
- Creation is a transaction: product + images + colour rows, all or nothing.
- A JSON-only variant (`POST /products` with `application/json`) may be supported for Postman convenience, but then
  it must return `422 PRODUCT_IMAGE_REQUIRED` until images are added — document whichever path is implemented.

**Blocked field:** `listingPrice` has **no source in the design** (OQ-17). Until resolved, either the field is
supplied by the seller (recommended) or it is derived from the price category — the latter is not acceptable for
production use because the ML output is a range, not a price.

---

### 6.2 `GET /products/:id` **[MVP]**

Screens: SCR-08.

**200**

```json
{
  "data": {
    "id": "…",
    "name": "Vintage denim jacket",
    "listingPrice": "650.00",
    "currency": "EGP",
    "condition": 4,
    "conditionLabel": "Good condition",
    "conditionSource": "SELLER_ASSESSED",
    "description": "A relaxed blue denim layer with authentic character…",
    "attributes": {
      "category": "MEN", "brand": "OTHER", "type": "JACKET", "size": "M", "season": "ALL",
      "material": "COTTON_100", "colors": ["BLUE"], "cut": "REGULAR", "pattern": "PLAIN",
      "trend": "DENIM", "styleHoles": false, "condition": 4,
      "stains": "NONE", "smell": "NONE", "pilling": 5, "holes": "NONE"
    },
    "attributeLabels": {
      "category": "Men", "brand": "Other", "type": "Jacket", "size": "M", "season": "All",
      "material": "100% Cotton", "colors": ["Blue"], "cut": "Regular", "pattern": "Plain",
      "trend": "Denim", "styleHoles": "No", "condition": "4",
      "stains": "No Stains", "smell": "No Smell", "pilling": "5", "holes": "No Holes"
    },
    "fabricWeight": "Mid-weight denim",
    "measurements": { "chestCm": 104, "lengthCm": 64, "sleeveCm": 60 },
    "conditionNotes": "Minor fading at both elbows. No reported holes or missing buttons.",
    "images": [
      { "id": "…", "url": "https://…", "sortOrder": 0 },
      { "id": "…", "url": "https://…", "sortOrder": 1 },
      { "id": "…", "url": "https://…", "sortOrder": 2 }
    ],
    "seller": { "id": "…", "displayName": "Nour Ahmed", "city": "Cairo", "ratingAverage": null, "reviewCount": 0 },
    "isOwner": true,
    "breadcrumb": { "typeLabel": "Jacket" },
    "createdAt": "2026-02-10T12:00:00.000Z",
    "updatedAt": "2026-02-12T08:00:00.000Z"
  }
}
```

**Rules**

- `attributes` and `attributeLabels` are returned together so SCR-21 can render "16 model inputs" without the client
  owning the vocabulary.
- `conditionSource: "SELLER_ASSESSED"` is a literal matching SCR-08's "Seller-assessed"; it documents that no
  verification exists.
- `seller.ratingAverage` / `reviewCount` are `null` / `0` in MVP — the screen shows sample values only (OQ-12).
- Non-owner readers get `isOwner: false`; the `Evaluate Product` action is therefore hidden client-side.
- `404 PRODUCT_NOT_FOUND` for unknown or deleted ids.

---

### 6.3 `PATCH /products/:id` **[MVP]**

Screens: SCR-16.

**Content type:** `application/json` (the edit screen has no image control — OQ-25).

**Request** — any subset of the create payload fields:

```json
{ "name": "Vintage denim jacket", "condition": 3, "stains": "MINOR" }
```

**200** → same shape as `GET /products/:id`.
**Errors:** `403 FORBIDDEN` (not owner), `404 PRODUCT_NOT_FOUND`, `400 VALIDATION_FAILED`,
`422 PRODUCT_ATTRIBUTES_INCOMPLETE` (a partial update must not null out attributes; supplying `null` for a required
attribute is rejected).

**Rules**

- Editing does **not** silently delete an existing evaluation. The response includes `evaluationStale: true` when the
  saved evaluation's `attribute_snapshot` no longer matches the product (OQ-16).
- `createdAt` immutable; `updatedAt` bumped.

---

### 6.4 `DELETE /products/:id` **[MVP]**

Screens: SCR-10.

**204** on success. **403** not owner. **404** unknown id.

The confirmation dialog is client-side; the API performs a single confirmed deletion. Cascades follow
`database-design.md` §8, which means the product also disappears from prediction history and dashboard counts
(F-11 AC-5). Hard vs soft delete pending OQ-22.

---

### 6.5 `POST /products/:id/images` **[SUPPORT]**

`multipart/form-data`, one or more `images` files. **201** with the created image list.

**Errors:** `415`, `413`, `403`, `404`, `422 IMAGE_LIMIT_REACHED` (max 6, suggested).

Needed because SCR-16 has no image control yet images must remain editable somewhere.

---

### 6.6 `DELETE /products/:id/images/:imageId` **[SUPPORT]**

**204.** `422 LAST_IMAGE_REMOVAL_FORBIDDEN` if it would leave the product with zero images (SCR-15/§NFR-2).

---

### 6.7 `PATCH /products/:id/images/order` **[SUPPORT, optional]**

Body `{ "order": ["imageId1", "imageId2", "imageId3"] }` → **204**. Sets `sort_order`; index 0 is the cover.

Included because the detail page renders an ordered gallery; drop it if the frontend never exposes reordering.

---

## 7. Machine learning boundary — `predictions` and `evaluations`

All three prediction endpoints are **synchronous** and owner-only. The frontend shows a blocking spinner
(SCR-18: "No result is shown until the models respond").

Common response fragment:

```json
{
  "productId": "…",
  "attributeSnapshot": {
    "category": "MEN", "brand": "OTHER", "type": "JACKET", "size": "M", "season": "ALL",
    "material": "COTTON_100", "colors": ["BLUE"], "cut": "REGULAR", "pattern": "PLAIN",
    "trend": "DENIM", "styleHoles": false, "condition": 4,
    "stains": "NONE", "smell": "NONE", "pilling": 5, "holes": "NONE"
  },
  "predictedAt": "2026-02-14T09:31:02.140Z"
}
```

### 7.1 `POST /products/:id/predictions/price` **[MVP]**

Screens: SCR-19.

**200**

```json
{
  "data": {
    "productId": "…",
    "priceCategory": "FROM_50_TO_100",
    "priceCategoryLabel": "50–100",
    "priceCategories": [
      { "value": "UNDER_50", "label": "Less than 50", "selected": false },
      { "value": "FROM_50_TO_100", "label": "50–100", "selected": true },
      { "value": "FROM_100_TO_150", "label": "100–150", "selected": false }
    ],
    "attributeSnapshot": { "…": "16 keys" },
    "modelVersion": "price-rf-v1",
    "predictedAt": "2026-02-14T09:31:02.140Z"
  }
}
```

`priceCategories` mirrors the three-segment control so the UI never hardcodes the class list.

**Errors**

| Code | Condition |
| --- | --- |
| `422 PRODUCT_ATTRIBUTES_INCOMPLETE` | one of the 16 attributes is missing/null |
| `403 FORBIDDEN` | caller is not the owner |
| `404 PRODUCT_NOT_FOUND` | unknown product |
| `502 ML_UNAVAILABLE` | transport failure / non-2xx from the ML layer |
| `502 ML_INVALID_RESPONSE` | label outside `UNDER_50 / FROM_50_TO_100 / FROM_100_TO_150` |
| `504 ML_TIMEOUT` | exceeded `ML_TIMEOUT_MS` |

**Persistence:** one `Prediction` row is written per call, `status = SUCCESS|FAILED`. Prediction results are **not**
exposed as history — only saved evaluations are (§7.4).

---

### 7.2 `POST /products/:id/predictions/usage` **[MVP]**

Screens: SCR-20. Same envelope, replacing the price fields with:

```json
{
  "usage": "REUSE",
  "usageLabel": "Reuse",
  "usages": [
    { "value": "REUSE", "label": "Reuse", "selected": true },
    { "value": "EXPORT", "label": "Export", "selected": false },
    { "value": "RECYCLE", "label": "Recycle", "selected": false }
  ]
}
```

`usage` is a **single** value — SCR-20 states "The model returns one outcome per item".

---

### 7.3 `POST /products/:id/predictions` **[MVP]**

Screens: SCR-17 ("Evaluate Both"), SCR-21.

**200**

```json
{
  "data": {
    "productId": "…",
    "price": { "priceCategory": "FROM_50_TO_100", "priceCategoryLabel": "50–100" },
    "usage": { "usage": "REUSE", "usageLabel": "Reuse" },
    "attributeSnapshot": { "…": "16 keys" },
    "attributeLabels": { "…": "16 labels" },
    "predictedAt": "2026-02-14T09:31:02.140Z",
    "saved": false
  }
}
```

**Rules**

- The two results are independent; nothing is averaged, derived or inferred.
- `saved: false` because SCR-21 has an explicit **Save Evaluation** action (§7.4).
- Partial failure contract: if one model succeeds and the other fails, respond `502 ML_PARTIAL_FAILURE` with
  `details: [{ "model": "usage", "code": "ML_UNAVAILABLE" }]` and **no** fabricated labels. This is OQ-27; the
  alternate reading (return the successful half) would require a different UI state that does not exist.
- Both `Prediction` audit rows are written.

---

### 7.4 `POST /products/:id/evaluations` **[MVP]**

Screens: SCR-21 (Save Evaluation), SCR-22, SCR-05.

**Request**

```json
{
  "priceCategory": "FROM_50_TO_100",
  "usage": "REUSE",
  "pricePredictionId": "…",
  "usagePredictionId": "…"
}
```

`pricePredictionId` / `usagePredictionId` are optional but recommended so the saved evaluation is traceable to the
audit rows that produced it. When omitted, the service stores the current product snapshot.

**201**

```json
{
  "data": {
    "id": "…",
    "product": { "id": "…", "name": "Vintage denim jacket", "thumbnailUrl": "https://…" },
    "priceCategory": "FROM_50_TO_100",
    "priceCategoryLabel": "50–100",
    "usage": "REUSE",
    "usageLabel": "Reuse",
    "attributeSnapshot": { "…": "16 keys" },
    "evaluatedAt": "2026-02-14T09:32:00.000Z"
  }
}
```

**Rules**

- Upsert on `product_id`: a second save replaces the current evaluation and refreshes `evaluatedAt` (this keeps
  SCR-05's arithmetic valid — see `database-design.md` §4.7 and OQ-16).
- Owner-only. `404` unknown product, `403` not owner.
- `400 VALIDATION_FAILED` when a label is outside the closed vocabularies.

---

### 7.5 `GET /evaluations` **[MVP]**

Screens: SCR-22. This is the endpoint behind the UI route titled **"Prediction history"**. The API noun is
`evaluations` because a row is a saved evaluation, not a raw prediction; the UI label is a presentation concern.

**Query:** `q` (product name, ≤100 chars), `priceCategory`, `usage`, `page`, `pageSize`, `sort`
(`evaluated_desc` default).

**200**

```json
{
  "data": [
    {
      "id": "…",
      "product": { "id": "…", "name": "Vintage denim jacket", "thumbnailUrl": "https://…" },
      "priceCategory": "FROM_50_TO_100",
      "priceCategoryLabel": "50–100",
      "usage": "REUSE",
      "usageLabel": "Reuse",
      "evaluatedAt": "2026-02-14T09:32:00.000Z"
    }
  ],
  "meta": {
    "page": 1, "pageSize": 10, "total": 4, "totalPages": 1,
    "appliedFilters": { "q": null, "priceCategory": null, "usage": null }
  }
}
```

Empty filters (`All`) are omitted from the query, not sent as `"All"`.
No matches → `200` with `total: 0`.

---

### 7.6 `GET /evaluations/:id` **[MVP]**

Screens: SCR-22 ("View Details") → SCR-21 rendering.

Returns the same shape as §7.4's response, including `attributeSnapshot` and `attributeLabels`, so the summary screen
can be re-rendered from history without re-running the models.

`403` if the evaluation belongs to another user, `404` if unknown.

---

## 8. Dashboard — `dashboard`

### 8.1 `GET /dashboard/summary` **[MVP]**

Screens: SCR-05.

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
- `recentProducts` / `recentEvaluations` are capped at 3, newest first.
- Implemented with `groupBy` queries — no per-row loops.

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
| `INVALID_CREDENTIALS` | 401 | Wrong email or password (single message for both) |
| `UNAUTHENTICATED` | 401 | Missing/expired/invalid access token |
| `INVALID_REFRESH_TOKEN` | 401 | Unknown, expired, revoked or reused refresh token |
| `FORBIDDEN` | 403 | Authenticated, not the owner of the resource |
| `PRODUCT_NOT_FOUND` | 404 | Unknown or deleted product |
| `EVALUATION_NOT_FOUND` | 404 | Unknown evaluation or not owned by caller |
| `NOT_FOUND` | 404 | Route not found |
| `EMAIL_ALREADY_REGISTERED` | 409 | Duplicate email |
| `FILE_TOO_LARGE` | 413 | Upload exceeds the size limit |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Upload MIME not JPG/PNG/WebP |
| `PRODUCT_ATTRIBUTES_INCOMPLETE` | 422 | One or more of the 16 attributes missing |
| `PRODUCT_IMAGE_REQUIRED` | 422 | Product has no image |
| `IMAGE_LIMIT_REACHED` | 422 | Too many images |
| `LAST_IMAGE_REMOVAL_FORBIDDEN` | 422 | Removing this image leaves the product without a cover |
| `RESET_TOKEN_INVALID` | 400 | Unknown/expired/consumed password-reset token |
| `RATE_LIMITED` | 429 | Too many attempts |
| `ML_UNAVAILABLE` | 502 | ML layer unreachable or errored |
| `ML_INVALID_RESPONSE` | 502 | ML returned a label outside the closed vocabulary |
| `ML_PARTIAL_FAILURE` | 502 | One of the two models failed during "Evaluate Both" |
| `ML_TIMEOUT` | 504 | ML call exceeded the timeout |
| `INTERNAL_ERROR` | 500 | Unhandled server error (details never leaked) |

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

The API contract in this document is **backend-owned and stable**. The ML payload is **not specified here** and must
not be guessed. Only two things cross the boundary:

1. **Inbound to the ML layer:** the 16 attribute values (§1 of `project-overview.md`, §5.1 of `database-design.md`).
2. **Outbound from the ML layer:** one label from a closed vocabulary — `UNDER_50 | FROM_50_TO_100 |
   FROM_100_TO_150`, or `REUSE | EXPORT | RECYCLE`.

### 12.2 Internal interface (backend-owned)

```ts
// src/predictions/ml/ml-provider.interface.ts
export interface MlProvider {
  predictPrice(input: MlProductAttributes): Promise<MlClassification>;
  predictUsage(input: MlProductAttributes): Promise<MlClassification>;
}

export interface MlProductAttributes {
  category: Category; brand: Brand; type: GarmentType; size: Size; season: Season;
  material: Material; colors: Color[]; cut: Cut; pattern: Pattern; trend: Trend;
  styleHoles: boolean; condition: number; stains: DamageLevel; smell: DamageLevel;
  pilling: number; holes: DamageLevel;
}

export interface MlClassification {
  label: string;            // must be one of the expected vocabulary values
  modelVersion?: string;
  rawResponse: unknown;     // persisted verbatim into Prediction for auditability
}
```

Implemented in phase 5 by:

- `MockMlProvider` — deterministic, offline, used in dev, in tests and before the contract exists.
- `HttpMlProvider` — written only after the contract is published; owns serialisation, timeouts, retries and error
  mapping.

Selected by `ML_PROVIDER=mock|http`. Nothing outside `src/predictions/ml/` may reference the ML service.

### 12.3 Mapping checklist for the contract meeting (Rahma Hosam ↔ Engy Alaa)

- [ ] Transport: HTTP REST? what base URL, path, auth header?
- [ ] One endpoint per model, or one endpoint with a `model` parameter?
- [ ] Input encoding: raw labels (`"No Stains"`) vs tokens (`"NONE"`) vs one-hot/encoded matrix?
- [ ] How are **multiple colours** encoded if multi-colour is approved (OQ-08)?
- [ ] Output shape: bare label string, `{ label }`, `{ label, confidence }`, array of 3 probabilities?
- [ ] Are numeric fields (`condition`, `pilling`, `styleHoles`) expected as numbers, booleans, or strings?
- [ ] Model version identifier available in the response?
- [ ] Expected latency and a supported timeout?
- [ ] Error format for a rejected payload (missing/invalid attribute)?
- [ ] Is the service reachable from the NestJS host (network/VPN), and does it need an API key?
- [ ] Cold-start behaviour (if it is a serverless model, first call may be slow)?

**Until every box is ticked, only `MockMlProvider` may be wired.** This prevents the backend from encoding an
assumption that later forces a rewrite.

### 12.4 Failure policy (OQ-26, OQ-27)

| Situation | API behaviour | Persisted |
| --- | --- | --- |
| Attribute missing | `422`, no outbound call | nothing |
| ML unreachable / 5xx | `502 ML_UNAVAILABLE` | `Prediction(status=FAILED)` |
| Timeout | `504 ML_TIMEOUT` | `Prediction(status=FAILED)` |
| Label outside vocabulary | `502 ML_INVALID_RESPONSE` | `Prediction(status=FAILED)` |
| Both-mode, one fails | `502 ML_PARTIAL_FAILURE` | both audit rows |
| Both-mode, both succeed | `200` | two `SUCCESS` rows |

No retry inside the request path by default (the frontend offers a manual retry button in the design's spirit);
if retries are added, they must be bounded and must not double-write evaluations.

---

## 13. Environment variables

Names only — values never committed (`AGENTS.md` §7). `.env.example` lists all of them.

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
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER` | image hosting; empty credentials leave the app running with uploads disabled (503) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | reset-mail delivery; left empty in development |
| `SWAGGER_ENABLED` | expose Swagger outside development |
| `ML_PROVIDER`, `ML_BASE_URL`, `ML_API_KEY`, `ML_TIMEOUT_MS` | reserved for F-10+, not read yet |

Refresh tokens are opaque random strings stored as SHA-256 hashes, so there is no `JWT_REFRESH_SECRET`: nothing
about them can be forged, and a leaked database row cannot be replayed.

---

## 14. Postman deliverable

`AGENTS.md` §6 requires documented requests per endpoint. The implemented slice ships in
`postman/collections/smart-thrift-store-api.json` with the environment template
`postman/environments/development.example.json`. Login writes `accessToken` and `refreshToken` back into the
environment, register writes `userId`, so nothing has to be copied by hand.

```
Smart Thrift Store API (collection)
├── 00 - Foundation      GET /health
├── 01 - Authentication  register · login · refresh · logout · forgot · reset
└── 02 - Profile         me · update me · avatar (upload/remove)
```

Later features append folders in the same shape:

```
├── 03 - Catalog         options · browse (filters) · empty result · detail
├── 04 - Products        create (multipart) · update · delete · images
├── 05 - Predictions     price · usage · both · save evaluation
├── 06 - History         list · filters · detail
└── 07 - Dashboard       summary
```

Each implemented request documents its success path and at least one failure path in the request description, and
its test script asserts the contract of this document.

---

## 15. Open questions that change this contract

| OQ | Effect on the API |
| --- | --- |
| OQ-01 | whether `GET /products*` requires auth |
| OQ-04 | adds favourites endpoints and `isFavorited` semantics |
| OQ-12 | adds seller rating fields |
| OQ-14 | adds `minPrice`/`maxPrice` |
| OQ-16 | changes `POST /evaluations` from upsert to append, and history grouping |
| OQ-17 | adds `listingPrice` to the create payload (breaking if delayed) |
| OQ-21 | delete confirmation is client-side only — no change |
| OQ-22 | soft delete changes `DELETE` semantics and adds `deletedAt` |
| OQ-26/27 | timeout values and partial-failure behaviour |
| OQ-34 | searchable fields for `q` |
| OQ-35 | catalog visibility of own/other products |
| OQ-36 | what `sort=recommended` actually means |

---

## 16. Implementation status — F-00 to F-06

### 16.1 Endpoints that exist

| Method | Path | Success | Notes |
| --- | --- | --- | --- |
| `GET` | `/health` | `200` | `503 SERVICE_UNAVAILABLE` when `SELECT 1` fails |
| `POST` | `/auth/register` | `201` | creates the account only, returns `user`; sign in for a session |
| `POST` | `/auth/login` | `200` | `rememberMe` selects the refresh lifetime |
| `POST` | `/auth/refresh` | `200` | issues a new access token; the refresh token is unchanged |
| `POST` | `/auth/logout` | `200` | public, revokes the presented session, idempotent, returns `{ data: { message } }` |
| `POST` | `/auth/forgot-password` | `202` | identical body for known and unknown addresses |
| `POST` | `/auth/reset-password` | `204` | consumes the token, revokes all sessions |
| `GET` | `/users/me` | `200` | own profile only |
| `PATCH` | `/users/me` | `200` | `fullName`, `email`, `city`; unknown fields rejected |
| `POST` | `/users/me/avatar` | `201` | multipart `file`, JPEG/PNG/WebP via magic bytes |
| `DELETE` | `/users/me/avatar` | `200` | also a no-op when no image is set, returns `{ data: { message } }` |

Everything from §4 onwards (`catalog`, products, predictions, evaluations, dashboard) is **not implemented**. In
particular `GET /users/me/products` stays specified-only until products exist.

### 16.2 Error codes

`VALIDATION_FAILED`, `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`,
`EMAIL_ALREADY_REGISTERED`, `INVALID_CREDENTIALS`, `INVALID_REFRESH_TOKEN`, `RESET_TOKEN_INVALID`, `RATE_LIMITED`,
`UNSUPPORTED_MEDIA_TYPE`, `FILE_TOO_LARGE`, `UPLOAD_FAILED`, `IMAGE_STORAGE_NOT_CONFIGURED`,
`MAIL_DELIVERY_NOT_CONFIGURED`, `SERVICE_UNAVAILABLE`, `INTERNAL_ERROR`.

### 16.3 Where the code lives

| Module | Path | Responsibility |
| --- | --- | --- |
| Configuration | `src/config` | typed `APP_CONFIG` provider + fail-fast environment validation |
| Common | `src/common` | envelope interceptor, exception filter, guards, decorators, utils |
| Prisma | `src/prisma` | `PrismaService` on `@prisma/adapter-pg`, `$connect` on boot |
| Health | `src/health` | liveness probe with a real database round-trip |
| Auth | `src/auth` | register, login, refresh, logout, password reset, throttling |
| Users | `src/users` | profile read/update, avatar upload/removal |
| Cloudinary | `src/cloudinary` | reusable upload/delete wrapper, lazy client |
| Mail | `src/mail` | SMTP transport or a logged development fallback |

### 16.4 Verification

| Suite | Command | Result |
| --- | --- | --- |
| Compile | `npm run build` | passes |
| Unit | `npx jest` | 6 suites, 35 tests |
| End-to-end | `npm run test:e2e` with `TEST_DATABASE_URL` set | 4 suites, 42 tests |

The e2e suites boot the real `AppModule` (guards, pipe, filter, interceptor) against a disposable PostgreSQL
instance that has the migration applied; they are skipped when `TEST_DATABASE_URL` is absent.

### 16.5 Recorded deviations from this document

1. **Logout is public** and always requires `refreshToken` (§2.4).
2. **Email** is `varchar(254)` normalised to lower case in the DTO instead of `citext`.
3. **`counts`** is absent from the profile payload until product/evaluation tables exist (§3.1).
4. **`PATCH /users/me`** rejects unknown fields with `400` rather than silently ignoring them (§3.2).
5. **Reset body** uses `password` + `confirmPassword`, not `newPassword` (§2.6).
6. **New codes** `UPLOAD_FAILED` (502), `IMAGE_STORAGE_NOT_CONFIGURED` and `MAIL_DELIVERY_NOT_CONFIGURED` (503)
turn silent misconfiguration into an explicit, documented failure.
7. **`@nestjs/config` is not used**: the only release compatible with Nest 11 in this registry is ESM-only, so the
project owns a small typed configuration provider with the same immutable-object shape.
8. **Register returns no session** (§2.1): the body is `{ data: { user } }`, so a client must call `/auth/login` next.
   No refresh row is written: the previous revision persisted an unreachable session that could never be used.
9. **The refresh token is stable** (§2.3): refreshing issues a new access token and returns the same refresh token. An
   earlier revision rotated the token and revoked every session when a superseded token was replayed outside a 60-second
   grace window, which logged ordinary clients out a minute after their first refresh. Only logout, a password reset or
   expiry invalidate a session now.

### 16.6 Still open

- OQ-11: which mail provider and from-address production should use (the SMTP contract is in place).
- OQ-33: avatar size ceiling is fixed at 5 MB by configuration; the value is not yet confirmed by UX.
- Whether resetting a password should also notify the user by mail (currently not sent).
