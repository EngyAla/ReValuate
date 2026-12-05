# ReValuate — Screens Analysis

Source of truth: 23 screenshots under `docs/ui-screenshots/`. Every screen was opened and read at full resolution.
This document records **what the UI shows**, and flags every point where the backend cannot be derived from it.

## Screen inventory

| ID | Screen | Area | File | Access | Backend surface |
| --- | --- | --- | --- | --- | --- |
| SCR-01 | Landing page | Public website | `public website/01 Landing Page …png` | Guest | Mostly static + catalog teaser (read-only) |
| SCR-02 | Sign up | Public website | `public website/02 Sign Up …png` | Guest | `POST /auth/register` |
| SCR-03 | Login | Public website | `public website/03 Login …png` | Guest | `POST /auth/login`, `POST /auth/refresh` |
| SCR-04 | Forgot password | Public website | `public website/03b Forgot Password.png` | Guest | `POST /auth/forgot-password` |
| SCR-05 | User dashboard | User dashboard | `user dashboard/16 User Dashboard.png` | Member | `GET /dashboard/summary` |
| SCR-06 | Products catalog | Product discovery | `product discovery/04 Products Catalog …png` | Member | `GET /products` (+ filter metadata) |
| SCR-07 | Catalog — empty search | Product discovery | `product discovery/04b Catalog — Empty search state …png` | Member | `GET /products` → empty page |
| SCR-08 | Product details | Product discovery | `product discovery/05 Product Details …png` | Member | `GET /products/:id` |
| SCR-09 | My products | User dashboard | `user dashboard/17 My Products.png` | Member (owner) | `GET /users/me/products` |
| SCR-10 | Delete confirmation | User dashboard | `user dashboard/17b Delete confirmation.png` | Member (owner) | `DELETE /products/:id` |
| SCR-11 | Add product — Basic information | Product management | `product management/07 Add Product — Basic Information.png` | Member | `POST /products` (step 1 draft) |
| SCR-12 | Add product — Clothing characteristics | Product management | `product management/08 Add Product — Clothing Characteristics.png` | Member | step 2 |
| SCR-13 | Review product information | Product management | `product management/09 Review Product Information.png` | Member | step 3 → `POST /products` |
| SCR-14 | Product added | Product management | `product management/State — Product added …png` | Member | `201 Created` response rendering |
| SCR-15 | Image upload error | Product management | `product management/State — Image upload error …png` | Member | `422` / `413` / `415` rendering |
| SCR-16 | Edit product | Product management | `product management/10 Edit Product.png` | Member (owner) | `PATCH /products/:id` |
| SCR-17 | Evaluation entry | Product discovery / ML entry | `product discovery/06 Product Evaluation Entry.png` | Member (owner) | `POST /products/:id/predictions/*` |
| SCR-18 | Prediction processing | Machine learning | `machine learning/11 Prediction Processing.png` | Member | pending state, no endpoint |
| SCR-19 | Price prediction result | Machine learning | `machine learning/12 Price Prediction Result.png` | Member | price prediction response |
| SCR-20 | Usage prediction result | Machine learning | `machine learning/13 Usage Prediction Result.png` | Member | usage prediction response |
| SCR-21 | Evaluation summary | Machine learning | `machine learning/14 Combined Prediction Summary.png` | Member | both models + `POST /products/:id/evaluations` |
| SCR-22 | Prediction history | Machine learning | `machine learning/15 Prediction History.png` | Member | `GET /predictions` |
| SCR-23 | Profile (overview) | User account | `user account/User Account.png` (panel 1) | Member | `GET /users/me` |
| SCR-24 | Profile — edit | User account | `user account/User Account.png` (panel 2) | Member | `PATCH /users/me` |
| SCR-25 | Profile — saved | User account | `user account/User Account.png` (panel 3) | Member | `PATCH` response rendering |

> Two screens carry low numbers from different folders (`06 Product Evaluation Entry.png` and
> `11 Prediction Processing.png`) and could be confused; SCR-17 and SCR-18 disambiguate them in this document.

---

## 1. Public website

### SCR-01 — Landing page

**Purpose:** marketing entry point; establishes positioning and provides two calls to action.

**Nav (guest):** `Home · Products · How It Works · Sustainability` — right side `Login · Sign Up`.

**Sections, top to bottom:**

| Section | Content | Backend implication |
| --- | --- | --- |
| Hero | Eyebrow "PRE-LOVED, REMEMBERED.", H1 "Give Your Clothes a New Life.", subline, CTAs **Evaluate Your Clothes** (primary), **Explore Marketplace** (secondary), trust note "Honest condition details / Fair, considered prices" | CTA behaviour for guests is undefined → OQ-05 |
| Value strip | "One wardrobe. More possibilities. / Buy thoughtfully. / Sell confidently. / Keep clothes in use." | none |
| Featured pieces | 4 cards: name, **EGP price**, size + condition, city ("Nour A. · Cairo"), heart icon, "Shop all pre-loved" | Same card shape as catalog → reuse `GET /products?featured=true` or first page (OQ-06) |
| Category tiles | Denim & jackets · Shirts & essentials · Dresses · Bags & accessories | Implies a *type grouping* concept beyond the flat `type` enum (OQ-07) |
| How it works | 01 Show us your piece · 02 Understand its value · 03 Choose its next chapter | none |
| ML teaser | "Your price, revaluated" card: item name, **Recommended usage: Reuse**, **Predicted price category: 50–100**; footnote "Price and usage are predicted by two separate models." | Confirms public vocabulary of both outputs |
| Pathways | Repair · Donate · Recycle cards with "Explore …" buttons, plus "All circular solutions" | **Conflict:** these three differ from the ML outputs `Reuse/Export/Recycle` (OQ-02) |
| Trust band | Buy with clarity / Sell with confidence / Keep good clothes going | none |
| Footer | Products · Evaluate · Sustainability · Profile · Instagram · Contact & help; "© 2026 ReValuate · Egypt · Privacy · Terms · Illustrative prototype" | `Profile` in footer implies auth-aware routing |

**Data observed on cards:** `Vintage denim jacket — EGP 650 — M · Good condition — Nour A. · Cairo`,
`Everyday linen shirt — EGP 420 — L · Excellent condition`, `Sage linen midi dress — EGP 780 — S · Excellent condition`,
`Straight-leg denim — EGP 550 — M · Good condition`.

Two derived rules:
- A card shows **price + size + condition label + seller display name + city**.
- Condition is displayed as a **human label** (`Good condition`, `Excellent condition`) while the form captures a
  **1–5 rating**. The mapping is not shown anywhere → OQ-09.

### SCR-02 — Sign up

| Field | Placeholder | Rules visible on screen |
| --- | --- | --- |
| Full name | `Nour Ahmed` | required |
| Email | `nour@example.com` | required, email format |
| Password | dots | required |
| Confirm password | dots | must match |

Helper text: *"Use 8+ characters with a mix of letters and numbers."*
Legal: *"By creating an account, you accept the sample terms and privacy notice."*
Actions: **Create account** (primary), **Already a member? Login** (secondary).
Footer note: *"Prepared demo form · No credentials are collected or saved."* (prototype-only).

**Backend rules:** minimum length 8, must contain ≥1 letter and ≥1 digit, confirm must equal password
(confirmation is a **UI-only** concern — never persisted). Duplicate email → 409 with a message that does not
reveal account existence beyond what registration requires (registration inherently reveals it; acceptable and
documented in OQ-10).

### SCR-03 — Login

| Field | Placeholder |
| --- | --- |
| Email | `nour@example.com` |
| Password | dots |

Extra control: **Remember me** checkbox (checked in the mock).
Actions: **Login** (primary), **Forgot password?**, **New here? Sign up**.

**Backend rules:** invalid credentials → `401` with one generic message ("Invalid email or password") for both
unknown-email and wrong-password. `Remember me` must change token lifetime → OQ-03.

### SCR-04 — Forgot password

Single field **Email** (`you@example.com`), actions **Send reset link** (primary) and **Back to Login**.
Copy: *"Enter your email and we will send a link to reset your password."*

No success screen is captured → the endpoint should return `200` with a neutral message regardless of existence.
No reset-password (token + new password) screen exists → the confirm endpoint is specified in the API doc but
flagged as UI-pending in OQ-11. No mail provider is in the stack → OQ-11.

---

## 2. Application shell

Every authenticated screen shares the same header:

**Left:** `ReValuate`
**Primary nav:** `Dashboard · Products · Add Product · My Products`
**Right nav:** `Prediction History · Analytics · Profile`

| Nav item | Resolves to | Status |
| --- | --- | --- |
| Dashboard | SCR-05 | specified |
| Products | SCR-06 | specified |
| Add Product | SCR-11 | specified |
| My Products | SCR-09 | specified |
| Prediction History | SCR-22 | specified |
| **Analytics** | — | **no screen exists** → OQ-15 |
| Profile | SCR-23 | specified |

Shared footer (all app screens): `Products · Evaluate · Sustainability · Profile · Instagram · Contact & help`,
`© 2026 ReValuate · Egypt · Privacy · Terms · Illustrative prototype`.

**Page-header pattern:** small rust-coloured eyebrow (`DASHBOARD`, `MY PRODUCTS`, `EVALUATE PRODUCT`, `PRICE ESTIMATION`,
`USAGE ESTIMATION`, `PREDICTION RESULTS`, `EVALUATIONS`, `ACCOUNT`, `ADD PRODUCT`), then an H1, then one line of
grey supporting copy. This eyebrow is a useful mapping to the API resource being shown.

---

## 3. Product discovery

### SCR-06 — Products catalog

**Header:** eyebrow "THE PRE-LOVED EDIT", H1 "Good finds. New beginnings.",
subline "Thoughtfully chosen pieces. Clearly described. Ready to be yours."

**Search bar:** placeholder `Search for denim, linen, your next favourite…`, button **Search**.

**Chips (single row, 7):** `All pieces` (default) · `Ladies` · `Men` · `Unisex` · `Jackets` · `Dresses` · `Jeans`.

> **Important:** the chips mix two different attribute domains — the first four are `category` (All pieces = no
> filter), the last three are `type`. A backend chip filter therefore needs to know which field each chip maps to.
> "Children" is a valid category in the form but has **no chip** → OQ-13.

**Sidebar filters** (rendered as dot-separated value lists, i.e. multi-select facet groups):

| Group | Values shown | Maps to |
| --- | --- | --- |
| Category | Ladies · Men · Children · Unisex | `category` |
| Size | KIDS · XS · S · M · L · XL · 3XL+ | `size` |
| Brand | H&M · Lindex · Kappahl | `brand` |
| Condition | Rating 1 · 2 · 3 · 4 · 5 | `condition` |

Filename note: *"price range and gender filters hidden"* — the design previously had a **price range** filter
and a separate **gender** filter. Price filtering is currently hidden → OQ-14.

**Result area — left to right:** `6 curated sample pieces` (count), `Sort by: Recommended` (dropdown, single value shown).

**Card anatomy:** image (`4:5` portrait), heart button top-right, name, **bold EGP price**, `size · condition label`
(e.g. `M · Good condition`), `seller display name · city` (e.g. `Nour A. · Cairo`).
Whole card is a link to SCR-08. Six cards per page.

**Pagination:** `← 1 2 3 →` — numbers, so a total count is required.

**Observed data:** 6 items — Vintage denim jacket 650 (M, Good), Everyday linen shirt 420 (L, Excellent),
Sage linen midi dress 780 (S, Excellent), Straight-leg denim 550 (M, Good), Leather crossbody bag 690 (One size, Good),
Retro everyday sneakers 580 (EU 40, Good).

**Derived rules:** card price is mandatory; condition label must be derivable from the rating; seller display name
is shortened to `First name + initial` (`Nour A.`) while the detail page shows the full name (`Nour Ahmed`) → OQ-12.

### SCR-07 — Catalog empty search

Entering a query with no matches replaces the result grid with:
H1 `Search: "velvet cape"` (the query echoed), title *"Nothing here just yet."*,
subline *"Discover a piece worth giving a new chapter."*, body *"No matching pieces this time.
Try a broader phrase or clear your filters."*, button **Clear filters & browse**.

**Backend rule:** an empty result set is a `200` with `items: []`, `total: 0` — **never** `404`.
The query echo implies the frontend re-renders the active query; the backend should also return the applied
filters so the state is restorable.

### SCR-08 — Product details

**Breadcrumb:** `Home / Products / Jackets / Vintage denim jacket` — the 3rd crumb is the **type**, not the category.

**Left column:** main image + 2 thumbnails (3 images total, matching "front, back and close-up").
**Right column:**

| Block | Contents |
| --- | --- |
| Eyebrow | `A CLASSIC, RECONSIDERED` |
| Title | `Vintage denim jacket` |
| Price | `Listing price · EGP 650` |
| Condition | `Good condition · Seller-assessed` |
| Description | Free text paragraph (2 lines) |
| Two fact boxes | **Brand & fit**: `Levi's` · `Size M` · `Relaxed fit`; **Fabric**: `100% cotton` · `Mid-weight denim` |
| Measurements | `Chest 104 cm · Length 64 cm · Sleeve 60 cm` + note "Measured flat by the sample seller…" |
| Details callout | Box "The details worth knowing" + free text about fading / no holes / buttons |
| Seller | avatar, `Nour Ahmed`, `Cairo · 4.8 / 5 · 12 sample reviews` |
| Actions | **Evaluate Product** (primary), **Edit Product** (secondary) |
| Footnote | "Evaluation uses the 16 product attributes. Product images are not used by the models." |

**Gaps this screen creates — all real and all blocking for a faithful implementation:**

1. **Listing price** is displayed but there is **no field for it in Add Product or Edit Product** (OQ-17). It cannot
   be derived from a price *category*. This is the single largest spec gap.
2. **Description** text has no capture field in the wizard.
3. **Measurements (chest/length/sleeve)** have no capture field.
4. **Fabric weight ("Mid-weight denim")** has no capture field; `material` only holds `100% Cotton`.
5. **"Brand & fit" shows `Relaxed fit`** — there is no `fit` attribute; `cut` is `Regular`. Whether `fit` maps to
   `cut` is ambiguous (OQ-08).
6. **Breadcrumb type crumb** requires `type` to be a display label.
7. **Seller rating + review count** implies a reviews aggregate that no screen can write to (OQ-12).
8. `Edit Product` is rendered for the viewer — meaning this page is shown with an owner-aware variant, or the mock
   is owner-view. Backend must return an `isOwner` flag (OQ-19).

The footnote is authoritative for the ML boundary: **the 16 attributes only; images are never features.**

### SCR-09 — My products

Eyebrow `MY PRODUCTS`, H1 `My products`, subline `View, edit, evaluate or delete your items.`

Grid of cards, 4 per row. Card anatomy: image, name, meta line `Brand · Type · Condition`
(rendered literally as the template `Brand · Jacket · Condition` in the mock → the real values are `brand · type · conditionLabel`),
then four actions: **View**, **Edit**, **Evaluate** (primary), **Delete**.

Observed: Vintage denim jacket, Cotton shirt, Summer dress, Straight jeans.
No pagination control is drawn → OQ-20 (paginate anyway).
No "empty" state drawn → reuse the SCR-07 pattern with different copy.

### SCR-10 — Delete confirmation

A small centred modal over a dimmed page: title **"Remove this item?"**, body
*"You can find more pre-loved pieces in the marketplace."*

The mock is cropped above the buttons → confirm/cancel labels unknown (OQ-21).
Copy difference worth noting: the modal says "Remove", the card button says "Delete". Pick one verb for API + copy.

**Backend rules:** owner-only; `404` if not found, `403` if not owner; response `204`. Whether deletion is hard or
soft (and what happens to evaluations) → OQ-22.

---

## 4. Product management (add / edit)

The wizard has three steps and a stepper: `1 Basic information` → `2 Clothing characteristics` → `3 Review`.
Step 1's footer says "Describe the item. **These details are used by both models.**"
Step 2's footer says "**All fields are required.** Please complete every field to continue."
Step 3's subline says "Check all **16** model inputs before you submit."

### SCR-11 — Step 1: Basic information

Section heading **Item details**, two-column grid:

| # | Label | Placeholder / allowed values | Control |
| --- | --- | --- | --- |
| — | Product name | `Enter product name` | text |
| 1 | Category | `Ladies, Men, Children or Unisex` | select |
| 2 | Brand | `Select brand` | select (options incl. H&M, Lindex, Kappahl, Other) |
| 3 | Type | `Select type` | select (Jacket, Shirt, Dress, Jeans, Bag, Sneakers…) |
| 4 | Size | `KIDS to 3XL+, or ONESIZE` | select |
| 5 | Season | `All, Summer, Spring, Autumn or Winter` | select |
| 6 | Material | `Select material` | select |
| 7 | Colors | `Select colors` (plural) | select |

Then section **Product image**: dashed dropzone, `JPG, PNG or WebP · Up to 10 MB each`,
prompt `Drop your clothing photos here`, helper `Front, back and close-up details`.
Below: *"The image is shown on the listing only. It is not used by the models."*

Actions: **Cancel**, **Next: Characteristics**. No **Back** on step 1.

**Validation cues:** every select is required, name is required, ≥1 image required
(mandated by SCR-15: "Upload at least one supported clothing image").
Name is **not** one of the 16 attributes and is not a model input.

### SCR-12 — Step 2: Clothing characteristics

Subline: "Tell us about the cut, condition and any damage." Two groups.

**Style**

| # | Label | Placeholder / values |
| --- | --- | --- |
| 8 | Cut | `Select cut` |
| 9 | Pattern | `Select pattern` |
| 10 | Trend | `No Trend, Denim, Sports, 70S, 80S, 90S, Leather` |
| 11 | Style holes | `Yes or No` |

**Condition and damage**

| # | Label | Placeholder / values |
| --- | --- | --- |
| 12 | Condition | `Rating 1 to 5` |
| 13 | Stains | `No Stains, Minor or Major` |
| 14 | Smell | `No Smell, Minor or Major` |
| 15 | Pilling | `Rating 1 to 5` |
| 16 | Holes | `No Holes, Minor or Major` |

Actions: **Cancel**, **Back**, **Next: Review**.

**Notes:** `condition` and `pilling` are 1–5 integer ratings; `stains`, `smell`, `holes` are 3-value ordinal enums;
`styleHoles` is a boolean and is **not** damage. All 8 fields are mandatory.

### SCR-13 — Step 3: Review product information

Subline: "Check all 16 model inputs before you submit."
Three read-only panels that mirror the wizard:

| Panel | Fields rendered |
| --- | --- |
| Basic information | Category, Brand, Type, Size, Season, Material, Colors |
| Clothing characteristics | Cut, Pattern, Trend, Style holes |
| Condition and damage information | Condition, Stains, Smell, Pilling, Holes |

Sample values: `Men · Other · Jacket · M · All · 100% Cotton · Blue · Regular · Plain · Denim · No · 4 · No Stains · No Smell · 5 · No Holes`.

**Confirms the 16-field count exactly** (7 + 4 + 5). Product name and image are absent from the review panels —
they are listing metadata, not model inputs.

Actions: **Cancel**, **Edit Information**, **Submit Product**.

### SCR-14 — Product added

H1 "A new chapter starts here." Success banner: *"You're all set." / "Your sample listing is now live."*
Body: *"Your sample denim jacket listing is published at **EGP 650**. This is a demonstration, not a live
marketplace listing."*

Buttons: **View Dashboard**, **View Product**.
Footnote from filename: *"(original, wording to refine)"* — copy will change; the **behaviour is authoritative**:

- Submission **immediately publishes** the product (no draft/review/approval state) → OQ-23.
- The success screen echoes **the listing price**, which the form never collected → reinforces OQ-17.
- The product is viewable immediately → `201` must return the created resource with `id`.

### SCR-15 — Image upload error (legacy state)

H1 "Add a photo to continue." Banner *"Something needs attention." / "Check the highlighted fields and try again."*
Body: *"Upload at least one supported clothing image and choose a clothing category before analyzing."*
Button: **Choose another image**.

**Three problems with this screen:**

1. It says *"before **analyzing**"* — an artifact of the earlier design where prediction was triggered from an
   image. The current flow separates creation from evaluation, and images are explicitly not model inputs.
2. It conflates **missing image** and **missing category** in one message.
3. The filename marks it as `(original)`, i.e. superseded.

Treated as **legacy**. The error contract it implies is still valid and is specified: image required → `422`,
unsupported MIME → `415`, oversize → `413`, with **field-level** messages so the UI can highlight the offending
input. Copy rewrite is a UX task (OQ-24).

### SCR-16 — Edit product

Eyebrow `MY PRODUCTS`, H1 `Edit product`, subline "Same 16 fields as Add Product, with the current values."

One flat form (no stepper), same three groups: **Basic information** (Product name, Category, Brand, Type, Size,
Season, Material, Colors), **Clothing characteristics** (Cut, Pattern, Trend, Style holes),
**Condition and damage** (Condition, Stains, Smell, Pilling, Holes).

Actions: **Cancel**, **Update Product**.
**No image control on this screen** → images are edited elsewhere or not at all (OQ-25).

**Backend rules:** owner-only; all 16 fields remain mandatory (no partial wizard); the response drives the
SCR-08 refresh. Whether editing invalidates an existing saved evaluation → OQ-16.

---

## 5. Machine learning

### SCR-17 — Evaluation entry

Eyebrow `EVALUATE PRODUCT`, H1 `Choose an evaluation`,
subline "**Price and usage come from two separate models. Run one, or run both.**"

Left card: image, name, `Levi's · Size M · Good condition`.
Right: three rows, each with a heading, description and action button:

| Row | Heading | Description | Button |
| --- | --- | --- | --- |
| 1 | PRICE ESTIMATION | "Predicts one price category: Less than 50, 50–100 or 100–150. **It does not give an exact price.**" | **Evaluate Price** |
| 2 | USAGE ESTIMATION | "Predicts one recommended usage: Reuse, Export or Recycle." | **Evaluate Usage** |
| 3 | BOTH MODELS | "Runs both models separately and shows a combined summary with two independent results." | **Evaluate Both** |

Footer: "Models use the 16 product attributes only. Product images are not used."

**Backend consequences:** three distinct endpoints/operations on a product; results are **class labels**, never
numeric prices; the response for "both" must keep the two results independent (no averaging, no derived price).

### SCR-18 — Prediction processing

Centred card: product image, name (`Vintage denim jacket`), then a soft panel
**"Analyzing your clothing item…"** / "Price and usage are evaluated by two separate models."
Footnote: **"No result is shown until the models respond."**

**No endpoint.** This is the pending UI while an inference request is in flight → synchronous request with a
backend timeout, no polling, no websocket. Latency budget and timeout value → OQ-26. Failure state is not drawn →
OQ-27.

### SCR-19 — Price prediction result

Eyebrow `PRICE ESTIMATION`, H1 `Price prediction result`.
Left card: image, name, footnote `Demo product`.
Right card: label `Estimated price category`, huge value `50–100`, then **three segments**
`Less than 50 | 50–100 | 100–150` with the predicted one filled dark and the other two muted —
i.e. the API must expose **which of the three classes** was chosen, and the UI hardcodes the class list.
Explanatory text: "The price model places this item in one of three price categories using its 16 product
attributes. **It does not predict an exact price.**"

Actions: **Back to Product**, **Evaluate Usage** (secondary), **Combined Summary** (primary).

### SCR-20 — Usage prediction result

Eyebrow `USAGE ESTIMATION`, H1 `Usage prediction result`.
Right card: label `Recommended usage`, huge value `Reuse`, then:
"Possible outcomes: **Reuse, Export or Recycle**. The model returns **one outcome** per item." and
"The usage model recommends one outcome for this item using its 16 product attributes."

Actions: **Back to Product**, **Evaluate Price**, **Combined Summary**.

**Note the closed vocabularies are stated as exhaustive and single-valued** — no confidence scores, no top-2,
no probabilities are surfaced anywhere. Do not add them to the response unless the team wants them (OQ-28).

### SCR-21 — Evaluation summary

Eyebrow `PREDICTION RESULTS`, H1 `Evaluation summary`,
subline "Two separate models evaluated this item. Price estimation and usage estimation are independent results."

Layout: product card (left) + two result cards (right, side by side), each badged `Classification`:

- **PRICE ESTIMATION** → `Estimated price category` → `50–100` → segmented control → explanatory line.
- **USAGE ESTIMATION** → `Recommended usage` → `Reuse` → closed vocabulary line → "Based on the item's 16 product attributes."

Below, full width: **"Product attributes · 16 model inputs"** — a 4-column read-only grid:

| Column 1 | Column 2 | Column 3 | Column 4 |
| --- | --- | --- | --- |
| Cut `Regular` | Stains `No Stains` | Smell `No Smell` | Season `All` |
| Condition `4` | Pattern `Plain` | Material `100% Cotton` | Pilling `5` |
| Size `M` | Holes `No Holes` | Colors `Blue` | Trend `Denim` |
| Category `Men` | Brand `Other` | Type `Jacket` | Style holes `No` |

Product card meta: `Brand — Brand name`, `Condition — Good condition`, footnote
"Demo layout. Values are filled from the saved product."

Actions: **Back to Product**, **Edit Product**, **Save Evaluation** (primary).

**Backend consequences:**
- The 16 attributes are re-rendered after evaluation → the response should include the attribute snapshot it used,
  not just the labels, so the UI cannot drift from what was classified.
- **`Save Evaluation` is explicit** → evaluation is **not** persisted by the prediction call; a separate write
  creates the history row. This determines the whole predictions module design.
- The condition label ("Good condition") appears next to the numeric `4` → the label mapping must live in the backend
  (single source of truth for both catalog and detail screens).

### SCR-22 — Prediction history

Eyebrow `EVALUATIONS`, H1 `Prediction history`, subline "Review earlier price and usage evaluations."

**Filters row:** `Search` (placeholder "Enter search"), `Price category` (default `All`),
`Usage` (default `All`). → server-side filtering on three parameters.

**List** (not a table) — each row: thumbnail, name, subtitle `Evaluated on a demo date`, then two badges —
price category (muted pill, e.g. `Price 50–100`) and usage (dark pill, e.g. `Reuse`) — then **View Details**.

Rows observed: Vintage denim jacket (`50–100`, `Reuse`), Cotton shirt (`Less than 50`, `Recycle`),
Summer dress (`100–150`, `Export`), Straight jeans (`50–100`, `Reuse`).

**Derived rules:**
- One history row = **one product with both results** (not one per model) → the list can be driven from `Evaluation`.
- Both badges are always present → history only contains saved combined evaluations.
- Date is rendered but mocked → `evaluatedAt` is required.
- No pagination drawn, no empty state drawn → OQ-20, and reuse the SCR-07 pattern with tailored copy.

---

## 6. Dashboard and account

### SCR-05 — User dashboard

Eyebrow `DASHBOARD`, H1 `Welcome back`, subline "Your products and evaluations at a glance."

**Five KPI cards:** `Total products` 12 · `Products evaluated` 9 · `Reuse predictions` 5 ·
`Export predictions` 2 · `Recycle predictions` 2.

**Two bar-chart cards:**
- `Products by predicted usage`: Reuse 5, Export 2, Recycle 2 (sum = 9 = evaluated count).
- `Products by predicted price category`: Less than 50 → 3, 50–100 → 4, 100–150 → 2 (= 9).

**Two list cards:** `Recent products` (3 names), `Recent evaluations` (3 × `name · pathway`).

**Actions:** **Quick Add Product**, **View Products**, **View Prediction History**.

**Derived rules — the aggregates are all scoped to the logged-in user:**
- `Total products` = count of the user's products (12, while "recent products" lists 3).
- `Products evaluated` = count of the user's **saved evaluations** (9), and it equals the sum of both breakdowns →
  every saved evaluation has exactly one pathway and one price category (no nulls allowed in `Evaluation`).
- `Recent products` / `Recent evaluations` = 3 most recent, ordered by creation date descending.
- Charts need both the **fixed category list** and the counts, so the frontend can render empty bars
  (0-value categories must appear) → the endpoint should return all enum values with counts, not only non-zero.

### SCR-23 / SCR-24 / SCR-25 — Profile (overview / edit / saved)

**SCR-23 — Overview.** H1 "Your wardrobe. Your world." Subline "Manage your products, evaluations and account details."

Left rail: `Overview` · `Prediction History` · `My Products` · `Account settings` · `Logout` (a second, in-page nav).

Identity card: avatar, **Nour Ahmed**, `nour@example.com · Cairo, Egypt`, `Sample profile · Buyer & seller`,
action **Edit profile**.

Two shortcut cards: `Prediction History` ("Review your price and usage evaluations." → **Open**),
`My Products` ("View, edit and evaluate your products." → **Open**).

Section `Account settings` → card labelled `Name · Email · Profile image` with **Manage settings**.
Standalone **Logout** button at the bottom (duplicate of the rail item).

**SCR-24 — Edit.** H1 "Make yourself at home." Fields: avatar (changeable), **Full name** `Nour Ahmed`,
**Email** `nour@example.com`, **City** `Cairo`. Actions **Save sample profile** (→ "Save changes"), **Cancel**.

**SCR-25 — Saved.** H1 "Your sample profile is updated." Body "Changes are simulated. No personal information has
been stored." Action **Back to Profile**.

**Derived rules:**
- Editable profile fields: **fullName, email, city, profileImage** — exactly four. No password change here.
- Email change is an identity change → must be unique-checked and, ideally, re-verified (OQ-29).
- `Buyer & seller` is a **static label**, not a field.
- The identity card shows `City, Country`; country is not an editable field → derived constant `Egypt` (OQ-30).

---

## 7. Cross-screen consistency findings

| # | Finding | Where it bites |
| --- | --- | --- |
| C1 | **Listing price is displayed on 5 surfaces but collected on 0.** | SCR-01, 06, 08, 09, 14 vs 11/16 → OQ-17 |
| C2 | Condition is entered as `1–5` and displayed as `Excellent`/`Good`/… | SCR-12/16 vs 01/06/08/09/21 → OQ-09 |
| C3 | Five product fields exist on detail only: description, measurements, fabric weight, fit, price | SCR-08 vs 11/16 → OQ-17 |
| C4 | Chips mix `category` and `type` values | SCR-06 |
| C5 | "Children" is a category without a chip; "Bags & accessories" is a landing-page grouping with no `type` equivalent | SCR-06, SCR-01 |
| C6 | Seller rating and review count are shown but never authored | SCR-08 → OQ-12 |
| C7 | "Repair / Donate / Recycle" (landing) ≠ "Reuse / Export / Recycle" (models) | SCR-01 → OQ-02 |
| C8 | Heart/favourite icon appears twice with no favourites screen | SCR-01, SCR-06 → OQ-04 |
| C9 | Nav item "Analytics" has no screen | shell → OQ-15 |
| C10 | Delete vs Remove wording, and the modal's buttons are not drawn | SCR-09/10 → OQ-21 |
| C11 | Demo/prototype disclaimers appear on 9 screens | must not be reproduced by the backend |
| C12 | `Colors` is plural ("Select colors") but every sample value is a single colour | SCR-11 vs all data → OQ-08 |
| C13 | Price category labels have no currency, while listing prices are all `EGP` | SCR-19/21 vs catalog → OQ-32 |
| C14 | `Evaluated on a demo date` — history needs a real timestamp and a display format | SCR-22 |
| C15 | The image-error screen still references "before analyzing" | legacy → SCR-15 |

---

## 8. What the screens prove about the backend

**Proven (implementable as specified):** authentication, profile CRUD, product CRUD with ownership, image upload with
format/size limits, the 16-attribute capture with all-mandatory validation, catalog search/filter/sort/pagination,
empty result handling, three evaluation modes, saved evaluations, prediction history with filters, dashboard aggregates.

**Not proven (must be decided):** listing price source, condition-label mapping, enum vocabularies for
brand/type/material/cut/pattern/colour, favourites, analytics, reviews, image editing, deletion semantics,
ML transport and failure behaviour, and 16 further items in [open-questions.md](./open-questions.md).

**Never to be reproduced server-side:** every "sample", "demo", "illustrative prototype", "no credentials are
collected", "changes are simulated" disclaimer. Those are design-review scaffolding.
