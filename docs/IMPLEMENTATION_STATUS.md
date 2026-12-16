# Implementation status against `MASTER_PLAN.md`

Last verified: 17 Dec 2026. Status key: **Done** (built and tested in a real browser or by API test), **Partial** (works, but part of the plan item is missing), **Not started**.

Plan decisions in force (section 15 defaults): SSLCommerz + manual bKash/bank; one price per design plus add-ons; links live until the wedding date + 90 days; English only; email verified before publishing (not before paying).

## Phase 0 — Foundations and safety

| Item | Status | Evidence / gap |
|---|---|---|
| 0.1 `users.role` default removed | Done | `2026_12_17_030000_remove_admin_default_from_users_role.php` |
| 0.2 Design tokens | Done | `frontend/src/design-system/tokens.css` |
| 0.3 TanStack Query, react-hook-form, zod, Sonner | Not started | Data fetching uses axios + zustand; forms are controlled components with server validation (`apiError`) |
| 0.4 `ui/` primitive library | Partial | Shared patterns exist as CSS (`portal.css`, `commerce-admin.css`, `studio.css`) and small components (`StatusPill`), not a primitive library |
| 0.5 Server-driven DataTable + pagination | Partial | Orders and customers tables paginate, filter and search server-side; no shared `DataTable` component or export |
| 0.6 PHPUnit / Vitest / Playwright suites in CI | Not started | Verification is done with scripted end-to-end runs (API PowerShell suite, puppeteer journeys); no committed test suites or CI |
| 0.7 `PRODUCT.md`, `DESIGN.md` | Done | Both files at the repo root |

## Phase 1 — Visual scale consistency

| Item | Status | Evidence / gap |
|---|---|---|
| 1.1–1.4 Token type scale, container, no forced 100svh, breakpoints | Done | 0 px horizontal overflow on 17 public routes at 1440, 820 and 390 px wide |

## Phase 2 — Realistic invitation opening

| Item | Status | Evidence / gap |
|---|---|---|
| 2.1–2.4 `InviteOpening` envelope, GSAP timeline with skip/interrupt, tap/keyboard input, Samples page | Done | `site/InviteOpening.tsx`, `pages/SampleInvites.tsx` |
| 2.5 Transition into the live demo | Done | "Enter the celebration" → `/invite/demo?theme=` with a view transition |
| 2.6 Home journey live mini-scenes | Done | Ring, call, terrace and RSVP scenes in `site/JourneyScenes` |

## Phase 3 — Catalog, pricing and samples data

| Item | Status | Evidence / gap |
|---|---|---|
| 3.1 Designs with prices, price history, add-ons | Done | `create_commerce_tables` (incl. `design_price_history`) |
| 3.1 Categories/collections tables, `sample_invites` table | Partial | Category is a column on the design; samples still come from `siteData.ts` |
| 3.2 Seeders | Done | `seed_commerce_catalog` migration (Royal ৳2,499, Garden ৳1,999, Minimal ৳1,499; four add-ons) |
| 3.3 Public catalog API | Done | `GET /api/designs`, `/api/designs/{slug}` |
| 3.4 Admin designs & pricing | Done | `/admin/designs` (price, compare-at, purchasable, featured, includes) |
| 3.5 Themes gallery + design detail page | Done | `/themes` with prices and Buy; `/themes/{slug}` detail with parallax hero, includes, add-ons, FAQ |
| 3.5 Flip filtering / quick view | Not started | Three designs today; filters add little until the catalog grows |
| 3.6 Samples page tied to the catalog | Done | Price, "Buy this design" and "What you can customise" per sample |

## Phase 4 — Customer accounts

| Item | Status | Evidence / gap |
|---|---|---|
| 4.1 Customer tokenable, guard, middleware | Done | `Customer` model, `customer` middleware; customer token gets 403 on `/api/admin/*` (API test) |
| 4.2 Register, login, logout, verify, forgot/reset, throttling | Done | Routes throttled (register 10/min, login 20/min, forgot 3/min) |
| 4.3 Portal shell, auth pages, profile, password | Done | `/account/*` pages |
| 4.3 Session list / revoke | Not started | |
| 4.4 Mail driver | Partial | Emails render via the `log` mailer; set SMTP credentials in `backend/.env` before launch |

## Phase 5 — Checkout and payments

| Item | Status | Evidence / gap |
|---|---|---|
| 5.1 Orders, items, payments, events, coupons, redemptions | Done | Commerce migration |
| 5.2 Server-side quote, order state machine | Done | `PricingService`, `Order::TRANSITIONS`; client amounts ignored |
| 5.3 Gateway interface, SSLCommerz driver, manual driver, test driver | Done | `Services/Commerce/Gateways`; SSLCommerz needs live store credentials in `.env` |
| 5.4 Callbacks, IPN, result page with polling | Done | `/webhooks/sslcommerz/ipn`, `/checkout/result` polls every 4 s |
| 5.5 Checkout page with inline auth, coupon, terms | Done | Browser-tested at desktop and mobile |
| Idempotency | Done | `Idempotency-Key` replay returns the same order (API test) |
| 5.6 Receipt email, invoice PDF, admin notification | Not started | |
| 5.7 Scheduler: cancel stale orders | Done | `orders:cancel-stale` hourly (`routes/console.php`); requires `php artisan schedule:work` or cron |

## Phase 6 — Fulfilment, My Studio and links

| Item | Status | Evidence / gap |
|---|---|---|
| 6.1 Fulfil paid order into an owned invitation with entitlements | Done | `FulfillmentService`; one invitation per paid order |
| 6.2 Account invitation APIs behind ownership | Done | `owns-invitation` middleware; another customer's invitation returns 404 |
| 6.3 My Studio (shared editor, customer scope), preview, publish, rollback | Done | `/account/invitations/{id}/studio` |
| 6.4 Slug changes with old-link resolution, QR, share buttons | Done | Old slug resolves to the new invitation; WhatsApp, Messenger, native share, copy, QR download |
| 6.4 OG image job | Not started | |
| 6.5 Dashboard, hub, RSVPs with CSV, visits | Done | `/account`, `/account/invitations/{id}` |
| 6.6 Expiry, pause/resume | Done | Public access stops at `expires_at`; `invitations:expire` daily marks lifecycle; pause/resume in hub |

## Phase 7 — Admin business modules

| Item | Status | Evidence / gap |
|---|---|---|
| 7.1 RBAC with nav gating | Done | Roles admin, sales, editor, support, super_admin; `perm:*` middleware |
| 7.1 Team & roles page | Not started | Roles are assigned in the database |
| 7.2 Orders, manual verification, refunds, cancel, notes | Done | `/admin/orders` drawer |
| 7.3 Customers, support inbox | Done | `/admin/customers`, `/admin/support` |
| 7.4 Coupons | Done | `/admin/coupons` |
| 7.4 Promotions & banners | Not started | |
| 7.5 Invitations | Done (existing) | `/admin/invitations` |
| 7.6 Marketing CMS, login page, settings | Done (existing) | |
| 7.6 Testimonials/FAQ CMS, email templates | Not started | |
| 7.7 Dashboard KPIs | Done | Revenue, paid orders, payments to verify, customers, messages, 30-day revenue bars |
| 7.7 Analytics funnel | Not started | |
| 7.8 Command palette, global search | Not started | |
| Audit log for every admin action | Partial | Gateway events are recorded per order; general admin audit trail not built |

## Phase 8 — Cinematic motion pass

| Item | Status | Evidence / gap |
|---|---|---|
| 8.1 Home scroll-scrubbed 3D film | Done | R3F palace film, lazy-loaded, paused off-screen, poster fallback |
| 8.2 Worlds horizontal travel | Done | Pinned horizontal track with prices and cursor label |
| 8.3 How-it-works path | Done | Steps section |
| 8.4 Finale layered parallax | Done | |
| Pricing strip reveal | Done | Staggered 3D reveal (fixed a CSS transition that fought GSAP) |
| 8.5 Themes Flip filtering | Not started | See 3.5 |
| 8.6 Design detail showcase | Done | Parallax hero with masked line reveal |
| 8.7 Route transitions | Done | View Transitions API with clip-path reveal |
| Preloader, cursor, magnetic buttons | Done | `ImmersiveLayer` |
| Reduced motion | Done | Honoured by default; footer switch Auto / Full / Reduced; "Play the full film" link on Home |
| Velocity-aware scroll effects, post-processing bloom/DOF | Not started | `@react-three/postprocessing` is installed but unused |

## Phase 9 — SEO, performance, accessibility, legal

| Item | Status | Evidence / gap |
|---|---|---|
| 9.1 Per-page title, description, Open Graph, canonical, robots | Done | `usePageMeta` on every public page; portal, checkout and invites are `noindex` |
| 9.1 `robots.txt`, `sitemap.xml` | Done | Generated by `vite.config.ts` (set `VITE_SITE_URL` in production) |
| 9.1 Prerendering, JSON-LD | Not started | Client-rendered SPA; social crawlers see the default tags from `index.html` |
| 9.2 Image pipeline | Partial | WebP assets; no responsive `srcset` sizes |
| 9.3 Bundle | Done | Every non-home route is code-split; the 3D film is a separate lazy chunk (249 kB gzip) |
| 9.4 Accessibility | Partial | Every page has an `h1`; no images without `alt`; no unnamed links/buttons; keyboard focus styles. No axe or screen-reader pass yet |
| 9.5 Legal pages | Done | Terms, Privacy, Refund policy — **need review by you or a lawyer** |
| Security headers | Done | `SecurityHeaders` middleware (nosniff, frame deny, referrer, permissions, CSP on API) |

## Phase 10 — Launch readiness

| Item | Status |
|---|---|
| Production `.env`, storage/CDN, queue, cron, backups | Not started |
| Live SSLCommerz credentials and refund drill | Not started (needs merchant approval) |
| Monitoring | Not started |

## Verification run (17 Dec 2026)

- `npm run build`: passes (TypeScript clean).
- `php -l` on every backend PHP file: 0 errors. 137 API routes registered.
- Route sweep, 17 public routes × desktop/tablet/mobile: 0 console errors, 0 failed requests, 0 overflow.
- Purchase journey (pricing → design → checkout with inline sign-up, add-on, coupon → payment → studio → hub → dashboard → orders): 0 problems at 1440×900 and 390×844.
- Admin screens (overview, orders with drawer, customers, coupons, designs, support): 0 problems.
- API end-to-end suite: all positive paths pass; negative tests correctly blocked (reserved slug, publish before verification, other customer's invitation, customer token on admin route, paused invitation hidden).
