# ReValuate — Open Questions

Everything the screenshots do **not** answer. Each item states the evidence, the options, a recommendation, who
decides, and what it blocks.

Nothing here was invented during the analysis; each gap was deliberately left open rather than filled with a guess.

**Priority:** `P0` blocks the first migration or the first endpoint · `P1` blocks a phase · `P2` can wait past MVP.

---

## Summary

| ID | Question | Pri | Owner | Blocks |
| --- | --- | --- | --- | --- |
| OQ-01 | Is the catalog browsable by guests? | P1 | Rahma Elnady / Engy | Phase 3 auth matcher |
| OQ-02 | "Repair / Donate / Recycle" vs model outputs "Reuse / Export / Recycle" | P2 | Rahma A. / Rahma H. | Landing copy only |
| OQ-03 | Token lifetimes and "Remember me" semantics | P1 | Engy | Phase 1 |
| OQ-04 | Is favourites/wishlist in scope? | P2 | Product | Phase 6 |
| OQ-05 | Where do guest CTAs ("Evaluate Your Clothes") go? | P2 | Rahma Elnady | Frontend only |
| OQ-06 | What feeds the landing "featured pieces" row? | P2 | Product | Phase 3 (`featured`) |
| OQ-07 | Complete brand / type / size vocabularies | **P0** | Rahma H. / Rahma A. | Migration + DTOs |
| OQ-08 | Colours: one or many? Material / cut / pattern lists? Shoe sizes? | **P0** | Rahma H. | Migration + ML input |
| OQ-09 | Condition 1–5 → display label mapping | P0 | Rahma A. / Rahma H. | Catalog, detail, dashboard |
| OQ-10 | Email verification at registration? | P1 | Product | Phase 1 |
| OQ-11 | How is the password-reset link delivered? | P1 | Engy / Product | Resolved as SMTP contract; provider + screen TBD |
| OQ-12 | Seller rating + reviews: display-only or modelled? | P1 | Product | SCR-08 contract |
| OQ-13 | "Children" has no catalog chip | P2 | Rahma A. | Frontend only |
| OQ-14 | Price-range filter: permanently removed? | P2 | Rahma A. | Phase 3 |
| OQ-15 | What is the "Analytics" nav item? | P1 | Product | Shell wiring |
| OQ-16 | One evaluation per product, or append-only history? | **P0** | Product / Engy | Migration + dashboard |
| OQ-17 | **Where does `listingPrice` come from?** | **P0** | Rahma A. / Product | Blocks create + catalog |
| OQ-18 | The ML API contract | **P0** | Rahma Hosam | Phase 5 |
| OQ-19 | Does the detail page need `isOwner` to hide Edit/Evaluate? | P0 | Rahma Elnady | SCR-08 contract |
| OQ-20 | Pagination on My Products and Prediction History | P2 | Rahma A. | Phase 2/5 |
| OQ-21 | Delete modal button labels + verb (Delete vs Remove) | P2 | Rahma A. | Copy only |
| OQ-22 | Hard delete or soft delete? | **P0** | Engy | Migration |
| OQ-23 | Products publish immediately, or need review? | P1 | Product | Phase 2 |
| OQ-24 | Rewrite of the legacy image-error screen | P2 | Rahma A. | Copy only |
| OQ-25 | How are images edited after creation? | P1 | Rahma A. | Phase 2 |
| OQ-26 | ML latency budget and timeout | P1 | Rahma Hosam / Engy | Phase 5 |
| OQ-27 | Behaviour when one of the two models fails | P1 | Product / Engy | Phase 5 |
| OQ-28 | Are confidence scores wanted? | P2 | Rahma Hosam | Response shape |
| OQ-29 | Re-verify email on change? | P1 | Product | Phase 1 |
| OQ-30 | Country: constant or editable? | P2 | Rahma A. | Profile contract |
| OQ-31 | Is there an admin role? | P1 | Product | Resolved: no role column in the identity schema |
| OQ-32 | Are price categories in EGP? | P1 | Rahma Hosam | Labels + docs |
| OQ-33 | Where are images stored? | P1 | Engy | Avatar storage resolved (Cloudinary); product images TBD |
| OQ-34 | Which fields does catalog search cover? | P1 | Rahma A. / Product | Phase 3 |
| OQ-35 | Does the catalog include my own / already-sold items? | P1 | Product | Phase 3 |
| OQ-36 | What does "Sort by: Recommended" mean? | P1 | Product / Rahma H. | Phase 3 |

---

## A. Product & pricing

### OQ-17 — Where does the listing price come from? **P0, blocking**

**Evidence.** Product prices are shown on the landing teaser (`EGP 650`), every catalog card, My Products, the detail
page (`Listing price · EGP 650`), and the success screen ("published at **EGP 650**"). The Add Product and Edit
Product forms contain **no price field** — they are the 16 attributes plus a name.

**Why it matters.** The price cannot be derived from the ML output: the UI states three times that the model returns
a *category*, not an exact price (SCR-17, SCR-19, SCR-21). There is therefore no chain of evidence that produces
`650`.

**Options**

1. **Seller enters the price** — a new required field in Basic information. Simple, matches how thrift marketplaces
   work, but requires a UX change to SCR-11/SCR-16.
2. **Derive from the predicted category** — e.g. pick the midpoint of `50–100`. Cheap, but contradicts "does not
   predict an exact price", produces equal prices for different items, and lets an ML output set a commercial value.
3. **Both** — seller enters a price, the prediction is offered as guidance ("your item classifies as 50–100").

**Recommendation:** option 1, with the category surfaced as advice on the evaluation summary. Add
`listingPrice` to the create/update payload and to the wizard.

**Owner:** Rahma AbdElaleem (UI field) + Product. **Blocks:** `products.listing_price`, `POST /products`,
catalog cards, dashboard.

---

### OQ-16 — One evaluation per product, or append-only history? **P0, blocking**

**Evidence.** SCR-21 persists only via an explicit **Save Evaluation** button. SCR-22 shows one row per product with
both badges. SCR-05 asserts `Products evaluated 9` = pathway counts `5+2+2` = price counts `3+4+2`.

**Options**

1. **Upsert (one current evaluation per product)** — `UNIQUE(product_id)`; re-saving overwrites. The dashboard
   arithmetic holds by construction.
2. **Append-only** — every save is a new row; history must group by product and pick the latest; the dashboard must
   count distinct products, and "products evaluated" no longer equals the sum of pathway counts.

**Recommendation:** option 1 for MVP (option 2 needs a `superseded_by` pointer and a differently-worded UI).

**Consequence to confirm:** re-evaluating an edited product replaces its history row — is that acceptable to UX?
If not, option 2 is required and SCR-22/SCR-05 need copy changes.

**Owner:** Engy + Product.

---

### OQ-09 — Condition 1–5 → display label mapping **P0**

**Evidence.** The form captures `Rating 1 to 5` for `condition` and `pilling`. The catalog, My Products, detail page
and evaluation summary display `Good condition`, `Excellent condition`. No mapping is printed anywhere.

**Options**

| Rating | Option A (2 labels used in UI) | Option B (5 labels) |
| --- | --- | --- |
| 5 | Excellent | Like new |
| 4 | Good | Excellent |
| 3 | Fair | Good |
| 2 | Fair | Fair |
| 1 | Poor | Worn |

**Recommendation:** option B — five labels for five ratings, so the dropdown and the label can never disagree.
Must be a single backend constant serving catalog, detail and dashboard.

**Owner:** Rahma AbdElaleem (wording) / Rahma Hosam (any label the model expects to be human-readable).
**Blocks:** nothing structural; blocks three screens rendering correctly.

---

### OQ-30 — Country: constant or editable? **P2**

The profile card renders `nour@example.com · Cairo, Egypt` but the edit form only has Full name / Email / City.
**Recommendation:** store `country` with a default `Egypt`, not editable. **Owner:** Rahma AbdElaleem.

---

### OQ-23 — Publish immediately or require review? **P1**

SCR-14 says "Your sample listing is now live". **Recommendation:** publish on create, no moderation state.
If moderation is planned, `ProductStatus` needs `DRAFT | PENDING | ACTIVE`, and the catalog/detail must filter.
**Owner:** Product.

---

### OQ-22 — Hard delete or soft delete? **P0**

SCR-10 copy ("You can find more pre-loved pieces in the marketplace") and the absence of any restore surface suggest
hard delete. Soft delete protects history and accidental loss, at the cost of filtering `deletedAt` in every query.

**Recommendation:** hard delete for MVP, with a `status` column reserved so soft delete can be adopted later without
a redesign. **Owner:** Engy.

---

### OQ-21 — Delete modal wording and buttons **P2**

The mock is cropped above the buttons. The card says **Delete**, the modal title says **Remove**.
**Recommendation:** "Delete" everywhere, buttons `Cancel` / `Delete`. **Owner:** Rahma AbdElaleem.

---

### OQ-12 — Seller rating and reviews **P1**

SCR-08 shows `Cairo · 4.8 / 5 · 12 sample reviews`, but no screen lets a user write a review, and no review flow is
described anywhere in the 23 screens.

**Options:** (a) omit from MVP and return `ratingAverage: null, reviewCount: 0`; (b) display-only static constant
(not acceptable in production); (c) build a Reviews module (out of scope for MVP).

**Recommendation:** (a), documented in the API. Also decide the **public display name**: catalog shows
`Nour A.` while detail shows `Nour Ahmed`.

**Owner:** Product.

---

## B. Vocabulary (ML input contract)

### OQ-07 — Complete brand / type / size vocabularies **P0**

**Evidenced values**

- Brand: `H&M`, `Lindex`, `Kappahl`, plus `Other`.
- Type: `Jacket`, `Shirt`, `Dress`, `Jeans`, `Bag`, `Sneakers` (from sample cards) + `Other`.
- Size: `KIDS`, `XS`, `S`, `M`, `L`, `XL`, `3XL+`, `ONESIZE`; the catalog facet omits `ONESIZE` and shows `3XL+`
  without `XXL`.

**Conflict to resolve:** the landing page groups products as *Denim & jackets · Shirts & essentials · Dresses ·
Bags & accessories* — a coarser category that does not exist in any form.

**Questions:** Are brands a fixed list or free text? Is there an `XXL`? Does the catalog facet need `ONESIZE`?
Should "Bags & accessories" become a `productGroup` field?

**Recommendation:** fixed enums + `OTHER`; add `XXL`; add `ONESIZE` to the facet; do not add a grouping field until
UX confirms it is more than marketing copy.

**Owner:** Rahma Hosam (what the model was trained on) + Rahma AbdElaleem.

---

### OQ-08 — Colours, material, cut, pattern, shoe sizes **P0**

**Sub-questions**

1. **Colours:** the field says "Select colors" (plural) but every sample value is a single colour. Does a product have
   one colour or several?
2. **Material:** only `100% Cotton` is evidenced. What is the full list?
3. **Cut:** only `Regular` is evidenced. `Relaxed fit` appears on the detail page as *fit* — is `fit` the same field?
4. **Pattern:** only `Plain` is evidenced. Full list?
5. **Footwear:** a sneaker card renders `EU 40`, which is not in the size vocabulary. Do shoes get their own size
   scale? If yes, the ML input for `size` becomes ambiguous.

**Recommendation:** model colours as a multi-value set (`ProductColor`) until answered, then collapse if single.
Ask Rahma Hosam for the exact trained vocabulary — the model's encoding is the authority here.

**Owner:** Rahma Hosam.

---

### OQ-32 — Are the price categories in EGP? **P1**

The segmented control reads `Less than 50 | 50–100 | 100–150` with no currency, while all listing prices are `EGP`.
Labels are also formatted differently in history (`Price 50–100`) and on the landing card (`50–100`).

**Recommendation:** treat thresholds as EGP, keep currency out of the class labels (the UI adds it if needed), and
have one label set in `catalog/options`.

**Owner:** Rahma Hosam (trained on EGP presumably) + Rahma AbdElaleem.

---

## C. Machine learning integration

### OQ-18 — The ML API contract **P0, blocking for phase 5**

No contract is assumed in these documents. Required answers are listed as a checklist in
[api-specification.md §12.3](./api-specification.md).

**Recommendation:** backend implements `MockMlProvider` first; the `HttpMlProvider` adapter is written only after the
checklist is agreed in writing. This keeps the whole product demoable without guessing.

**Owner:** Rahma Hosam (with Engy).

---

### OQ-26 — Latency budget and timeout **P1**

SCR-18 shows a blocking spinner with "No result is shown until the models respond". No timeout is implied by the UI.

**Recommendation:** `ML_TIMEOUT_MS = 10000`; beyond that return `504` and let the user retry. If real inference
exceeds ~5 s, consider a warmer deployment before changing the API to async.

**Owner:** Rahma Hosam (measure actual latency) + Engy.

---

### OQ-27 — Failure semantics **P1**

No error state is drawn for a failed prediction. For "Evaluate Both", if one model fails:
(a) fail the whole request (`502 ML_PARTIAL_FAILURE`), or (b) return the successful half and mark the other as
unavailable.

**Recommendation:** (a) — the summary screen always renders two filled cards, so a half-empty summary has no design.

**Owner:** Product + Engy. Requires a UX error state either way.

---

### OQ-28 — Confidence scores **P2**

Neither result screen shows a probability. **Recommendation:** do not expose confidence in MVP; store the raw
response in `predictions.raw_response` so it can be surfaced later without a schema change.

**Owner:** Rahma Hosam.

---

## D. Authentication & account

### OQ-03 — Token lifetimes and "Remember me" **P1**

**Recommendation:** access 15 min; refresh 7 days, or 30 days when `rememberMe` is checked; stable for the session
(rotation was tried and dropped, see api-specification §2.3); revocable server-side. Alternative interpretations
("remember me" is only a client-side cookie preference) are weaker because they cannot be revoked.

**Owner:** Engy.

---

### OQ-10 — Email verification at registration? **P1**

The sign-up screen has no "verify your email" step and no resend affordance.

**Recommendation:** no verification in MVP (`email_verified_at` column reserved but unused), because the login flow
would otherwise need a blocking state that does not exist in the design.

**Owner:** Product.

---

### OQ-11 — Password-reset delivery **P1**

SCR-04 sends a link, but there is **no mail provider** in the stack and no reset-password page in the design.

**Options:** (a) integrate a transactional email provider; (b) log the reset link in development only, ship the
endpoints, defer delivery; (c) drop the feature from MVP (but the button exists and users will click it).

**Recommendation:** (b) now, (a) before any real deployment. Add the missing reset page to UX's backlog.

**Resolved for F-04 (implementation):** delivery is a transport contract, not a hardcoded provider. The endpoints use
SMTP configured through `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM`,
link to `${PASSWORD_RESET_URL}?token=…`, and treat a missing host as a configuration error: development logs a warning
with a **masked** recipient and no token, production answers `503 MAIL_DELIVERY_NOT_CONFIGURED`. Still open: which
provider production uses, the from-address, and the reset screen itself.

**Owner:** Engy (provider choice) + Rahma AbdElaleem (screen).

---

### OQ-29 — Re-verify email on change? **P1**

The profile form lets the user change their email. Changing it is an identity change (it is the login identifier).

**Recommendation:** accept the new email immediately but log the change; if verification infrastructure exists
(OQ-10 resolved as "yes"), send a confirmation to the new address. **Owner:** Product.

---

### OQ-31 — Is there an admin role? **P1**

No admin screen, no role field, no moderation queue. The profile says `Buyer & seller` only.

**Recommendation:** single role (`USER`) in MVP; do not add a `role` column until an admin surface is designed.
Note that soft delete (OQ-22) and moderation (OQ-23) are the two features that would force it.

**Resolved for F-00 – F-06:** the identity schema ships without a `role` column. The profile response carries a static
`roleLabel: "Buyer & seller"`, which is presentation only and cannot be used for authorisation.

**Owner:** Product.

---

## E. Discovery

### OQ-01 — Is the catalog browsable by guests? **P1**

The catalog screenshot shows the **authenticated** shell, and the landing page's "Explore Marketplace" CTA implies a
public entry point. Both readings are possible.

**Recommendation:** members-only for MVP (matches the screenshot); the landing CTA redirects to login. Revisit if the
product wants SEO-visible listings.

**Owner:** Product + Rahma Elnady.

---

### OQ-35 — Does the catalog include my own products, and sold items? **P1**

There is no "sold" concept anywhere in the product, and no marker on any card.

**Recommendation:** catalog shows **all** active products including the caller's own (cards carry `isOwner` so owner
actions are suppressed). Sold items do not exist in MVP — there is no order flow.

**Owner:** Product.

---

### OQ-34 — Which fields does catalog search cover? **P1**

The placeholder is `Search for denim, linen, your next favourite…`, the empty state echoes `Search: "velvet cape"`.
"Denim" could be a name, a trend, a material or a type.

**Recommendation:** `name`, `description`, plus `brand`/`type` labels via trigram; **not** enum tokens (users type
"denim", not `DENIM`).

**Owner:** Rahma AbdElaleem.

---

### OQ-36 — What does "Sort by: Recommended" mean? **P1**

Only one option is visible in the dropdown. No ordering rule is stated.

**Recommendation:** for MVP define it explicitly as `createdAt DESC` (newest first) and **rename the label** to
"Newest", or keep "Recommended" but document it as newest-first until a real ranking exists. Do not ship a label
that promises a ranking the backend does not have.

**Owner:** Product.

---

### OQ-13 — "Children" chip missing **P2**

Category includes `Children`, but the chip row is `All pieces · Ladies · Men · Unisex · Jackets · Dresses · Jeans`.
Children's items are only reachable via the sidebar facet. **Recommendation:** add a chip; frontend change only.
**Owner:** Rahma AbdElaleem.

---

### OQ-14 — Price-range filter **P2**

The catalog filename notes "price range and gender filters hidden". A **gender** filter is redundant with
`category`; a **price range** filter is a real capability.

**Recommendation:** keep both out of MVP; if the price filter returns, add `minPrice`/`maxPrice` to `GET /products`
(the design is already sketched in the API spec).

**Owner:** Rahma AbdElaleem.

---

### OQ-06 — Landing "featured pieces" **P2**

Four cards on the landing page with no stated rule. **Recommendation:** first four by `createdAt DESC`, or a manual
`featured` flag if curation is desired. **Owner:** Product.

---

### OQ-20 — Pagination on My Products / Prediction History **P2**

Neither screen draws pagination, but both list data that grows. **Recommendation:** paginate both endpoints from day
one (`page`/`pageSize`) with a large default (12 / 10) so the UI can stay paged implicitly.
**Owner:** Rahma AbdElaleem.

---

## F. Product management UX gaps

### OQ-25 — How are images edited after creation? **P1**

SCR-16 (Edit) has no image control, yet images must be addable/removable. **Recommendation:** provide the image
endpoints and add a small gallery block to the edit screen; if UX declines, images become immutable after creation
(which then makes a bad upload permanent — not recommended).

**Owner:** Rahma AbdElaleem.

---

### OQ-19 — Does the detail page vary by viewer? **P0 for the response shape**

SCR-08 shows `Evaluate Product` and `Edit Product` on a product page that is also reachable from the public catalog.
Presumably those buttons are owner-only.

**Recommendation:** return `isOwner` on every product payload; the client hides owner actions. No separate
"owner view" endpoint.

**Owner:** Rahma Elnady.

---

### OQ-24 — The legacy image-error screen **P2**

SCR-15 says "…and choose a clothing category before **analyzing**", leftover from the earlier image-based design, and
merges two different failures into one sentence.

**Recommendation:** rewrite as two field-level messages ("Add at least one photo", "Select a category"); the API
already returns field-scoped codes (`PRODUCT_IMAGE_REQUIRED`, `VALIDATION_FAILED`).

**Owner:** Rahma AbdElaleem.

---

### OQ-33 — Image storage **P1**

Nothing in the stack specifies storage. **Options:** local disk (simplest, breaks on serverless/multi-instance),
S3-compatible bucket, or a hosted service (Cloudinary/Supabase storage). Prisma only stores the reference.

**Recommendation:** local disk with a config-swappable storage port for development, object storage before any real
deployment. Decide before phase 2 — the DB only stores `url` + `key`, so the swap is contained.

**Resolved for avatars (F-06):** Cloudinary through the official Node SDK, configured by `CLOUDINARY_CLOUD_NAME`,
`CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` and `CLOUDINARY_FOLDER` (folder `${CLOUDINARY_FOLDER}/profiles`). The
`users` table stores `profile_image_url` plus `profile_image_public_id`, never the bytes, and the client only ever sees
the secure URL. Missing credentials degrade to `503` instead of a crash. **Still open:** product images (phase 2) and
the 10 MB ceiling for them.

**Owner:** Engy.

---

## G. Unbuilt affordances

### OQ-15 — What is the "Analytics" nav item? **P1**

The app shell renders `Prediction History · Analytics · Profile`, but no Analytics screen exists. The dashboard
already shows aggregate charts.

**Recommendation:** (a) point "Analytics" at the dashboard, or (b) hide it. Do not build a second analytics surface
without a design.

**Owner:** Product + Rahma AbdElaleem.

---

### OQ-04 — Favourites / wishlist **P2**

Heart icons appear on landing cards and every catalog card. No favourites screen, no "saved" state, no
`isFavorited` behaviour described.

**Recommendation:** defer past MVP. If kept, it needs a `favorites` table, `POST/DELETE /products/:id/favorite`, a
`GET /users/me/favorites` list and at least one place to see them — otherwise the heart is a dead control and should
be removed from the UI.

**Owner:** Product.

---

### OQ-05 — Guest CTAs on the landing page **P2**

"Evaluate Your Clothes" and "Explore Marketplace" on a guest page: redirect to login, or to sign-up?
**Recommendation:** "Evaluate Your Clothes" → sign-up; "Explore Marketplace" → login redirect back to the catalog.
Frontend-only decision. **Owner:** Rahma Elnady.

---

### OQ-02 — Repair / Donate / Recycle vs Reuse / Export / Recycle **P2**

The landing page's "There's more than one way forward" cards are **Repair · Donate · Recycle** with
"Explore …" buttons. The models output **Reuse · Export · Recycle**. These are different taxonomies.

**Recommendation:** keep them separate — the landing cards describe physical services, not model outputs. Do not
reuse the `CircularUsage` enum for them, and do not let the frontend equate them.

**Owner:** Rahma AbdElaleem + Rahma Hosam.

---

## H. Cross-cutting decisions taken by default in this document set

Listed so they can be objected to explicitly. Each is implemented as described unless challenged.

| # | Default taken | Where |
| --- | --- | --- |
| D1 | REST at `/api/v1`, envelope `{ data, meta }` | api-spec §1 |
| D2 | UUID keys, `timestamptz` UTC, money as strings | database-design §4 |
| D3 | One role: authenticated member = buyer & seller | project-overview §4 |
| D4 | Catalog requires auth | OQ-01 |
| D5 | Products publish immediately | OQ-23 |
| D6 | Evaluation upsert per product | OQ-16 |
| D7 | `Prediction` (audit) and `Evaluation` (saved) are separate tables | database-design §4.6/§4.7 |
| D8 | Attribute snapshot stored as JSONB on both tables | database-design §5 |
| D9 | Max 6 images per product, 10 MB each, JPG/PNG/WebP | database-design §4.5 |
| D10 | `MockMlProvider` in every environment until OQ-18 closes | api-spec §12 |
| D11 | "Prediction history" UI = `GET /evaluations` | api-spec §7.5 |
| D12 | Condition label computed, never stored | database-design §7 |

---

## Next step

Review this list together and mark each item **decided / deferred / rejected**. Priority order for the meeting:

1. OQ-17 (price), OQ-16 (evaluation model), OQ-22 (delete), OQ-07/OQ-08 (vocabulary) — these gate the first migration.
2. OQ-18 (ML contract) — gates the visible feature.
3. OQ-01, OQ-19, OQ-15, OQ-12 — gates the frontend integration.
4. Everything else — may ship as documented defaults.
