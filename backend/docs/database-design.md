# ReValuate — Database Design

Target: **PostgreSQL (Neon)** via **Prisma ORM 7** with the **PostgreSQL driver adapter**.

Features **F-00 to F-06** are implemented: `prisma/schema.prisma` holds the three identity tables and migration
`20261201213448_init_identity` is applied. Tables from §4.4 onwards are still design-only and land with F-07+.

Prisma 7 constraints that shape this design (`AGENTS.md` §3):

- The client is generated without the legacy Rust query engine; a driver adapter is mandatory.
- Configuration lives with the project (config file / datasource block), **not** in the legacy
  `package.json#prisma` shape.
- Schema changes ship as **migrations**. `db push` is forbidden, and applied migrations are immutable.
- Generated client files are never edited by hand.

> Verify the exact config file name and adapter package against the installed Prisma 7 minor version before writing
> the first migration. This document specifies *what* the schema must contain, not the config boilerplate.

---

## 1. Design principles

1. **The 16 model attributes are first-class columns, not JSON.** They are filtered, sorted and validated
   individually (catalog facets filter by `category`, `brand`, `size`, `condition`), and they are the ML input
   contract. They must be typed and constrained in the database.
2. **Closed vocabularies are native Postgres enums** so bad data cannot be written by any path, including raw SQL.
   Values are mirrored in the API layer and served to the frontend by the options endpoint (feature F-07).
3. **Predictions are not evaluations.** Every model call is an audit row (`Prediction`); a `Evaluation` is the saved,
   user-visible result pair that drives history and the dashboard. Conflating them would break SCR-21's explicit
   "Save Evaluation" step and SCR-05's counting invariant.
4. **The attribute snapshot is persisted with the evaluation.** SCR-21 re-renders "16 model inputs" *after* the
   result, so the classified inputs must be retrievable exactly as they were at classification time.
5. **Money is `numeric(10,2)`**, never float. Currency is stored, not assumed.
6. **Ownership is a foreign key on the row**, and is always re-derived server-side (`AGENTS.md` §4).
7. **UUID primary keys** — products are addressed directly by clients and sequential integers leak volume and
   invite enumeration.

---

## 2. Entity–relationship overview

```mermaid
erDiagram
    User ||--o{ Product : "owns"
    User ||--o{ RefreshToken : "has"
    User ||--o{ PasswordResetToken : "has"
    User ||--o{ Favorite : "saves"
    Product ||--o{ ProductImage : "has"
    Product ||--o{ Prediction : "audited by"
    Product ||--o| Evaluation : "has current"
    User ||--o{ Evaluation : "saved"
    Product ||--o{ Favorite : "saved in"
    Prediction ||--o| Evaluation : "supports (price)"
    Prediction ||--o| Evaluation : "supports (usage)"
```

`Product — Evaluation` is **one-to-many from Product's perspective but capped at one current row** (unique
`productId`). Rationale and the alternative (append-only history) are in OQ-16; the design below takes the
"one current evaluation per product" reading, because SCR-05 asserts
`Products evaluated (9) = Σ pathway counts (5+2+2) = Σ price counts (3+4+2)` and SCR-22 renders exactly one row per
product.

---

## 3. Enumerations

All values below are **the API vocabulary**. Prisma enum member names are shown in `SHOUTY_SNAKE_CASE`; the
`label` is what the UI renders (served by `GET /catalog/options`).

### 3.1 `Category` (model input #1)

| Value | Label | Source |
| --- | --- | --- |
| `LADIES` | Ladies | SCR-11, SCR-06, SCR-09 |
| `MEN` | Men | " |
| `CHILDREN` | Children | " |
| `UNISEX` | Unisex | " |

Exhaustive — the UI enumerates all four.

### 3.2 `Brand` (model input #2)

| Value | Label | Source |
| --- | --- | --- |
| `HM` | H&M | SCR-06 sidebar facet |
| `LINDEX` | Lindex | " |
| `KAPPAHL` | Kappahl | " |
| `OTHER` | Other | SCR-13 / SCR-21 review value |

**Partially known** — the facet shows 3 brands plus the form's "Other". The complete list is OQ-07.
Design keeps `OTHER` so the taxonomy can grow without a migration per brand.

### 3.3 `GarmentType` (model input #3)

| Value | Label | Source |
| --- | --- | --- |
| `JACKET` | Jacket | SCR-13, SCR-08 breadcrumb |
| `SHIRT` | Shirt | SCR-09 |
| `DRESS` | Dress | SCR-09 |
| `JEANS` | Jeans | SCR-09 |
| `BAG` | Bag | SCR-06 card (Leather crossbody bag) |
| `SNEAKERS` | Sneakers | SCR-06 card (Retro everyday sneakers) |
| `OTHER` | Other | pattern consistency |

**Partially known** — chips additionally show `Jackets`, `Dresses`, `Jeans` (plural display labels) and the landing
page groups into "Denim & jackets / Shirts & essentials / Dresses / Bags & accessories", which implies a coarser
grouping above `GarmentType`. Full list is OQ-07.

### 3.4 `Size` (model input #4)

`KIDS`, `XS`, `S`, `M`, `L`, `XL`, `XXL`, `XXXL_PLUS` (label `3XL+`), `ONESIZE`

The form says "KIDS to 3XL+, or ONESIZE" and the facet lists `KIDS · XS · S · M · L · XL · 3XL+`.
`XXL` is inferable but not printed → OQ-07. A sneaker card renders `EU 40`, which is **not** in this vocabulary —
shoe sizing needs its own scale (OQ-08).

### 3.5 `Season` (model input #5)

`ALL`, `SUMMER`, `SPRING`, `AUTUMN`, `WINTER` — exhaustive per SCR-11.

### 3.6 `Material` (model input #6)

`COTTON_100` (label `100% Cotton`) is the only value evidenced (SCR-13, SCR-21, SCR-08).
The rest of the list is OQ-08. Enum is required so the model always receives a fixed vocabulary.

### 3.7 `Color` (model input #7)

`BLUE` is the only value evidenced. **Whether a product has one colour or many is OQ-08** ("Select colors" is
plural, every sample is singular). This design models it as a **many-to-many bag** (`ProductColor` join table) so
neither option requires a destructive migration later:

- If the team confirms single-colour, `ProductColor` collapses to a `color` column and the join table is dropped.
- If multi, the ML adapter must define how several colours are encoded — that is a **contract question for the ML
  owner**, not a backend guess.

### 3.8 `Cut` (model input #8) / `Pattern` (#9)

`Cut`: `REGULAR` evidenced (`Regular`); `RELAXED` appears as *fit* on SCR-08 — whether `fit` ≡ `cut` is OQ-08.
`Pattern`: `PLAIN` evidenced. Both lists incomplete.

### 3.9 `Trend` (model input #10)

`NO_TREND` (`No Trend`), `DENIM`, `SPORTS`, `SEVENTIES` (`70S`), `EIGHTIES` (`80S`), `NINETIES` (`90S`), `LEATHER`
— exhaustive per SCR-12.

> Store the API token (`SEVENTIES`), never the label (`70S`). A Postgres enum member may not start with a digit.

### 3.10 `DamageLevel` (model inputs #13, #14, #16)

`NONE` (`No Stains` / `No Smell` / `No Holes`), `MINOR`, `MAJOR`.
One shared enum, three columns — the labels differ per column, so the UI composes `"No " + field` / `"Minor"` /
`"Major"` (or the options endpoint returns per-field label sets).

### 3.11 `PriceCategory` (ML output)

| Value | Label |
| --- | --- |
| `UNDER_50` | Less than 50 |
| `FROM_50_TO_100` | 50–100 |
| `FROM_100_TO_150` | 100–150 |

Closed and ordered — the three-segment control in SCR-19/21 renders all three, so the ordering must be preserved
(use `sortOrder` in the options payload, not string ordering).

### 3.12 `CircularUsage` (ML output)

`REUSE`, `EXPORT`, `RECYCLE` — exhaustive per SCR-20 ("Possible outcomes: Reuse, Export or Recycle").

**Do not reuse this enum for the landing page's Repair/Donate/Recycle cards** — those describe physical services,
not model outputs (OQ-02).

### 3.13 Operational enums

| Enum | Values | Notes |
| --- | --- | --- |
| `ModelType` | `PRICE`, `USAGE` | Discriminator for `Prediction` |
| `PredictionStatus` | `SUCCESS`, `FAILED` | Failed calls are audited too (OQ-27) |
| `ProductStatus` | `ACTIVE`, `DELETED` | Only if soft delete is approved (OQ-22); otherwise omit the column |

---

## 4. Tables

Conventions: `id` = `uuid` PK with `gen_random_uuid()` default; `createdAt` / `updatedAt` = `timestamptz`
(`updatedAt` maintained by Prisma `@updatedAt`); snake_case in SQL, camelCase in Prisma models (`@map` on columns).

### 4.1 `users`

**Status: implemented.**

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | uuid | PK, DEFAULT `gen_random_uuid()` | |
| `full_name` | varchar(80) | NOT NULL | SCR-02 / SCR-24 |
| `email` | varchar(254) | NOT NULL, UNIQUE | stored lower-cased by the API |
| `password_hash` | varchar(255) | NOT NULL | bcrypt, cost from `BCRYPT_ROUNDS` (12) |
| `city` | varchar(80) | NULL | SCR-24 |
| `country` | varchar(60) | NOT NULL, DEFAULT `'Egypt'` | shown as `Cairo, Egypt`; not editable (OQ-30) |
| `profile_image_url` | varchar(512) | NULL | SCR-24 avatar (Cloudinary secure URL) |
| `profile_image_public_id` | varchar(255) | NULL | required to delete/replace the asset |
| `created_at` | timestamptz(3) | NOT NULL, DEFAULT now() | |
| `updated_at` | timestamptz(3) | NOT NULL | maintained by Prisma `@updatedAt` |

**Indexes:** unique on `email` (`users_email_key`).
**Never serialised:** `password_hash`, `profile_image_public_id` (the mapper builds an explicit projection, so neither
can leak by accident).
**Not modelled yet:** `role` (single role today — OQ-31; the API returns a static `roleLabel`), `email_verified_at`
(OQ-10).

**Why not `citext`:** the extension needs `CREATE EXTENSION citext`, which may be restricted on a Neon plan and adds
an install step for every fresh database. The design already allowed the alternative — `varchar(254)` plus
application-level normalisation — and that is what shipped: every write goes through the DTO transform, so the stored
value is always lower-case and the plain unique index is sufficient. A side effect is that a direct SQL insert with
mixed case would bypass the guarantee; nothing in the application writes that way.

### 4.2 `refresh_tokens`

**Status: implemented.**

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK |
| `user_id` | uuid | FK → `users.id`, ON DELETE CASCADE |
| `token_hash` | varchar(64) | NOT NULL, UNIQUE (SHA-256 hex) |
| `remember_me` | boolean | NOT NULL, DEFAULT false |
| `expires_at` | timestamptz(3) | NOT NULL |
| `revoked_at` | timestamptz(3) | NULL |
| `created_at` | timestamptz(3) | NOT NULL |

**Why:** supports server-side logout (F-03) and the "Remember me" distinction (F-02, OQ-03). Storing only a hash means
a database leak cannot mint sessions; the token itself is 48 random bytes, so it cannot be guessed either. One row is
one session: refreshing only mints a new access token, so the row is written at login and revoked by logout, a password
reset, or expiry. Rotation is deliberately not used — see api-specification §2.3 and §16.5 #9 for the reasons.

**Indexes:** `refresh_tokens_user_id_idx`, `refresh_tokens_expires_at_idx`, unique `refresh_tokens_token_hash_key`.
**Cleanup:** expired rows are pruned by a scheduled job (not yet scheduled; harmless while volume is low).

### 4.3 `password_reset_tokens`

**Status: implemented.**

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK |
| `user_id` | uuid | FK → `users.id`, ON DELETE CASCADE |
| `token_hash` | varchar(64) | NOT NULL, UNIQUE (SHA-256 hex) |
| `expires_at` | timestamptz(3) | NOT NULL |
| `used_at` | timestamptz(3) | NULL |
| `created_at` | timestamptz(3) | NOT NULL |

Single-use, 60-minute TTL (`PASSWORD_RESET_TOKEN_TTL_MINUTES`). Issuing a new token marks the previous unused rows as
used, so at most one link is live per account. Consuming a token revokes all of the user's refresh tokens and does so
in the same transaction as the password change.

### 4.4 `products`

The core table. Columns 1–16 below **are** the ML input contract.

| # | Column | Type | Constraints | UI source |
| --- | --- | --- | --- | --- |
| — | `id` | uuid | PK | |
| — | `owner_id` | uuid | FK → `users.id`, ON DELETE CASCADE, NOT NULL | SCR-09 |
| — | `name` | varchar(120) | NOT NULL | SCR-11 `Product name` |
| — | `listing_price` | numeric(10,2) | NOT NULL, `> 0` | **no capture field** → OQ-17 |
| — | `currency` | char(3) | NOT NULL, DEFAULT `'EGP'` | all price surfaces |
| 1 | `category` | `Category` | NOT NULL | SCR-11 |
| 2 | `brand` | `Brand` | NOT NULL | SCR-11 |
| 3 | `type` | `GarmentType` | NOT NULL | SCR-11 |
| 4 | `size` | `Size` | NOT NULL | SCR-11 |
| 5 | `season` | `Season` | NOT NULL | SCR-11 |
| 6 | `material` | `Material` | NOT NULL | SCR-11 |
| 7 | *(colours)* | `product_colors` join | ≥ 1 row | SCR-11 |
| 8 | `cut` | `Cut` | NOT NULL | SCR-12 |
| 9 | `pattern` | `Pattern` | NOT NULL | SCR-12 |
| 10 | `trend` | `Trend` | NOT NULL | SCR-12 |
| 11 | `style_holes` | boolean | NOT NULL | SCR-12 |
| 12 | `condition` | smallint | NOT NULL, `BETWEEN 1 AND 5` | SCR-12 |
| 13 | `stains` | `DamageLevel` | NOT NULL | SCR-12 |
| 14 | `smell` | `DamageLevel` | NOT NULL | SCR-12 |
| 15 | `pilling` | smallint | NOT NULL, `BETWEEN 1 AND 5` | SCR-12 |
| 16 | `holes` | `DamageLevel` | NOT NULL | SCR-12 |
| — | `status` | `ProductStatus` | NOT NULL, DEFAULT `ACTIVE` | OQ-22 |
| — | `created_at` | timestamptz | NOT NULL, DEFAULT now() | |
| — | `updated_at` | timestamptz | NOT NULL | |

**Detail-page-only fields** (present on SCR-08, absent from both forms — nullable, pending OQ-17):

| Column | Type | Renders as |
| --- | --- | --- |
| `description` | text | free paragraph under the price |
| `chest_cm` | smallint | `Chest 104 cm` |
| `length_cm` | smallint | `Length 64 cm` |
| `sleeve_cm` | smallint | `Sleeve 60 cm` |
| `fabric_weight` | varchar(40) | `Mid-weight denim` |
| `condition_notes` | text | "The details worth knowing" callout |

These are declared now so the detail contract is complete, but they are **not** part of the 16 inputs and must never
be forwarded to the ML layer.

**Check constraints (written as raw SQL inside the migration):**

- `condition BETWEEN 1 AND 5`
- `pilling BETWEEN 1 AND 5`
- `listing_price > 0`
- `char_length(trim(name)) BETWEEN 2 AND 120`

**Indexes:**

| Index | Purpose |
| --- | --- |
| `(owner_id, created_at DESC)` | My Products (F-12), dashboard recents (F-23) |
| `(created_at DESC)` | catalog default order |
| `(category)`, `(type)`, `(brand)`, `(size)`, `(condition)` | facet filtering (F-15) |
| `(listing_price)` | price sorting (F-16) |
| GIN `pg_trgm` on `lower(name)` and `lower(description)` | keyword search `ILIKE '%…%'` (F-14, OQ-34) |

The trigram index is chosen over `tsvector` because the UI searches arbitrary phrases ("velvet cape") across short
free text, and because it supports partial-word matching, which Postgres full-text search does not do by default.

**Deliberately not stored:** `condition_label` (derived — OQ-09), `seller_display_name` (derived from `full_name`),
`favourite_count`, any precomputed ML field.

### 4.5 `product_images`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK |
| `product_id` | uuid | FK → `products.id`, ON DELETE CASCADE |
| `url` | text | NOT NULL |
| `storage_key` | text | NOT NULL, UNIQUE |
| `mime_type` | varchar(40) | NOT NULL, `IN ('image/jpeg','image/png','image/webp')` |
| `size_bytes` | integer | NOT NULL, `<= 10485760` |
| `width`, `height` | integer | NULL |
| `sort_order` | smallint | NOT NULL, DEFAULT 0 |
| `created_at` | timestamptz | NOT NULL |

**Constraints:** unique `(product_id, sort_order)`; `CHECK size_bytes <= 10485760` enforces the 10 MB rule at the
database level as a last line of defence (the primary check is at upload time → `413`).
**Index:** `(product_id, sort_order)`.
**Rule:** a product must have ≥ 1 image. Enforced by the service inside the create transaction; a DB trigger is
overkill for MVP (documented decision).

### 4.6 `predictions` (audit trail of every model call)

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK |
| `product_id` | uuid | FK → `products.id`, ON DELETE CASCADE |
| `model_type` | `ModelType` | NOT NULL |
| `status` | `PredictionStatus` | NOT NULL |
| `price_category` | `PriceCategory` | NULL |
| `usage_outcome` | `CircularUsage` | NULL |
| `attribute_snapshot` | jsonb | NOT NULL |
| `model_version` | varchar(40) | NULL |
| `latency_ms` | integer | NULL |
| `error_code` | varchar(60) | NULL |
| `created_at` | timestamptz | NOT NULL |

**Check constraint:**

```sql
CHECK (
  (model_type = 'PRICE' AND price_category IS NOT NULL AND usage_outcome IS NULL)
  OR
  (model_type = 'USAGE' AND usage_outcome IS NOT NULL AND price_category IS NULL)
)
```

**Why this table exists:** the UI promises two *separate* models (SCR-17, SCR-19, SCR-20, SCR-21). Keeping one row
per call makes that separation visible in the data and gives the team a way to answer "what did the model say last
time?", which is otherwise unanswerable once an evaluation is overwritten.

**Retention:** safe to grow; if volume becomes an issue, prune `FAILED` rows older than 90 days (no user-facing
impact).

**Index:** `(product_id, created_at DESC)`.

### 4.7 `evaluations` (the saved result pair — drives history and dashboard)

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | uuid | PK | |
| `product_id` | uuid | FK → `products.id` ON DELETE CASCADE, **UNIQUE** | one current evaluation per product |
| `user_id` | uuid | FK → `users.id` ON DELETE CASCADE | denormalised owner for fast user-scoped queries |
| `price_category` | `PriceCategory` | NOT NULL | |
| `usage_outcome` | `CircularUsage` | NOT NULL | |
| `attribute_snapshot` | jsonb | NOT NULL | the exact 16 inputs rendered in SCR-21 |
| `price_prediction_id` | uuid | FK → `predictions.id` ON DELETE SET NULL, NULL | traceability |
| `usage_prediction_id` | uuid | FK → `predictions.id` ON DELETE SET NULL, NULL | traceability |
| `evaluated_at` | timestamptz | NOT NULL, DEFAULT now() | rendered as "Evaluated on …" |
| `created_at` / `updated_at` | timestamptz | NOT NULL | |

**Why `NOT NULL` on both result columns:** SCR-05's arithmetic (`products evaluated` = pathway sum = price-category
sum) only holds if every saved evaluation carries both labels. A partially-saved evaluation would silently break the
dashboard.

**Why `user_id` is duplicated:** every read path is "the caller's evaluations" (SCR-22 filters, SCR-05 counts).
Denormalising the owner avoids a join on every dashboard query and is safe because ownership never transfers.

**Unique on `product_id`** is what makes `Save Evaluation` idempotent (F-21 AC-5). If the team prefers append-only
history, drop the unique and add a `superseded_by` pointer — see OQ-16.

**Indexes:** `(user_id, evaluated_at DESC)`, `(user_id, price_category)`, `(user_id, usage_outcome)`.

### 4.8 `favorites` (only if OQ-04 is approved)

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK |
| `user_id` | uuid | FK → `users.id` ON DELETE CASCADE |
| `product_id` | uuid | FK → `products.id` ON DELETE CASCADE |
| `created_at` | timestamptz | NOT NULL |

Unique `(user_id, product_id)`. Included here for completeness; not implemented until approved.

### 4.9 Tables intentionally **not** created

| Table | Why not |
| --- | --- |
| `reviews` / `seller_ratings` | Displayed on SCR-08 but never authored; no screen, no flow (F-29, OQ-12) |
| `orders`, `payments`, `cart_items` | No screen, no mention in any document |
| `messages`, `conversations` | No screen |
| `categories` (table) | `Category` and `GarmentType` are closed enums; a table would be an unneeded abstraction |
| `brands` (table) | Same; revisit only if sellers must create brands (OQ-07) |
| `audit_logs` | Not required by any screen |
| `countries` | Single constant `Egypt` (OQ-30) |

---

## 5. The JSON structures

### 5.1 `attribute_snapshot`

Identical shape in `predictions` and `evaluations`. Keys are the **API tokens**, not the labels, so the snapshot can
be replayed against a model.

```json
{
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

Exactly 16 keys. A validation test must assert that the snapshot has 16 keys and that the key set equals the
canonical list — this is the contract with the ML layer.

### 5.2 What is *not* in the snapshot

`name`, `listingPrice`, images, measurements, description, `fabricWeight`, `conditionNotes`.
Including any of them would contradict "Models use the 16 product attributes only" (SCR-17).

---

## 6. Ownership and access rules at the data layer

| Query | Filter | Enforced in |
| --- | --- | --- |
| My products | `product.owner_id = currentUser.id` | service, always |
| Product detail | any product; `isOwner` computed | service |
| Catalog | all products (visibility rule per OQ-35) | service |
| Update / delete product | `owner_id = currentUser.id` | service + 403/404 split |
| Predict / evaluate | `owner_id = currentUser.id` | service |
| History | `evaluation.user_id = currentUser.id` | service |
| Dashboard | `evaluation.user_id = currentUser.id`, `product.owner_id = currentUser.id` | service |

No endpoint trusts a body/query `userId`. This is the only defence against horizontal privilege escalation and is
covered by F-24's test matrix.

---

## 7. Normalisation notes

- `evaluations.user_id` and `predictions.attribute_snapshot` are **intentional denormalisations**, justified by read
  patterns and auditability respectively.
- `products` is wide (≈25 columns) and that is correct: the 16 attributes are an externally-fixed contract, and
  splitting them into an EAV table would make facet filtering and ML input assembly unnecessarily complex
  (an explicit "avoid unnecessary abstractions" decision, `AGENTS.md` §2).
- `condition_label` is **derived at read time** from `condition`; storing it would allow the label and the number to
  drift, and SCR-21 renders both side by side.
- `product_colors` exists only because OQ-08 is unresolved. Document it as provisional.

---

## 8. Delete & cascade rules

| Parent deleted | Child | Rule | Rationale |
| --- | --- | --- | --- |
| `User` | `Product` | CASCADE | Account removal removes their listings |
| `User` | `RefreshToken` / `PasswordResetToken` | CASCADE | pointless orphans |
| `User` | `Evaluation` | CASCADE | history is meaningless without the user |
| `User` | `Favorite` | CASCADE | — |
| `Product` | `ProductImage` | CASCADE | images are owned by the product |
| `Product` | `Prediction` | CASCADE | audit rows have no meaning alone |
| `Product` | `Evaluation` | CASCADE | SCR-10 plus "removes it from history" (F-11 AC-5) |
| `Product` | `Favorite` | CASCADE | — |
| `Prediction` | `Evaluation.price_prediction_id` / `usage_prediction_id` | SET NULL | evaluation survives audit pruning |

**Hard vs soft delete is not decided (OQ-22).** The screenshots support hard delete: SCR-10's copy is
"You can find more pre-loved pieces in the marketplace", and no restore/undo surface exists. The design includes a
`status` column so soft delete can be adopted later **without** inventing it now; if soft delete is chosen, every
read path must additionally filter `status = 'ACTIVE'`.

---

## 9. Migration plan

Applied in order; each is immutable once merged and deployed (`AGENTS.md` §3).

| Migration | Contents | Status |
| --- | --- | --- |
| `20261201213448_init_identity` | `users`, `refresh_tokens`, `password_reset_tokens`, their unique indexes, lookup indexes and cascade foreign keys | **applied** |
| `…_products` | `products` enums, `products`, `product_colors`, `product_images` and their check constraints | planned (F-07+) |
| `…_search_indexes` | `CREATE EXTENSION pg_trgm` + GIN indexes on `lower(name)`, `lower(description)` | planned (F-14) |
| `…_predictions_evaluations` | `predictions`, `evaluations`, the model/output pairing check and the `product_id` uniqueness | planned (F-10+) |
| `…_favorites` | only if OQ-04 is approved | planned |

The identity migration uses no extensions: `gen_random_uuid()` is built in from PostgreSQL 13 and `citext` was
avoided entirely (see §4.1).

**Rules**

1. Develop with `prisma migrate dev --name <feature>`; deploy with `prisma migrate deploy`.
2. `prisma db push` is never used, not even locally, because it desynchronises the migration history.
3. Enum value additions are additive migrations; removals require a data migration and must be reviewed.
4. The production Neon database is never reset (`AGENTS.md` §3).
5. Raw SQL inside a migration is acceptable — that is how the check constraints and extensions are added — but the
   migration must be reviewed and must be idempotent-safe on a fresh database.
6. Seeding (optional, dev only): a demo user plus the sample catalog items shown in the screenshots so the frontend
   can render a realistic catalog before sellers exist. Seed data is never run against production.

---

## 10. Capacity, performance and operational notes

| Concern | Decision |
| --- | --- |
| Neon connection pooling | Use the pooled connection string for the app; the direct string only for migrations |
| N+1 queries | Catalog and history use a single query with `include`/`select`; dashboard uses `groupBy`, not a loop |
| Facet counts | Not returned in MVP (`6 curated sample pieces` is a total, not per-facet counts). Add later if UX asks |
| Pagination | Offset-based (`skip`/`take`); catalog depth is small. Cursor pagination is unnecessary complexity here |
| Images | Stored in external object storage; the DB holds URL + key only (OQ-33) |
| Timezone | All timestamps `timestamptz`, rendered by the client in Africa/Cairo |
| Money | `numeric(10,2)`; serialised as a string or number consistently (decide once in the response mapper) |
| Multi-tenancy | Not applicable — single tenant |

---

## 11. Testing the data layer

| Test | Assertion |
| --- | --- |
| Enum integrity | Inserting an out-of-vocabulary value via raw SQL fails |
| Range checks | `condition = 0` and `condition = 6` both fail; `pilling` likewise |
| Price check | `listing_price = 0` fails |
| Evaluation uniqueness | Two saves for the same product leave exactly one row; second save updates `evaluatedAt` |
| Cascade | Deleting a product removes images, predictions and its evaluation; the dashboard count drops |
| Ownership | A second user's evaluation insert for someone else's product is rejected at the service layer (DB allows it, hence the test must target the service and the guard) |
| Dashboard invariant | After seeding the screenshot values (12 products, 9 evaluated, 5/2/2, 3/4/2) the aggregate query returns exactly those numbers |
| Snapshot | Every saved evaluation's snapshot has exactly the 16 canonical keys |

---

## 12. Open design decisions blocking the first migration

| OQ | Decision needed | Blocks |
| --- | --- | --- |
| OQ-17 | Source of `listing_price` | `products.listing_price` nullability |
| OQ-08 | One colour vs many; full material/cut/pattern lists; shoe sizes | `product_colors` vs `products.color`; enum membership |
| OQ-07 | Complete brand/type vocabularies | enum membership |
| OQ-22 | Hard vs soft delete | presence of `status` in every read query |
| OQ-16 | One current evaluation vs append-only history | unique constraint on `evaluations.product_id` |
| OQ-33 | Image storage backend | `product_images.url` / `storage_key` semantics |
| OQ-09 | Condition 1–5 → label mapping | display only, no column |

Everything else in this design is decidable today and does not depend on the ML contract.
