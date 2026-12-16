# Wedding Bonanza — Master Plan

Status: **Draft for approval. No implementation starts until this plan is approved.**
Scope: public website, guest invitation, customer portal, checkout and payments, admin portal, design system, motion, security, performance, testing and delivery.

---

## 0. How to read this plan

| Part | What it answers |
|---|---|
| 1 | What exists today and what is broken or missing |
| 2 | The business model and the end-to-end customer journey |
| 3 | Every page of the public site, the portal and the admin |
| 4 | Pricing, checkout, payments, orders and invitation lifecycles |
| 5 | Database design |
| 6 | API and backend architecture |
| 7 | Frontend architecture and reusable components |
| 8 | Design system |
| 9 | Page-by-page design and motion specifications |
| 10 | The realistic invitation-opening experience |
| 11 | Security, performance, SEO and accessibility |
| 12 | Delivery phases, tasks, dependencies and verification |
| 13 | Testing and QA strategy |
| 14 | Acceptance criteria per module |
| 15 | Decisions that need your confirmation |

---

## 1. Existing project analysis

### 1.1 What exists

| Area | Current state |
|---|---|
| Stack | Laravel 12 API, Sanctum bearer tokens, MySQL, database queue and cache. React 19, Vite 8, react-router 7, GSAP 3 with ScrollTrigger, Lenis, React Three Fiber, Zustand, Axios |
| Public site | `/` Home, `/themes`, `/samples` (redesigned last session); CMS-driven copy through `site_sections` |
| Guest invite | `/invite/:slug` with three theme experiences coded in React: Royal (incoming call, palace hero, scroll sections, petals, lanterns), Garden, Minimal. RSVP endpoint exists |
| Admin ("Studio") | `/admin`: Overview, Invitations + full editor (couple, family, events, venues, gallery, contacts, sections, overrides), Themes (token presets, clone), Media library, Marketing site CMS, Login page appearance, Settings. Draft, preview token, publish, snapshots and rollback, audit log |
| Auth | One `users` table. Admin roles `admin` and `super_admin`. Super admin credentials only in `backend/.env` |

### 1.2 Problems found

**A. Visual scale ("pages look zoomed in")**
Root cause is a mismatch between two sizing systems, not the browser zoom:

| | Studio (reference) | Public pages |
|---|---|---|
| Type sizing | Fixed `rem` steps; body 14–15 px; page titles ≤ 3.1 rem | Viewport-driven: `display-xl` = `clamp(3.1rem, 8.4vw, 8.2rem)`, `display-lg` = `5.6vw` |
| Content width | 1280 px max, 264 px sidebar | 1320 px wrap, full-bleed sections |
| Section height | Content height | Many sections forced to `100svh`; journey phone sized from viewport height |
| Header | Compact | 72 px |

On a typical laptop (1366–1536 CSS px wide, often Windows 125% scaling), `8.4vw` renders headlines at 110–130 px and the phone fills the full viewport height. The Studio stays fixed in rem, so it looks "right" while the public pages look magnified. The fix (Part 8.3) replaces vw-only sizing with a shared, capped fluid scale that uses Studio proportions as the anchor.

**B. "Tap to open" is not real**
- The home journey phone shows a flat screenshot (`ring-scene-mobile.webp`) that has the original guest UI baked into the pixels. That is the dark rectangle still visible around the pill in your screenshot.
- The "TAP TO OPEN" pill is a decorative `div`. It has no handler, so nothing happens on tap.
- The Samples envelope is CSS-only and plausible, but it is not a physical-feeling paper object: no seal break, no gatefold, no paper lighting, no transition into the live invitation.
- Clean layered assets already exist and are unused for this purpose: `ring-bg-mobile.webp`, `jewelry-box-cutout.png`, `couple-cutout.png`, the call heroes.

**C. No business layer**
- No prices on themes, no orders, payments, coupons, invoices or refunds.
- No customer accounts. Invitations have no owner (`invitations` has no `customer_id`).
- **Security risk:** `users.role` defaults to `'admin'` in migration `2026_12_04_090000`. Any future registration on that table would create admins. Customers must never share this table or default.
- Sample invites are hardcoded in `siteData.ts`, not admin-managed.

**D. Catalog model limits**
Themes are code "experiences" (royal, garden, minimal). Admin "create theme" only creates token presets. Admins cannot sell a new design without code. The plan separates **Experience** (code, a layout world) from **Design** (data, a sellable product built on an experience with its own tokens, art, price and category).

**E. Admin coverage**
There are no customers, orders, payments, coupons, banners, categories, roles/permissions, analytics, RSVP management or link management pages.

**F. Platform gaps**
- SEO: marketing pages are client-rendered with no per-page meta, OG images or sitemap.
- Performance: the 3D chunk is 928 KB (245 KB gzip). `index.css` still carries about 58 KB of legacy guest styles in the global bundle.
- Email is `MAIL_MAILER=log`; files are on the local disk.
- No automated tests cover the new surfaces. `PRODUCT.md` is on a legacy schema, `DESIGN.md` has no tokens, and the Impeccable hook is not installed.

---

## 2. Business concept and customer journey

### 2.1 Business model
Wedding Bonanza sells **digital wedding invitations delivered as a shareable link**.

- **Product unit:** one purchased *Design* = one *Invitation* with one primary live link, editable until the wedding plus a grace period.
- **Price:** set per design by the admin, with an optional compare-at (sale) price and sale window.
- **Add-ons** (optional, schema-ready from day one, can launch later):
  - Background music
  - Extra events beyond the included count
  - Personalised guest links (per-guest names)
  - Custom link slug
  - Extended validity
  - Remove "Made with Wedding Bonanza"
- **Coupons and promotions:** percentage or fixed amount, scoped to designs or collections, with usage limits.

### 2.2 End-to-end journey

```mermaid
flowchart LR
  A[Browse designs] --> B[Design detail]
  B --> C[View live demo]
  C --> B
  B --> D[Buy now]
  D --> E{Signed in?}
  E -- no --> F[Register or sign in<br/>inline on checkout]
  E -- yes --> G[Checkout]
  F --> G
  G --> H[Payment gateway]
  H -->|success, verified server-side| I[Order confirmed]
  H -->|failed or cancelled| J[Retry or change method]
  H -->|pending| K[Awaiting confirmation]
  K --> I
  I --> L[Invitation auto-provisioned]
  L --> M[Customise in My Studio]
  M --> N[Preview]
  N --> O[Publish]
  O --> P[Unique link + QR]
  P --> Q[Share via WhatsApp, Messenger, copy]
  Q --> R[Guests open, RSVP]
  R --> S[Customer sees RSVPs]
```

Conversion rules:
1. "Buy now" never loses intent. The chosen design and coupon survive sign-in and registration through `?design=slug&coupon=CODE` plus session storage.
2. Registration is inline on the checkout page (name, email, phone, password). There is no separate detour.
3. Price, what's included and the total are visible before any account is needed.
4. After payment the customer lands directly in an onboarding checklist: add names → add events → pick photos → preview → publish.

---

## 3. Complete page structure

### 3.1 Public website (`SiteShell`)

| Route | Page | Purpose |
|---|---|---|
| `/` | Home | Cinematic story, designs, how it works, pricing, CTA |
| `/themes` | Design gallery | Filterable, priced, buyable catalog (keeps the `/themes` URL) |
| `/themes/:slug` | Design detail | Showcase, price panel, includes, live demo, Buy now |
| `/samples` | Sample invites | Physical opening experience across real samples |
| `/pricing` | Pricing | Per-design prices, what's included, add-ons, FAQ |
| `/how-it-works` | Optional | Can merge into Home; kept as a route for SEO |
| `/faq`, `/contact` | Support | Contact form creates a support message in admin |
| `/terms`, `/privacy`, `/refund-policy` | Legal | **Required for payment-gateway merchant approval** |
| `/checkout?design=…` | Checkout | Inline auth, summary, coupon, pay |
| `/checkout/result?order=…` | Result | Success, pending, failed (polls verified status) |
| `/i/:slug` (alias of `/invite/:slug`) | Guest invite | The live invitation. The old route keeps working |

### 3.2 Customer portal (`PortalShell`, `/account`)

| Route | Page |
|---|---|
| `/account/login`, `/account/register`, `/account/forgot-password`, `/account/reset-password`, `/account/verify-email` | Auth |
| `/account` | Dashboard |
| `/account/invitations` | My invitations |
| `/account/invitations/:id` | Invitation hub: link, share, status, views, RSVPs |
| `/account/invitations/:id/studio` | My Studio editor (customer-scoped) |
| `/account/invitations/:id/guests` | RSVPs and guest list, CSV export |
| `/account/orders`, `/account/orders/:number` | Order history and detail, invoice PDF |
| `/account/profile` | Name, phone, avatar, language |
| `/account/security` | Password, active sessions, sign out everywhere, delete account |

### 3.3 Admin portal (`StudioShell`, `/admin`) — sidebar

```
OVERVIEW     Dashboard · Analytics
SALES        Orders · Payments & refunds · Coupons · Promotions & banners
CUSTOMERS    Customers · Support inbox
CATALOG      Designs · Pricing · Categories & collections · Sample invites · Experiences
INVITATIONS  Invitations · Links · RSVPs
CONTENT      Homepage · Pages · Testimonials & FAQ · Media library · Login page
SYSTEM       Team & roles · Settings · Email templates · Audit log · My profile
```

Each item is gated by permission. A role without the permission does not see the item.

---

## 4. Pricing, checkout, payments, orders and lifecycles

### 4.1 Pricing
- Each `design` has `price`, `compare_at_price`, `currency`, `sale_starts_at`, `sale_ends_at`, `is_purchasable`.
- Every change writes `design_price_history`, so the audit trail and analytics stay correct.
- The order stores a **price snapshot** per line. Later price changes never alter past orders.
- Display: price is shown on every card, the detail page, checkout and invoices. Sale prices show the struck compare-at price and an end date.
- All money is stored as **integer minor units** (poisha or cents), never floats.

### 4.2 Checkout flow (server-authoritative)
1. `POST /api/checkout/quote` `{design, addons[], coupon}` returns the server-computed lines, discount and total. The client never sends prices.
2. `POST /api/checkout` (customer-auth, idempotency key) does the following:
   - Creates an `order` (`pending_payment`) and its `order_items` snapshot.
   - Reserves the coupon.
   - Creates a `payment` (`initiated`).
   - Calls the gateway, which returns a redirect URL.
3. The customer pays on the gateway page.
4. The gateway calls back the **backend** (success, fail or cancel URLs plus the IPN/webhook).
   - The backend **verifies with the gateway's validation API** (amount, currency and transaction ID must match). A browser redirect alone is never trusted.
   - Every callback is logged to `payment_events`.
5. On verified success, run the order transition `paid`, then the fulfillment job:
   - Provision the invitation.
   - Email the receipt and invoice.
   - Notify the admin.
6. The backend redirects to `/checkout/result?order=WB-2027-000123`. The page polls `GET /api/account/orders/:number` until the status is final.

### 4.3 Payment gateway strategy
`PaymentGateway` interface with `initiate()`, `verify()`, `handleWebhook()` and `refund()`.

| Driver | Purpose | Phase |
|---|---|---|
| `SslCommerzGateway` | Bangladesh cards, bKash, Nagad, Rocket, net banking in one integration | Launch (recommended) |
| `ManualGateway` | bKash/bank transfer with the transaction ID entered by the customer and verified by an admin | Launch (fallback) |
| `StripeGateway` | International cards in USD | Later, optional |
| `BkashGateway` | Direct bKash tokenized checkout (lower fees) | Later, optional |

Sandbox and live credentials live only in `.env` or encrypted settings. They are never stored in the frontend or the repo.

### 4.4 Order lifecycle

```mermaid
stateDiagram-v2
  [*] --> pending_payment
  pending_payment --> paid: payment verified
  pending_payment --> payment_failed: gateway failed
  payment_failed --> pending_payment: retry
  pending_payment --> awaiting_verification: manual payment submitted
  awaiting_verification --> paid: admin approves
  awaiting_verification --> payment_failed: admin rejects
  pending_payment --> cancelled: customer cancels or 60 min timeout
  paid --> fulfilled: invitation provisioned
  fulfilled --> refunded: full refund
  fulfilled --> partially_refunded: partial refund
```

- `fulfilled` is reached automatically within seconds of `paid` by a queued job. The job is idempotent: one order produces exactly one invitation.
- Refunds unpublish the invitation (configurable) and record a `refunds` row.

### 4.5 Payment statuses
`initiated → pending → succeeded | failed | cancelled | expired`, plus `refunded` and `partially_refunded`. Every webhook is stored raw (redacted) with a signature or validation result. Duplicate callbacks are ignored by `(gateway, gateway_txn_id)` uniqueness.

### 4.6 Invitation lifecycle

```mermaid
stateDiagram-v2
  [*] --> provisioned: order fulfilled
  provisioned --> editing: customer opens studio
  editing --> live: publish (snapshot)
  live --> editing_live: edits saved as draft
  editing_live --> live: publish again
  live --> paused: customer or admin pauses
  paused --> live
  live --> expired: wedding date + grace period
  expired --> live: extension add-on
  live --> archived: refund or admin
```

- A draft is never visible publicly. Preview uses the existing signed preview token.
- Publishing creates a `content_snapshot`, so rollback works for customers too (last 10 versions).

### 4.7 Unique links
- Default slug: `aria-julian-2027`, generated from the names, unique and editable once (more with the add-on). The reserved-word list blocks `admin`, `account` and similar.
- Changing the slug keeps the old one in `invitation_links` as a **301 redirect**, so links already shared never break.
- The link hub provides:
  - Copy button with confirmation toast
  - QR code PNG/SVG download
  - WhatsApp, Messenger and native Web Share buttons
  - Per-link view counts
- Per-invitation OG image (couple names on the design art) for rich WhatsApp/Facebook previews.
- Optional later: personalised guest links `/i/:slug?g=token` that greet each guest by name.

---

## 5. Database architecture

Existing tables are kept. New tables and changes:

### 5.1 Identity
| Table | Key columns |
|---|---|
| `customers` (new, separate from admins) | id, name, email unique, phone, password, email_verified_at, avatar, locale, status (active/suspended), last_login_at, timestamps, soft deletes |
| `customer_password_resets` | email, token, created_at (own password broker) |
| `users` (admins) | **change default `role` to null and require an explicit role**; add status, avatar, two_factor_secret (later) |
| `roles`, `permissions`, `role_permission`, `user_role` | RBAC (or `spatie/laravel-permission`, recommended) |

Separate tables give separate Sanctum token models, separate guards and zero chance of a customer token reaching admin routes. Both models are Sanctum-tokenable; tokens carry abilities `customer:*` or `admin:*`.

### 5.2 Catalog
| Table | Key columns |
|---|---|
| `experiences` | id, key (`royal`, `garden`, `minimal`), name, capabilities json, section_registry json (registers the code worlds; replaces implicit slugs) |
| `designs` (evolves `themes`) | id, experience_id, slug, name, tagline, description, tokens json, art json (cover, scene, ornament, poster, preview video), price, compare_at_price, currency, sale_starts_at, sale_ends_at, is_purchasable, status (draft/published/archived), featured, sort_order, demo_invitation_id, seo json |
| `design_price_history` | design_id, old/new price, changed_by, reason |
| `categories` + `category_design` | Wedding type, culture, mood |
| `collections` + `collection_design` | Curated sets ("Royal Nights", "Garden Days") with cover and sort order |
| `addons` | key, name, price, type (boolean, quantity), is_active |
| `sample_invites` | design_id, demo_invitation_id, edition name, couple names, date line, place, paper/ink/accent, envelope colour, seal monogram, sort, published |

Migration path: `themes` is renamed in place to `designs` with new columns, keeping IDs so existing invitations stay linked. Model alias `Theme` → `Design` during the transition.

### 5.3 Commerce
| Table | Key columns |
|---|---|
| `orders` | id, number (`WB-2027-000123`), customer_id, status, currency, subtotal, discount_total, tax_total, total (minor units), coupon_id, coupon_code, notes, placed_at, paid_at, fulfilled_at, cancelled_at, meta, ip, user_agent |
| `order_items` | order_id, type (design/addon), design_id/addon_id, name_snapshot, unit_price, quantity, total |
| `payments` | order_id, gateway, gateway_txn_id unique per gateway, status, amount, currency, method (card/bkash/nagad…), paid_at, failure_reason, raw redacted json |
| `payment_events` | payment_id, type, payload (redacted), verified bool, created_at |
| `refunds` | payment_id, amount, reason, status, processed_by, gateway_ref |
| `coupons` | code unique, type (percent/fixed), value, min_subtotal, max_discount, starts_at, ends_at, usage_limit, per_customer_limit, scope (all/designs/collections) json, is_active |
| `coupon_redemptions` | coupon_id, order_id, customer_id, amount |
| `invoices` | order_id, number (sequential), issued_at, pdf_path |
| `idempotency_keys` | key, customer_id, response hash, expires_at |

### 5.4 Invitations
| Change | |
|---|---|
| `invitations` | add `customer_id` (nullable for admin-made demos), `order_id`, `design_id` (renamed from theme_id), `lifecycle` (provisioned, editing, live, paused, expired, archived), `expires_at`, `published_at`, `entitlements` json (from add-ons) |
| `invitation_links` | invitation_id, slug unique, is_primary, redirects_to, created_at |
| `invitation_views` | invitation_id, day, views, unique_visitors (daily rollup; raw hits hashed, no PII) |
| `rsvps` | add `guest_link_id` (later), `source` |

### 5.5 Content and marketing
| Table | Purpose |
|---|---|
| `site_sections` (exists) | Homepage sections; add section types `pricing`, `testimonials`, `faq`, `collections` |
| `pages` | Legal, FAQ and about pages with rich content, SEO and status |
| `banners` | title, body, cta, placement (top bar, home hero, themes), audience, starts/ends, priority |
| `testimonials` | couple, quote, photo, design_id, published |
| `faqs` | question, answer, group, sort |
| `support_messages` | name, email, subject, body, status, customer_id nullable |
| `email_templates` | key, subject, body (markdown), variables |
| `settings` (key-value, typed, cached) | Brand, contact, currency, tax, invoice prefix, validity days, slug rules, SEO defaults, analytics IDs, gateway toggles (secrets encrypted) |

### 5.6 Relationships (core)

```mermaid
erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_ITEM : contains
  ORDER ||--o{ PAYMENT : has
  PAYMENT ||--o{ PAYMENT_EVENT : logs
  PAYMENT ||--o{ REFUND : may_have
  ORDER ||--o| INVITATION : fulfills
  CUSTOMER ||--o{ INVITATION : owns
  DESIGN ||--o{ INVITATION : styles
  EXPERIENCE ||--o{ DESIGN : renders
  DESIGN }o--o{ CATEGORY : in
  DESIGN }o--o{ COLLECTION : in
  INVITATION ||--o{ INVITATION_LINK : addressed_by
  INVITATION ||--o{ RSVP : receives
  INVITATION ||--o{ INVITATION_VIEW : tracked_by
  COUPON ||--o{ COUPON_REDEMPTION : used_in
  ORDER ||--o| INVOICE : billed_by
```

---

## 6. API and backend architecture

### 6.1 Structure
```
app/
  Domain/
    Catalog/      Design, Experience, Category, Collection, Addon, PricingService
    Commerce/     Order, OrderItem, Payment, Refund, Coupon, CheckoutService,
                  OrderStateMachine, Gateways/{PaymentGateway, SslCommerz, Manual, Stripe}
    Invitations/  Invitation, InvitationLink, ProvisioningService, PublishService, SlugService
    Customers/    Customer, CustomerAuthService
    Content/      Page, Banner, Testimonial, Faq, SiteSection
  Http/Controllers/Api/{Public,Account,Admin,Webhooks}
  Http/Requests/   one FormRequest per write endpoint
  Http/Resources/  API Resources (no raw models in responses)
  Policies/        CustomerOwnsInvitation, CustomerOwnsOrder, admin permission policies
  Jobs/            FulfillOrder, SendReceipt, GenerateInvoicePdf, GenerateOgImage,
                   ExpireInvitations, CancelStaleOrders, RollupViews
  Events/Listeners OrderPaid, OrderRefunded, InvitationPublished
```

### 6.2 Endpoints (summary)

**Public**
- `GET /api/site`
- `GET /api/designs?category=&collection=&min=&max=&sort=&page=`
- `GET /api/designs/:slug`, `GET /api/categories`, `GET /api/collections`
- `GET /api/samples`, `GET /api/pages/:slug`, `GET /api/banners?placement=`
- `GET /api/invitations/:slug` (+ redirect info), `POST /api/invitations/:slug/rsvp`, `POST /api/invitations/:slug/view` (throttled)
- `POST /api/contact`

**Customer auth**
- `POST /api/account/register|login|logout`
- `POST /api/account/password/forgot|reset`
- `POST /api/account/email/verify|resend`

**Checkout**
- `POST /api/checkout/quote`, `POST /api/checkout`, `POST /api/checkout/:order/retry`
- `POST /api/checkout/:order/manual-proof`

**Webhooks**
- `POST /api/webhooks/sslcommerz/ipn`
- `GET|POST /payments/sslcommerz/{success,fail,cancel}` (web routes that verify and then redirect)

**Account** (auth `customer`)
- `GET/PUT /api/account/profile`, `PUT /api/account/password`, `GET/DELETE /api/account/sessions`
- `GET /api/account/orders`, `GET /api/account/orders/:number`, `GET /api/account/orders/:number/invoice`
- `GET /api/account/invitations`, `GET /api/account/invitations/:id`
- `PUT /api/account/invitations/:id/{couple,events,venues,gallery,contacts,sections,overrides}` (reuses the nested resource logic behind ownership policies)
- `POST /api/account/invitations/:id/{preview-token,publish,pause,resume,rollback}`
- `PUT /api/account/invitations/:id/slug`, `GET /api/account/invitations/:id/qr`
- `GET /api/account/invitations/:id/rsvps` (+ `?format=csv`), `GET /api/account/invitations/:id/stats`
- `POST /api/account/uploads` (quota per invitation)

**Admin** (auth `admin` + permission)
- Existing routes are kept.
- New CRUD: designs, pricing (bulk), categories, collections, addons, samples, experiences (read), customers (+suspend, impersonate read-only), orders (+status actions, notes, resend receipt), payments (+verify manual, refund), coupons, banners, pages, testimonials, faqs, support messages, team/roles, settings groups, email templates, analytics, invitation links, RSVPs.

### 6.3 Backend rules
- All list endpoints are paginated (cursor or page), with server-side search, filter and sort whitelists.
- Every state change goes through a service plus a state machine. Controllers stay thin.
- Every admin write is recorded in `audit_logs` (exists).
- Queued jobs on the database queue now; Redis recommended in production. Scheduler: cancel stale orders (60 min), expire invitations, roll up views, prune tokens.

---

## 7. Frontend architecture

### 7.1 Structure
```
src/
  app/            routes.tsx (lazy route groups), providers (QueryClient, Toaster)
  design-system/  tokens.css, type.css, motion.ts, breakpoints.ts
  ui/             Button, IconButton, Field, Input, Select, Combobox, Textarea, Checkbox,
                  Switch, Radio, DatePicker, Dialog, Drawer, Sheet, Popover, Tooltip, Tabs,
                  DataTable, FilterBar, Pagination, Badge, StatusPill, Price, Stat, Chart,
                  EmptyState, Skeleton, Toast (sonner), CopyField, QrCode, Stepper, Avatar
  site/           SiteShell, sections, InviteCard, InviteOpening (Part 10), DesignCard3D
  portal/         PortalShell, dashboard, invitation hub, studio, orders
  admin/          StudioShell, module pages (one folder per sidebar item)
  guest/          experiences (royal, garden, minimal), unchanged composition
  lib/            api clients (public, account, admin), money, dates, slug, validation
  stores/         adminAuth, customerAuth (separate token keys)
```

### 7.2 Decisions
| Concern | Choice | Why |
|---|---|---|
| Server state | **TanStack Query** | Caching, pagination, optimistic updates and invalidation for portal and admin |
| Forms | **react-hook-form + zod** | Fast forms; zod schemas mirror backend FormRequests |
| Toasts | **Sonner** | Already covered by a project skill |
| Tables | Headless `DataTable` over TanStack Table | Server-side sort, filter and paginate; column visibility; row actions; bulk select |
| Charts | Lightweight SVG charts (or `recharts`, lazy, admin chunk only) | Keeps public bundles clean |
| Motion | GSAP + ScrollTrigger (scroll stories), CSS transitions (UI), View Transitions API (route and shared element) | One tool per job |
| 3D | R3F only where a real 3D object pays off (home hero cards, design detail turntable). Physical paper interactions use **CSS 3D + GSAP** for crisp, accessible text | Lighter, sharper text |
| Code splitting | Route groups: site, portal, admin, guest; three.js only in its own chunk, loaded on intent | Smaller public bundle |
| Auth | Separate `customerAuth` and `adminAuth` stores, token keys and Axios instances; 401 interceptor per surface | No cross-surface leakage |

### 7.3 Shells
- **SiteShell:** transparent header that becomes glass on scroll; footer; Lenis; route transitions.
- **PortalShell:** same brand as the public site, lighter canvas; top nav on mobile, side nav ≥ 1024.
- **StudioShell:** the current admin shell extended with grouped permission-aware nav, command palette (Ctrl/Cmd + K), global search and notifications.

---

## 8. Design system

### 8.1 Identity
"After Dark Atelier": midnight ink, ivory paper, champagne gold, burgundy depth, blush palace art as the warm counterpoint. Public pages are dark and cinematic; the portal and admin use the ivory canvas with the same type and accent.

### 8.2 Tokens (single source: `design-system/tokens.css`)

**Colour**
| Token | Value | Use |
|---|---|---|
| `--ink-950/900/800/700` | `#0c0809 / #151012 / #1e1618 / #2a2023` | Public backgrounds, layered depth |
| `--ivory-50/100/200` | `#fbf8f3 / #f4efe6 / #ebe3d6` | Text on dark, portal canvas |
| `--paper` | `#f7f2ea` | Cards, invites |
| `--gold-300/500/700` | `#dfc07a / #c5a059 / #8f6a35` | Accent, primary CTA, focus |
| `--burgundy-700` | `#4a0e1f` | Brand depth, seals |
| `--blush-200` | `#f2cfc7` | Palace art tie-in |
| Semantic | success `#2f6b45`, warning `#a86b12`, danger `#9b2c2c`, info `#2f5d7c` | Status pills, alerts (contrast ≥ 4.5:1 on their backgrounds) |

**Typography**
- Display: Cormorant Garamond (300–600, italic for emphasis).
- UI and body: Outfit (400–600).
- Wordmark only: Fraktur.
- Numerals: `font-variant-numeric: lining-nums tabular-nums` in tables, prices and stats.

### 8.3 Unified scale (fixes the zoom problem)
Anchor: Studio proportions (base 15–16 px, page title ≈ 3 rem). Fluid steps grow with width but are **capped by viewport height** so short laptop screens never get giant type.

| Step | Value | Typical use |
|---|---|---|
| `--fs-display-1` | `min(clamp(2.75rem, 1.6rem + 3.2vw, 5.25rem), 11svh)` | Home hero only |
| `--fs-display-2` | `min(clamp(2.25rem, 1.5rem + 2.2vw, 3.75rem), 8.5svh)` | Section titles |
| `--fs-display-3` | `clamp(1.75rem, 1.3rem + 1.2vw, 2.5rem)` | Sub-sections, admin page titles |
| `--fs-title` | `1.375rem` | Card titles |
| `--fs-body-lg` | `1.125rem` | Ledes |
| `--fs-body` | `1rem` public / `0.9375rem` portal and admin | Body |
| `--fs-small` | `0.8125rem` | Meta |
| `--fs-label` | `0.6875rem`, tracking 0.22em, uppercase | Kickers, table headers |

Layout constants:
- `--container: 1240px` (public, portal and admin content all align to this; Studio content area max 1280 remains).
- `--gutter: clamp(1rem, 3vw, 2.5rem)`.
- `--section-y: clamp(4rem, 3rem + 5vw, 8rem)`.
- Hero: `min-height: min(100svh, 880px)`.
- **No other section is forced to 100svh** except pinned scroll stages, which pin a frame of `min(100svh, 860px)`.
- Media sized by width with `max-height` caps (journey phone ≤ 560 px tall, envelope stage ≤ 620 px).
- Header 64 px everywhere (Studio top bar matches).

Verification matrix for scale:

| Width × height (CSS px) | Represents |
|---|---|
| 1280 × 720 | Small laptop |
| 1366 × 768 | Common laptop |
| 1440 × 900 | MacBook Air |
| 1536 × 864 | 1920 at 125% Windows scaling |
| 1920 × 1080 | Desktop |
| 2560 × 1440 | Large desktop |
| 1024 × 768 and 768 × 1024 | Tablet, both orientations |
| 390 × 844 and 360 × 740 | Phones |

The acceptance check: page-title size, body size, container width and header height on Home, Themes and Samples sit within ±10% of the Studio equivalents at every size.

### 8.4 Spacing, radius, elevation, glass
- Spacing on a 4 px base: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Radius: `--r-xs 4` (inputs, tags), `--r-sm 8`, `--r-md 14` (cards, Studio default), `--r-lg 24` (feature panels), `--r-pill 999`. Paper invites use 2–3 px (real paper).
- Shadows, warm-tinted, never grey:
  - `paper`: 0 1px 2px rgba(20,10,8,.12), 0 8px 24px -8px rgba(20,10,8,.25)
  - `lifted`: 0 24px 48px -16px rgba(20,10,8,.45)
  - `floating`: 0 40px 80px -24px rgba(0,0,0,.6)
- **Glass, one recipe, used sparingly.** Only over imagery or video, never card-on-card:
  - `background: rgba(20,16,15,.5)`, `backdrop-filter: blur(16px) saturate(1.2)`, 1 px inner border `rgba(244,239,230,.14)`, highlight gradient on the top edge.
  - Used for the scrolled header, floating music/RSVP bar on guest invites, the in-phone prompts, quick-view dialogs and the checkout summary over the hero art.
  - Fallback without `backdrop-filter`: solid `rgba(20,16,15,.88)`.
- Lighting: one warm key light direction (top-left) used consistently by shadows, foil sheen and the 3D lights.

### 8.5 Motion tokens
| Token | Value | Use |
|---|---|---|
| `--d-instant` | 120 ms | Press feedback |
| `--d-fast` | 200 ms | Hover, toggles |
| `--d-base` | 320 ms | Dialogs, drawers, tabs |
| `--d-slow` | 600 ms | Section reveals |
| `--d-cinematic` | 900–1400 ms | Hero, opening sequences |
| `--ease-out` | `cubic-bezier(0.16,1,0.3,1)` (expo-out) | Entrances |
| `--ease-in-out` | `cubic-bezier(0.65,0,0.35,1)` | Moves between states |
| `--ease-ui` | `cubic-bezier(0.2,0,0,1)` | UI |
| Spring (GSAP) | `elastic.out(1, 0.75)` only for the seal pop | One playful moment |

Rules:
- Admin and portal motion stays ≤ 320 ms, with no scroll effects.
- Every animation is interruptible.
- Reduced motion swaps every transform/scrub for opacity crossfades ≤ 200 ms and disables parallax, pinning and autoplay.

### 8.6 Breakpoints
`480, 768, 1024, 1280, 1536`, mobile-first. Container queries for cards and invite components.

### 8.7 Loading and states
- Route transitions: View Transitions API crossfade with a shared element (design card → detail hero). Fallback: 200 ms fade.
- Skeletons match final layout geometry (no layout shift), with a quiet ivory shimmer.
- Every data view defines loading, empty (with next action), error (with retry) and partial states.
- Buttons show an inline spinner and are disabled while submitting; forms keep input on error.

---

## 9. Page-by-page design and motion specifications

Principle: **each section gets the motion its content needs, never one effect everywhere.**

### 9.1 Home
| # | Section | Content | Motion |
|---|---|---|---|
| 1 | **Hero — "The Opening"** | Headline, lede, Buy/Browse CTAs, live price "from ৳X" | Envelope on velvet. **Pinned scroll-scrubbed opening (≈180vh):** seal lifts, flap opens, card rises toward the camera, headline lines unmask in step. Pointer tilt ±6°. Static frame with reduced motion |
| 2 | Trust line | Real numbers only (invitations sent, RSVPs) from analytics; hidden until real | Count-up once on enter |
| 3 | **Guest journey** (exists, upgraded) | Four moments | Pinned phone; screens are **live layered components** (Part 10.3) instead of screenshots; prompts are real buttons that play each moment; step text crossfades, progress rail scrubs |
| 4 | **Design worlds — horizontal travel** | Featured designs with price and Buy | Pinned; vertical scroll drives a horizontal track; each card parallax-shifts its art inside the frame; active card lifts in Z |
| 5 | How it works | Browse → Buy → Customise → Share → RSVP | SVG path draws between five steps as you scroll; each icon morphs in |
| 6 | Pricing | Price range, what's included, add-ons | Cards stagger 60 ms on enter; included items tick in |
| 7 | Testimonials | Real couples (admin-managed) | Slow marquee that pauses on hover/focus; reduced motion makes it a static grid |
| 8 | **Finale — video-like palace** | Final CTA | Layered parallax depth: sky, palace, arch, couple cutout, petals at four speeds; lantern light sweeps; headline scales from 0.94 → 1 |
| 9 | FAQ + footer | | Accordion height transitions |

### 9.2 Themes (design gallery)
- **Header:** title, count, category chips, collection tabs, price range, sort (featured, newest, price), search. URL-synced, keyboard accessible, mobile filter sheet.
- **Grid:** `DesignCard3D`:
  - Paper card with arch art, name and price.
  - Pointer tilt ±8° with a specular sheen that follows the cursor; the art parallaxes inside the frame.
  - Hover plays a 3 s muted preview loop (pre-rendered, poster first).
  - Touch: tap to flip and show the includes, with Buy and Demo actions.
- **Filtering:** GSAP Flip reorders cards smoothly; entering cards rise with a 40 ms stagger.
- **Quick view:** a dialog opened with a shared-element transition from the card, showing a gallery of the design's screens, the price and Buy now.
- **Design detail `/themes/:slug`:**
  - Pinned showcase where the device frame cycles the design's real sections as you scroll.
  - Sticky price panel with the includes list, add-ons, Buy now and View live demo.
  - Optional R3F turntable of the paper invitation.
  - Related designs.

### 9.3 Sample invites
- Stage: a lit desk surface (velvet or linen per design) with a stack of envelopes, one per sample, each in its design's colour with its own wax monogram.
- **Choosing:** the selected envelope slides forward while the others fan back.
- **Opening:** the full physical sequence in Part 10.1.
- **Inside:** gatefold card opens; "Enter the live invitation" plays a page-turn transition into the real `/i/:slug` demo in full screen, with a close button back to the desk.
- Navigation: arrows, swipe, keyboard, thumbnails and a "next sample" peek; the aria-live label announces the edition.

### 9.4 Studio (admin) and My Studio (customer)
- Keep the current Studio proportions exactly: 264 px sidebar, 15 px base, 1280 max content, 64 px top bar.
- **Editor layout (shared by admin and customer):** three panes.
  - Left: section list with drag-to-reorder and visibility toggles.
  - Centre: live preview in a device frame (phone/tablet/desktop toggle, zoom fit).
  - Right: inspector with grouped fields per section.
- Autosave with a status indicator ("Saved 3 s ago"), undo/redo, keyboard shortcuts, publish bar with diff summary.
- Mobile: the panes become tabs (Content · Preview · Style).
- Motion: panel slides 240 ms, preview updates crossfade, never on scroll.

### 9.5 Customer portal
- **Dashboard:**
  - Hero card of the live invitation (cover art, link with copy, QR, views today, RSVP count).
  - Setup checklist with progress ring until published.
  - Recent RSVPs.
  - Order summary.
- **Invitation hub:** status pill, link manager (copy, QR, share, change slug), stats sparkline, RSVP table, pause/resume, preview and edit.
- **Orders:** table plus detail with timeline (placed → paid → fulfilled), invoice download, payment method, support link.
- **Profile and security:** clean forms, session list, delete-account flow with confirmation.
- Visual: ivory canvas, gold accents and the display type, matching the brand of the public site.

### 9.6 Admin portal
Common page pattern:
- Header (title, description, primary action) and KPI strip where useful.
- `FilterBar` (search, filters, saved views) above a `DataTable` (sortable columns, row actions, bulk actions, pagination with page size, CSV export).
- Detail drawer or full page; create/edit in a dialog (small forms) or a page (large forms).
- Destructive actions confirm with a typed name for irreversible deletes; soft delete and restore where possible.

Module specs:

| Module | Purpose | Table columns | Filters | Actions | Forms and details |
|---|---|---|---|---|---|
| **Dashboard** | Business health at a glance | — | Date range | — | KPIs (revenue, orders, conversion, AOV, new customers, live invites, RSVPs), revenue chart, orders needing attention (manual verification, failed), top designs, recent activity |
| **Analytics** | Deeper trends | Design performance table | Date range, design, category | Export | Funnel (views → demo → checkout → paid), revenue by design/method, coupon impact, invite views |
| **Orders** | Fulfil and support purchases | Number, customer, design, total, status, payment, date | Status, date, design, gateway, coupon, amount range | View, resend receipt, mark cancelled, add note, refund (via payment) | Detail: items, totals, payment attempts, timeline, invitation link, notes, audit |
| **Payments & refunds** | Money trail | Txn ID, order, method, amount, status, date | Status, gateway, method, date | Verify manual payment (approve/reject with reason), refund full/partial, view raw event | Event log, refund dialog with amount validation |
| **Coupons** | Promotions | Code, type, value, uses/limit, window, status | Active, expired, scope | Create, edit, duplicate, deactivate, delete (unused only) | Form with scope picker, limits, live preview of discount |
| **Promotions & banners** | Site messaging | Title, placement, window, status, priority | Placement, status | Create, edit, schedule, reorder | Live preview in placement |
| **Customers** | Accounts | Name, email, phone, orders, spend, invitations, joined, status | Status, has order, date | View, suspend/reactivate, resend verification, reset password email, export | Profile, orders, invitations, RSVPs summary, notes, audit |
| **Support inbox** | Contact messages | From, subject, status, date | Status | Reply via email, assign, close | Thread view |
| **Designs** | Sellable products | Cover, name, experience, categories, price, status, sales | Status, experience, category, collection | Create, edit, duplicate, publish/unpublish, archive, set featured, reorder | Tabs: Overview, Art & media, Tokens (live preview), Sections defaults, Pricing, SEO, Demo invitation |
| **Pricing** | Fast price management | Design, price, compare-at, sale window, purchasable | Status, on sale | Inline edit, bulk % change, schedule sale | Price history per design |
| **Categories & collections** | Navigation | Name, slug, designs count, sort | — | CRUD, drag reorder, assign designs | Cover image for collections |
| **Sample invites** | `/samples` content | Edition, design, couple, published, sort | Design | CRUD, reorder, preview opening | Envelope colour, seal monogram, paper/ink, demo invitation link |
| **Experiences** | Code worlds registry (read-mostly) | Key, name, capabilities, designs using it | — | View, toggle availability | Read-only section registry |
| **Invitations** | All invitations | Couple, owner, design, lifecycle, link, views, RSVPs, expires | Lifecycle, design, owner type, expiry | Open editor, preview, pause, extend, transfer owner, archive | Existing editor, plus owner, order and entitlements |
| **Links** | Link control | Slug, invitation, primary, redirects, views | Primary/redirect | Change slug, add redirect, disable, QR | Conflict-safe slug editor |
| **RSVPs** | Responses | Guest, invitation, attendance, count, date | Invitation, attendance, date | Export CSV, mark confirmed, delete spam | — |
| **Homepage** | Section CMS (exists) | Section list | — | Reorder, toggle, edit, preview, publish, rollback | Exists, extended with new section types |
| **Pages** | Legal, FAQ, about | Title, slug, status, updated | Status | CRUD, publish | Rich text, SEO |
| **Testimonials & FAQ** | Social proof | Couple/question, design, published | Published | CRUD, reorder | — |
| **Media library** | Assets (exists) | Grid/list | Folder, type, owner | Upload, replace, alt text, delete with usage check | Usage list |
| **Login page** | Exists | — | — | Exists | Exists |
| **Team & roles** | Admin access | Name, email, role, last login, status | Role, status | Invite admin (email link), change role, suspend, remove | Role editor: permission matrix by module (view/create/edit/delete/publish/refund) |
| **Settings** | System | — | — | Save per group | Groups: General, Brand, Commerce (currency, tax, invoice prefix), Payments (gateway toggles, sandbox/live, credentials encrypted, never re-displayed), Email (from, test send), Invitations (validity, grace, slug rules, reserved words), SEO, Integrations (analytics, pixel) |
| **Email templates** | Customer emails | Key, subject, updated | — | Edit, preview, send test | Receipt, verification, reset, invite published, payment failed, refund |
| **Audit log** | Accountability (exists) | Who, action, subject, IP, time | User, action, date | View diff | — |
| **My profile** | Self | — | — | Update name, avatar, password, 2FA (later) | — |

Default roles: **Super admin** (everything, cannot be removed), **Admin** (all except team, payments settings), **Manager** (catalog, content, orders), **Finance** (orders, payments, refunds, analytics), **Support** (customers, orders read, invitations, RSVPs, inbox), **Editor** (content, media, samples).

---

## 10. The realistic invitation-opening experience

### 10.1 Physical opening sequence (Samples page, and reusable component `InviteOpening`)
Built with **CSS 3D + GSAP timelines** on real DOM layers (sharp text, accessible, light), not screenshots.

| Beat | Duration | What happens | Craft details |
|---|---|---|---|
| 0. Rest | idle | Envelope on a surface; soft key light; breathing highlight on the seal | Paper grain texture, deckled flap edge, contact shadow; pointer tilt ±6° moves the light and the shadow offset together |
| 1. Seal | 380 ms | Tap/click/Enter on the wax seal: it presses in (scale .94), cracks into two halves that rotate and drop | Optional 10 ms haptic on mobile (`navigator.vibrate`); soft paper sound if audio enabled |
| 2. Flap | 700 ms, in-out | Flap hinges open (rotateX 0 → −180°) with its liner revealed; the shadow under the flap travels | Liner pattern per design; hinge shading gradient |
| 3. Rise | 900 ms, expo-out | The card slides up out of the pocket, clears it and switches stacking order cleanly | Card edge highlight; envelope pocket occludes the card until clear |
| 4. Present | 700 ms | Envelope sinks and softens (scale + opacity, no blur on mobile); card comes forward to the viewer | Depth via translateZ and shadow growth |
| 5. Unfold | 1000 ms | Gatefold card opens: two panels rotate ±180° on their edges, revealing names, date, venue and the events | Foil text with a sheen that follows the pointer/tilt; letterpress via layered shadows |
| 6. Invite | — | "Enter the celebration" button; page-turn transition into the live invitation | Focus moves to the button; Escape returns |

Rules:
- Every beat is interruptible; a **Skip** control jumps to the open state; tapping again during the sequence completes it.
- Works with mouse, touch (tap and swipe-up on the flap) and keyboard; `aria-live` narrates "Invitation opened".
- Reduced motion: three crossfaded states (closed → card → open), ≤ 200 ms each.
- Performance: only `transform`/`opacity` animate; layers promoted only during the sequence; images in AVIF/WebP with explicit sizes; target 60 fps on a mid-range Android.

### 10.2 Live invitation entry
After the opening, the real guest experience loads (preloaded during beats 3–5) behind a page-turn mask, so there is no spinner between the paper and the live invite.

### 10.3 Home journey phone (fixes the broken Tap to Open)
The four screens become **live layered mini-scenes built from clean assets**, not baked screenshots:
1. **Ring box:** `ring-bg-mobile` + `jewelry-box-cutout` layers. The "Tap to open" button is real: the box lifts with a glow, the lid area flashes, and a mini card rises.
2. **Call:** a live mini version of `IncomingCall` (names, ringing pulse). The "Swipe to answer" slider really drags.
3. **Terrace:** palace layers with parallax inside the phone; auto-scrolling section preview.
4. **RSVP:** a working mini RSVP card (Attending/Not attending toggle, confetti-free gold check).

Each screen is interactive on tap and also advances with scroll. "Try the full invitation" opens the real demo.

---

## 11. Security, performance, SEO and accessibility

### 11.1 Security
- Separate customer and admin auth (tables, guards, token abilities, Axios instances, storage keys). Admin routes require the `admin:*` ability **and** a role permission.
- Fix `users.role` default; seeders create admins explicitly; registration exists only for customers.
- Passwords: bcrypt/argon, minimum 8 characters with breach check (`Password::uncompromised()`); email verification required before checkout payment (configurable); throttled login, register, reset and RSVP endpoints.
- Tokens: short-lived customer tokens (7 days, sliding) with revocation on password change; optional cookie-based SPA auth for the portal later.
- Authorization by policies on every account resource (`customer_id` match); IDs exposed as UUID/number, not sequential IDs, where guessable.
- Payments: server-side quote and verification; amount and currency matched against the order; IPN validation; idempotency keys; duplicate transaction guard; secrets in `.env`/encrypted settings; webhook endpoints CSRF-exempt but validated; no card data touches our servers.
- Input validation by FormRequests and zod; uploads validated by MIME sniffing, size and dimensions, stored with random names, images re-encoded.
- HTTP headers: CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, frame-ancestors (except the invite embed for previews).
- Privacy: RSVP data visible only to the owner and permitted admins; CSV export logged; account deletion anonymises orders (kept for accounting).
- Audit log for every admin write and every customer publish/slug change.

### 11.2 Performance budgets
| Metric | Public pages | Portal/Admin |
|---|---|---|
| LCP (4G mid-range phone) | ≤ 2.5 s | ≤ 2.5 s |
| INP | ≤ 200 ms | ≤ 200 ms |
| CLS | ≤ 0.05 | ≤ 0.05 |
| Initial JS (gzip) | ≤ 170 KB | ≤ 220 KB per shell |
| Animation | 60 fps desktop, ≥ 50 fps mid Android | — |

Tactics:
- Route-group code splitting; three.js loaded on idle or intent only; move legacy guest CSS out of the global bundle.
- Responsive images (AVIF/WebP, `srcset`, explicit dimensions); preview videos ≤ 600 KB, poster first, play only in view.
- ScrollTrigger instances created per section and killed on unmount; `IntersectionObserver` pauses off-screen canvases (already done for the hero).
- `content-visibility: auto` on long sections; preload fonts with `font-display: swap` and metric-matched fallbacks.
- API: eager loading, indexes on foreign keys and status/date columns, cached public catalog responses (invalidate on publish).

### 11.3 SEO
- Prerender public routes at build (static HTML snapshots for `/`, `/themes`, `/themes/:slug`, `/samples`, `/pricing`, legal pages) or serve them through Laravel with injected meta. Recommended: build-time prerender plus Laravel meta for design detail pages.
- Per-page `<title>`, description, canonical, Open Graph and Twitter cards (React 19 metadata hoisting).
- JSON-LD: `Organization`, `Product` with `Offer` per design (price, currency, availability), `FAQPage`.
- `sitemap.xml` and `robots.txt` generated from published designs and pages; guest invites are `noindex` by default (privacy).

### 11.4 Accessibility (WCAG 2.2 AA)
- Contrast ≥ 4.5:1 text, ≥ 3:1 UI; visible gold focus rings everywhere.
- Every interaction keyboard-operable (opening sequence, tilt cards, sliders, tables, dialogs with focus trap and return).
- Pinned and horizontal scroll sections keep a logical DOM order and remain readable without animation.
- Reduced motion fully honoured; no autoplay audio; captions for any narrative video.
- Forms: labels, inline errors linked by `aria-describedby`, error summary on submit.

### 11.5 Cross-browser
Latest two versions of Chrome, Edge, Firefox and Safari (macOS and iOS), plus Samsung Internet. Fallbacks for `backdrop-filter`, View Transitions and container queries.

---

## 12. Delivery phases

Each phase lists **what**, **how it works**, **depends on**, and **verified by**. Tasks are sized to roughly half a day to one day.

### Phase 0 — Foundations and safety
**What:**
- 0.1 Fix `users.role` default (migration) and audit existing admin rows.
- 0.2 Create `design-system/tokens.css` and the shared scale from Part 8.3.
- 0.3 Install TanStack Query, react-hook-form, zod and Sonner; add providers.
- 0.4 Build the `ui/` primitives: Button, Field family, Dialog, Drawer, Tabs, Badge/StatusPill, Skeleton, EmptyState, Toast, CopyField.
- 0.5 Build `DataTable` + `FilterBar` + `Pagination` (server-driven).
- 0.6 Test harness: PHPUnit feature-test base, Vitest + Testing Library, Playwright with a viewport matrix.
- 0.7 Update `PRODUCT.md` (`/impeccable init`), write `DESIGN.md` tokens (`/impeccable document`), install the Impeccable hook.

**Depends on:** nothing.
**Verified by:** migration test that `users` has no default admin role; Storybook-like `/__ui` dev page renders every primitive in all states; CI runs all three test suites green.

### Phase 1 — Visual scale consistency (your item 1)
**What:**
- 1.1 Replace vw-only type on Home, Themes and Samples with the token scale.
- 1.2 Unify container (1240) and gutters; header 64 px.
- 1.3 Remove forced `100svh` sections; cap pinned frames and media heights.
- 1.4 Fix every breakpoint against the matrix in 8.3.

**How:** tokens consumed by `site.css`, `home.css`, `themes.css`, `samples.css`, `studio.css`.
**Depends on:** 0.2.
**Verified by:** Playwright screenshots at all ten viewports; a script measures h1/body/container/header on each page vs the Studio (±10%); manual review sign-off.

### Phase 2 — Realistic invitation opening (your item 2)
**What:**
- 2.1 `InviteOpening` component: envelope layers, seal, flap, liner, pocket, gatefold card, lighting variables.
- 2.2 GSAP master timeline with interrupt, skip and reduced-motion variants.
- 2.3 Input: tap, swipe-up, keyboard; haptics; optional sound.
- 2.4 Samples page rebuilt around the envelope desk and stack.
- 2.5 Page-turn transition into the live demo with preloading.
- 2.6 Home journey live mini-scenes (ring, call, terrace, RSVP) with real interactions.

**Depends on:** Phase 1, 0.4.
**Verified by:** Playwright interaction tests (tap opens; skip works; keyboard works; mid-sequence interrupt completes); frame-rate trace ≥ 50 fps on throttled CPU 4×; manual test on a real Android and iPhone.

### Phase 3 — Catalog, pricing and samples data
**What:**
- 3.1 Migrations: experiences, `themes` → `designs` with pricing columns, price history, categories, collections, addons, sample_invites.
- 3.2 Seeders migrate current themes and the four `SAMPLE_INVITES`.
- 3.3 Public catalog API with filters, sort and pagination; caching.
- 3.4 Admin pages: Designs, Pricing, Categories & collections, Sample invites, Experiences.
- 3.5 Public Themes gallery with filters, `DesignCard3D`, quick view and the design detail page.
- 3.6 Samples page reads from the API.

**Depends on:** Phase 0; 3.5 depends on Phase 1.
**Verified by:** feature tests for filters and price history; admin price change reflected on public pages after publish; existing invitations still render their theme.

### Phase 4 — Customer accounts
**What:**
- 4.1 `customers` table, Sanctum tokenable model, guard and abilities.
- 4.2 Register, login, logout, verify email, forgot/reset password; throttling.
- 4.3 Portal shell, auth pages, profile and security pages, session list.
- 4.4 Mail driver configured (SMTP or a provider) and email templates.

**Depends on:** Phase 0.
**Verified by:** feature tests prove a customer token is rejected on every `/api/admin/*` route and an admin token is rejected on `/api/account/*`; e2e register → verify → login → profile update.

### Phase 5 — Checkout and payments
**What:**
- 5.1 Orders, items, payments, payment events, refunds, coupons, redemptions, invoices, idempotency migrations.
- 5.2 `PricingService` (quote), `CheckoutService`, `OrderStateMachine`.
- 5.3 `PaymentGateway` interface; SSLCommerz sandbox driver; Manual driver.
- 5.4 Callbacks, IPN validation, redirects, polling result page.
- 5.5 Checkout page with inline auth, coupon, summary and terms consent.
- 5.6 Receipts, invoice PDF, admin notification.
- 5.7 Scheduler: cancel stale orders, coupon release.

**Depends on:** Phases 3 and 4.
**Verified by:** feature tests for every transition, amount tampering, duplicate IPN, replayed callback, coupon limits and the timeout; SSLCommerz sandbox end-to-end for success, fail, cancel and pending.

### Phase 6 — Fulfillment, My Studio and links
**What:**
- 6.1 `FulfillOrder` job: clone the design's demo content into a new invitation owned by the customer; entitlements from add-ons.
- 6.2 Account invitation APIs behind ownership policies (reuse the nested resource logic).
- 6.3 My Studio: the three-pane editor shared with admin; autosave, preview, publish, rollback.
- 6.4 Slug service, `invitation_links` with redirects, QR, share buttons, OG image job.
- 6.5 Dashboard, invitation hub, RSVPs with CSV export, stats rollup.
- 6.6 Lifecycle jobs: expire, grace period, pause/resume.

**Depends on:** Phase 5.
**Verified by:** e2e pay → invitation appears → edit names → preview → publish → open the link in a fresh browser → RSVP → RSVP visible in the portal; old slug 301-redirects after a slug change.

### Phase 7 — Admin business modules
**What:**
- 7.1 RBAC (roles, permissions, policies, nav gating, Team & roles page).
- 7.2 Orders and Payments & refunds (manual verification, refunds through the gateway).
- 7.3 Customers and Support inbox.
- 7.4 Coupons, Promotions & banners.
- 7.5 Invitations (owner, lifecycle, extend), Links, RSVPs.
- 7.6 Pages, Testimonials & FAQ, Email templates; Settings groups.
- 7.7 Dashboard KPIs and Analytics (funnel events table, charts).
- 7.8 My profile, command palette, global search.

**Depends on:** Phases 4–6 for data; 7.1 can start after Phase 0.
**Verified by:** permission matrix test (each role sees and can do exactly its modules); every table filters, sorts, paginates and exports; every destructive action confirms and is audited.

### Phase 8 — Cinematic motion pass
**What:**
- 8.1 Home hero scroll-scrubbed opening.
- 8.2 Design worlds horizontal travel.
- 8.3 How-it-works path drawing.
- 8.4 Finale layered parallax.
- 8.5 Themes Flip filtering and shared-element quick view.
- 8.6 Design detail pinned showcase.
- 8.7 Route transitions.
- 8.8 Portal and admin micro-interactions (≤ 320 ms).

**Depends on:** Phases 1–3 (content must exist).
**Verified by:** a motion review checklist per section (purpose, duration, interruptibility, reduced-motion variant); performance traces within budget.

### Phase 9 — SEO, performance, accessibility and legal
**What:**
- 9.1 Prerender and meta, JSON-LD, sitemap.
- 9.2 Image pipeline (AVIF/WebP sizes), preview videos.
- 9.3 Bundle audit and CSS cleanup.
- 9.4 Accessibility audit fixes (axe + manual keyboard and screen reader pass).
- 9.5 Legal pages and cookie notice if analytics are used.

**Depends on:** Phases 1–8.
**Verified by:** Lighthouse CI ≥ 90 on Performance, Accessibility, Best Practices and SEO for the public routes on mobile; axe reports zero serious issues.

### Phase 10 — Launch readiness
**What:**
- 10.1 Production `.env`, S3-compatible storage and CDN, Redis queue, cron, backups.
- 10.2 Switch to the live gateway after merchant approval; refund drill.
- 10.3 Monitoring (error tracking, uptime, queue health), log retention.
- 10.4 Full regression on the device matrix; UAT with you.

**Depends on:** everything.
**Verified by:** the launch checklist signed off, including one real low-value live payment and refund.

### Dependency map

```mermaid
flowchart TD
  P0[0 Foundations] --> P1[1 Scale fix]
  P0 --> P3[3 Catalog & pricing]
  P0 --> P4[4 Customer accounts]
  P1 --> P2[2 Invitation opening]
  P1 --> P3
  P3 --> P5[5 Checkout & payments]
  P4 --> P5
  P5 --> P6[6 Fulfilment, My Studio, links]
  P0 --> P7a[7.1 RBAC]
  P6 --> P7[7 Admin modules]
  P7a --> P7
  P2 --> P8[8 Motion pass]
  P3 --> P8
  P7 --> P9[9 SEO, perf, a11y, legal]
  P8 --> P9
  P9 --> P10[10 Launch]
```

Phases 2, 3 and 4 can run in parallel after Phases 0–1.

---

## 13. Testing and QA strategy

| Layer | Tool | Coverage |
|---|---|---|
| Backend unit and feature | PHPUnit | Services, state machines, policies, every endpoint (auth, validation, authorization, happy and failure paths), payment callbacks with recorded sandbox payloads |
| Frontend unit | Vitest + Testing Library | `ui/` primitives, money and date utils, form schemas, stores |
| End-to-end | Playwright | Full purchase journey, portal flows, admin flows per role, opening interaction, viewport matrix screenshots |
| Visual regression | Playwright screenshots | Public pages and key admin pages at the ten viewports |
| Accessibility | axe in Playwright + manual keyboard and NVDA/VoiceOver pass | All pages |
| Performance | Lighthouse CI, Chrome traces with 4× CPU throttle | Public routes, opening sequence, pinned sections |
| Security | Feature tests for cross-surface tokens, ownership, tampering; dependency audit (`composer audit`, `npm audit`) | Every release |
| Manual device | Real Android mid-range, iPhone, iPad, Windows laptop at 125% scaling | Each phase sign-off |

Definition of done for any task: code reviewed, tests added and green, no console errors, reduced-motion variant checked, mobile checked, audit log entries where applicable.

---

## 14. Acceptance criteria per module

**Scale consistency**
- At every viewport in 8.3, Home, Themes and Samples page titles, body text, container width and header height are within ±10% of the Studio equivalents.
- No horizontal scrollbar at any width ≥ 320 px.
- No headline exceeds 11% of viewport height.

**Invitation opening**
- Tap, click, keyboard and swipe each open the invitation; Skip jumps to the open state; re-tapping mid-sequence completes it.
- Holds ≥ 50 fps on a mid-range Android; reduced motion shows crossfades only.
- The live invite appears without a visible spinner after "Enter the celebration".
- The home phone prompts are real controls; no baked screenshot UI is visible.

**Catalog and pricing**
- Every published design shows its price everywhere it appears; sale prices show compare-at and end date.
- Admin price changes appear publicly within one minute of saving and are recorded in price history.
- Filters, sort and search are URL-shareable and work on mobile.

**Customer accounts**
- Register, verify, login, reset and logout all work; throttling engages after limits.
- A customer token cannot access any admin endpoint, and vice versa (automated test).
- Customers can update their profile and password and revoke sessions.

**Checkout and payments**
- The total is computed only on the server; tampered amounts are rejected.
- Success, failure, cancel and pending each land on the correct result state; duplicate callbacks create no duplicate effects.
- Coupons respect window, limits, scope and minimum subtotal.
- A receipt email and invoice are produced for every paid order.

**Fulfillment, My Studio and links**
- Exactly one invitation is created per paid order, within 30 seconds.
- The customer can edit, preview and publish; drafts are never public; rollback restores a previous version.
- Each invitation has a unique link; copy, QR and share all work; changed slugs redirect old links with 301.
- RSVPs appear in the portal and export to CSV.

**Admin portal**
- Every sidebar page has search, filters, sorting, pagination and empty/loading/error states where it lists data.
- Every create, edit, delete and status change validates, confirms where destructive, and writes an audit entry.
- Roles see only their permitted modules and actions (matrix test).
- An admin can run the entire business (catalog, pricing, orders, payments, refunds, customers, invitations, content, settings) without database access.

**Motion and visual quality**
- Each public section has a documented motion purpose; no two adjacent sections use the same effect.
- All animation uses transform/opacity, is interruptible, and has a reduced-motion variant.
- Lighthouse mobile ≥ 90 for Performance, Accessibility, Best Practices and SEO on public routes.

**Security and platform**
- No secrets in the frontend or repo; payment credentials stored encrypted or in `.env` only.
- CSP and security headers present; uploads validated and re-encoded.
- Backups, monitoring and queue workers configured before launch.

---

## 15. Decisions that need your confirmation

These have recommended defaults in this plan. Confirm or change them before Phase 3.

1. **Payment gateway and currency:** SSLCommerz (BDT; covers cards, bKash, Nagad, Rocket) plus a manual bKash/bank option at launch; Stripe (USD) later.
2. **Pricing model:** one price per design with optional add-ons, versus fixed tiers (Basic/Premium/Royal) applied to every design.
3. **Invitation validity:** live until the wedding date plus 90 days, extendable with an add-on.
4. **Personalised guest links** (each guest greeted by name): launch feature, or later add-on.
5. **Language:** English only at launch, or English + Bangla for the public site, portal and invitations.
6. **Email verification:** required before payment (safer), or only before publishing (higher conversion).
