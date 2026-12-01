# ReValuate — Project Overview

> Status: **Analysis / specification only.** No source code, schema, or database has been created yet.
> Every functional statement in this document set is derived from the 23 UI screenshots in `docs/ui-screenshots/`.
> Where the screens are silent, the gap is recorded in [open-questions.md](./open-questions.md) instead of being invented.

---

## 1. What the product is

ReValuate is a **Smart Digital Thrift Store**. Sellers upload a second-hand clothing item, describe it using a
fixed set of **16 product attributes**, and two independent machine-learning models return:

1. **Circular Economy Pathway** — one recommended next chapter for the item: `Reuse`, `Export`, or `Recycle`.
2. **Estimated Resale Price Range** — one of three price categories: `Less than 50`, `50–100`, `100–150` (EGP).

Buyers browse a curated catalog of published items and view product detail pages.

The product thesis, as stated on the landing page: *"One wardrobe. More possibilities. … Keep clothes in use."*
The app reduces textile waste by keeping garments in circulation rather than discarding them.

**Positioning language used consistently across screens** (should drive naming and copy in the API where user-facing):

| Marketing term | Actual domain concept |
| --- | --- |
| "Prediction history" / "Evaluations" | Saved prediction records for a product |
| "Your price, revaluated" | Price-category classification result |
| "Recommended usage" / "Choose its next chapter" | Circular Economy Pathway classification |
| "Product attributes" / "16 model inputs" | The 16 ML feature fields on `Product` |
| "Evaluation summary" | Combined result of both models for one product |

---

## 2. Team and ownership

| Person | Area | Relevance to this repo |
| --- | --- | --- |
| Rahma Hosam | Machine Learning | Owns the two models; must agree the **integration contract** with backend |
| Rahma AbdElaleem | UI/UX | Owns the screens that are the requirement source |
| Engy Alaa | Backend | Owns this repository |
| Rahma Elnady | Frontend | Consumes every endpoint defined in [api-specification.md](./api-specification.md) |

---

## 3. Scope of the backend

### 3.1 In scope (MVP, evidenced by screens)

- Account creation, login, logout, forgot-password request.
- Profile view and profile editing (full name, email, city, profile image).
- Product creation in a **3-step wizard** with image upload and 16 model attributes.
- Product editing (flat form, same 16 fields).
- Product deletion with confirmation.
- Catalog browsing: keyword search, category chips, sidebar filters, sorting, pagination, empty state.
- Product detail page with seller block.
- Running one or both ML models for a product, and saving the combined evaluation.
- Prediction history list with search and two filters.
- Dashboard aggregates: total products, evaluated products, pathway counts, price-category counts, recent lists.

### 3.2 Explicitly out of scope for this backend

- **No ML algorithm implementation.** The models are trained and hosted by the ML owner. This repo only owns the
  boundary: assembling the 16 attributes, calling out, validating the response, and persisting results.
- Payments, checkout, shipping, order fulfilment — no screen, no data model, no endpoint.
- Chat / messaging between buyer and seller — no screen.
- Admin console / moderation queue — no screen (see OQ-31).
- Ratings and reviews authoring — the product page *displays* a seller rating (`4.8 / 5 · 12 sample reviews`)
  but no screen lets a user write a review (see OQ-12).
- Static content pages (`How It Works`, `Sustainability`, `Privacy`, `Terms`, `Instagram`, `Contact & help`) —
  no backend contract implied.

### 3.3 Deliberately deferred (UX showed the affordance, but no screen exists)

Favourites/wishlist (heart icon on catalog and landing cards), analytics screen (nav item "Analytics"),
notification centre, password change while logged in. All tracked in `open-questions.md`.

---

## 4. Roles and permissions

The screens show exactly **two effective access levels**.

| Role | How identified | Can do |
| --- | --- | --- |
| **Guest** (unauthenticated) | No token | Landing page, sign up, login, forgot password. Landing CTAs route to auth. |
| **Member** (authenticated) | Access token | Everything above, plus: catalog, product detail, my products, add/edit/delete own product, run evaluations, save evaluation, prediction history, dashboard, profile. |

**Every member is both buyer and seller.** The profile screen labels the account
`Sample profile · Buyer & seller` — there is no seller upgrade, no separate seller role.

### Ownership rules (enforced server-side, not only in UI)

| Resource | Read | Write |
| --- | --- | --- |
| Own product | Owner | Owner |
| Other members' products | Any member (catalog + detail) | **Forbidden** (403) |
| Evaluations of own product | Owner | Owner |
| Evaluations of other members' products | **Forbidden** (403/404) | Forbidden |
| Profile | Self only | Self only |

Catalog and product detail are **authenticated** in the screenshots: the app shell
(`Dashboard · Products · Add Product · My Products · Prediction History · Analytics · Profile`) is shown on both,
and the public site shell (`Home · Products · How It Works · Sustainability | Login · Sign Up`) on neither.
Whether the marketplace should also be publicly browsable is OQ-01.

---

## 5. Primary user journeys

### J1 — First-time seller (create → evaluate → read result)

```
Landing (SCR-01)
  └─ "Evaluate Your Clothes" / "Sign Up" ──► Sign Up (SCR-02)
        └─ Login (SCR-03) ─► Dashboard (SCR-05)
              └─ Add Product
                    ├─ Step 1 Basic information (SCR-11)   name, category, brand, type, size,
                    │                                      season, material, colors, images
                    ├─ Step 2 Clothing characteristics (SCR-12)  8 condition/style fields
                    └─ Step 3 Review (SCR-13)
                          └─ Submit Product ─► Product added (SCR-14)
                                └─ Evaluate Product (SCR-17)
                                      ├─ Evaluate Price ──► Price result (SCR-19)
                                      ├─ Evaluate Usage ──► Usage result (SCR-20)
                                      └─ Evaluate Both ──► Evaluation summary (SCR-21)
                                            └─ Save Evaluation ─► Prediction history (SCR-22)
```

### J2 — Returning seller checks their items

```
Login ─► Dashboard (SCR-05) ─► My Products (SCR-09)
   ├─ View    ─► Product detail (SCR-08)
   ├─ Edit    ─► Edit product (SCR-16) ─► Update Product
   ├─ Evaluate─► Evaluation entry (SCR-17) ─► …
   └─ Delete  ─► Delete confirmation (SCR-10) ─► product removed
```

### J3 — Buyer discovers an item

```
Dashboard / Products ─► Catalog (SCR-06)
   ├─ keyword search ─► result list | empty state (SCR-07)
   ├─ chips (All pieces / Ladies / Men / Unisex / Jackets / Dresses / Jeans)
   ├─ sidebar filters (Category, Size, Brand, Condition)
   ├─ pagination
   └─ card ─► Product detail (SCR-08)
```

### J4 — Account maintenance

```
Profile (SCR-23) ─► Edit profile (SCR-24) ─► Save ─► Profile saved (SCR-25)
Profile (SCR-23) ─► Logout
Login (SCR-03) ─► Forgot password (SCR-04) ─► "Send reset link"
```

### J5 — Recovering an account

`Forgot password` accepts an email and shows no confirmation state in the screenshots.
The response must be **identical whether or not the email exists** (enumeration safety) — see API spec.

---

## 6. The 16 model attributes (canonical list)

The Review screen states *"Check all 16 model inputs before you submit"* and the Evaluation summary renders a
panel titled *"Product attributes · 16 model inputs"*. The count resolves exactly as follows.

| # | Field | UI label | Allowed values shown in UI | Type |
| --- | --- | --- | --- | --- |
| 1 | `category` | Category | Ladies, Men, Children, Unisex | enum |
| 2 | `brand` | Brand | "Select brand"; catalog filter lists H&M, Lindex, Kappahl; review shows "Other" | enum + `OTHER` |
| 3 | `type` | Type | "Select type"; data shows Jacket, Shirt, Dress, Jeans, Bag, Sneakers | enum |
| 4 | `size` | Size | KIDS … 3XL+, or ONESIZE | enum |
| 5 | `season` | Season | All, Summer, Spring, Autumn, Winter | enum |
| 6 | `material` | Material | "Select material"; data shows "100% Cotton" | enum |
| 7 | `colors` | Colors | "Select colors"; data shows "Blue" | enum (single vs multi: OQ-08) |
| 8 | `cut` | Cut | "Select cut"; data shows "Regular" | enum |
| 9 | `pattern` | Pattern | "Select pattern"; data shows "Plain" | enum |
| 10 | `trend` | Trend | No Trend, Denim, Sports, 70S, 80S, 90S, Leather | enum |
| 11 | `styleHoles` | Style holes | Yes / No | boolean |
| 12 | `condition` | Condition | Rating 1 to 5 | int 1–5 |
| 13 | `stains` | Stains | No Stains, Minor, Major | enum |
| 14 | `smell` | Smell | No Smell, Minor, Major | enum |
| 15 | `pilling` | Pilling | Rating 1 to 5 | int 1–5 |
| 16 | `holes` | Holes | No Holes, Minor, Major | enum |

**Not model inputs** (screens state this three times: *"Product images are not used by the models"*,
*"The image is shown on the listing only"*, *"Offline model inputs only"*):

- `name` — product name, listing text.
- images — listing only.
- Everything the product detail page adds beyond the wizard: measurements, fabric weight, "details worth knowing",
  listing price (see §8).

`styleHoles` (field 11) and `holes` (field 16) are **different concepts** and must not be collapsed:
the first is a design detail ("intentionally distressed"), the second is damage.

---

## 7. Data entities at a glance

Full attributes, keys, indexes and constraints are in [database-design.md](./database-design.md).

```
User 1 ──── * Product 1 ──── * ProductImage
                 │
                 ├── * Evaluation   (saved result pair, shown in history)
                 └── * Prediction   (one row per model invocation, audit trail)

User 1 ──── * RefreshToken
User 1 ──── * PasswordResetToken
User * ──── * Product (favourites join table — pending OQ-04)
```

| Entity | Why it exists |
| --- | --- |
| `User` | Sign-up data, profile, ownership of products and evaluations |
| `Product` | The 16 attributes + name + listing price; belongs to one owner |
| `ProductImage` | 1..n images per product (front, back, close-up) |
| `Evaluation` | A saved price+usage pair for one product — the row rendered in Prediction History |
| `Prediction` | Immutable record of each individual model call (price or usage), for traceability |
| `RefreshToken` | "Remember me" and server-side logout |
| `PasswordResetToken` | Forgot-password flow |
| `Favorite` | Heart icon on cards (pending decision) |

---

## 8. Backend ↔ ML integration boundary

This is the most important architectural decision in the project, so it is stated explicitly.

**The backend owns:**

1. Validating that the product has all 16 attributes (reject with 422 if incomplete).
2. Mapping those 16 attributes into the payload the ML layer expects.
3. Calling the price model and/or the usage model — **one call per model**, never a fused model, because the UI
   insists twice that *"Price and usage are evaluated by two separate models"*.
4. Validating the response against the four closed vocabularies (`Reuse|Export|Recycle`,
   `Less than 50|50–100|100–150`) and rejecting anything else.
5. Persisting a `Prediction` row per call with `modelVersion`, latency, and raw response.
6. Serving results to the frontend in backend-owned shapes, so the frontend never talks to the ML service.
7. Deciding timeout, retry and failure semantics (OQ-19, OQ-20).

**The backend does NOT own:**

- Training, feature engineering, model hosting, or model versioning policy.
- The transport and payload shape. **The ML API contract is not assumed anywhere in these docs.**
  It is abstracted behind a backend-internal provider interface; the concrete adapter is written only after
  Rahma Hosam publishes the contract. See `open-questions.md` OQ-18 and the
  "ML integration boundary" section of [api-specification.md](./api-specification.md#12-ml-integration-boundary).

**Three evaluation modes, three distinct backend paths** (from SCR-17 and the result screens):

| UI action | Screens | Backend behaviour |
| --- | --- | --- |
| **Evaluate Price** | SCR-19 | Call price model only. Result screen offers "Evaluate Usage" and "Combined Summary". |
| **Evaluate Usage** | SCR-20 | Call usage model only. Result screen offers "Evaluate Price" and "Combined Summary". |
| **Evaluate Both** | SCR-21 | Call both, render both cards + the 16-attribute panel, then offer **Save Evaluation**. |

Only the combined view exposes **Save Evaluation**, which is what populates Prediction History and the Dashboard.
Whether single-model runs are persisted at all is OQ-16.

**Loading contract:** SCR-18 (*"Analyzing your clothing item… No result is shown until the models respond"*)
means the frontend shows a blocking spinner, so the request must complete within the frontend's patience window.
Recommended: synchronous request with a backend-enforced timeout, no polling, no webhooks.

---

## 9. Technology and architectural constraints

Inherited from `AGENTS.md`; repeated here because every document in this set assumes them.

| Concern | Decision |
| --- | --- |
| Framework | NestJS + TypeScript, one module per feature |
| ORM | **Prisma 7 only** — Prisma 6 syntax/config is forbidden |
| DB access | Prisma **PostgreSQL driver adapter** (`@prisma/adapter-pg`), not the legacy Rust engine binary |
| Database | PostgreSQL, hosted on Neon |
| Schema changes | `prisma migrate` only. `db push` is forbidden as a substitute. Applied migrations are immutable. |
| API | RESTful, DTO-validated (`class-validator` + `class-transformer`), consistent envelope and status codes |
| Docs | Swagger decorators on every endpoint |
| Tests | Every endpoint, success + failure + edge cases; Postman request docs per endpoint |
| Secrets | `.env` never committed; password hashes / tokens never serialised |

**Proposed module layout** (one feature per module, per AGENTS.md §2):

```
src/
  app.module.ts
  main.ts
  common/            # response envelope, exception filter, guards, decorators, pagination DTO
  prisma/            # PrismaService with driver adapter
  auth/              # register, login, logout, refresh, forgot/reset password
  users/             # profile read/update, avatar
  products/          # CRUD, ownership guard, images
  catalog/           # browsing: search, filters, sort, pagination + filter metadata
  predictions/       # model boundary, provider interface, evaluation save, history
  dashboard/         # aggregate summary for SCR-05
  health/            # liveness/readiness for Neon connectivity
```

No generic repository layer, no CQRS, no microservices. Prisma is used directly from services.

---

## 10. Non-functional requirements observed from the UI

| # | Requirement | Evidence |
| --- | --- | --- |
| NFR-1 | Image upload accepts JPG, PNG, WebP, up to **10 MB per file** | SCR-11 upload hint |
| NFR-2 | Multiple images per product, at least one (front, back, close-up) | SCR-11, SCR-08 gallery with thumbnails |
| NFR-3 | Catalog answers within a page of interactive latency (search + filters + sort + pagination) | SCR-06 |
| NFR-4 | Empty results must be an explicit, non-error state | SCR-07 |
| NFR-5 | Every destructive action requires confirmation | SCR-10 |
| NFR-6 | Never echo credentials or internal identifiers; auth failures must be indistinguishable for unknown email | SCR-02/03/04 |
| NFR-7 | Currency is **EGP**; UI renders whole numbers | All price surfaces |
| NFR-8 | List endpoints paginated; catalog shows 6 items per page and page numbers | SCR-06 |
| NFR-9 | All 16 attributes are mandatory before submitting a product (validation belongs in the DB + DTO) | SCR-12 footer: "All fields are required" |
| NFR-10 | Prediction history searchable by text and filterable by price category and usage | SCR-22 |
| NFR-11 | Swagger must be reachable in non-production and locked down in production | AGENTS.md §4 |
| NFR-12 | Neon connection pooling must be used (serverless Postgres drops idle connections) | Stack constraint |

---

## 11. Glossary

| Term | Meaning in this project |
| --- | --- |
| **Circular Economy Pathway** | The usage classification: `Reuse`, `Export`, `Recycle` |
| **Price category / range** | `Less than 50`, `50–100`, `100–150` — a class label, **not** a numeric estimate |
| **Evaluation** | One saved pair of (price category, pathway) for a product |
| **Prediction** | One model invocation (price *or* usage) — the audit row |
| **Model attributes** | The 16 inputs listed in §6 |
| **Piece / item** | A `Product` |
| **Chapter** | Marketing word for the item's next life stage (Reuse/Export/Recycle) |
| **Curated sample pieces** | Copy on the demo catalog; production equivalent is "published products" |

---

## 12. Document map

| Document | Answers |
| --- | --- |
| [screens-analysis.md](./screens-analysis.md) | What is on every screen: fields, actions, states, validations |
| [feature-breakdown.md](./feature-breakdown.md) | Which backend features exist, their dependencies and acceptance criteria |
| [database-design.md](./database-design.md) | Tables, columns, enums, relations, indexes, migration strategy |
| [api-specification.md](./api-specification.md) | Every endpoint, payload, status code, error shape |
| [implementation-roadmap.md](./implementation-roadmap.md) | Build order, phases, per-phase test plan |
| [open-questions.md](./open-questions.md) | Everything the screens do not answer, with a recommended default |

---

## 13. Definition of done for the analysis phase

- [x] All 23 screenshots inspected and inventoried.
- [x] Screens classified into areas; every field and action captured.
- [x] Roles, ownership rules and permission matrix derived.
- [x] The 16 model attributes reconciled against the "16 model inputs" claim.
- [x] ML boundary defined without inventing a contract.
- [x] Entity model, endpoint surface, build order and open questions written.
- [ ] **Review and approval by the team** ← next step
- [ ] Gap list in `open-questions.md` triaged at the next team sync.
- [ ] ML contract agreed with Rahma Hosam.

No source file, Prisma schema, migration, dependency or database was created or modified during this phase.
