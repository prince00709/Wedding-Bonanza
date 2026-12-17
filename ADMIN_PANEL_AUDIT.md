# Admin Panel Audit Report

**Date:** 17 Dec 2026  
**Admin URL:** http://127.0.0.1:5173/admin  
**Scope:** Frontend admin UI, Laravel admin APIs, MySQL schema, media/export/security  
**Method:** Code inspection, migration review, API smoke tests, `AdminApiTest` (32 passed / 122 assertions)

---

## 1. Executive summary

The admin panel has already been rebuilt as a modern Operate-mode SaaS surface under `frontend/src/admin/` with matching Laravel controllers, server-side list/filter/export helpers, a centralized media library + picker, and additive DB indexes (`2026_12_17_070000_admin_panel_upgrade`).

All **11 mandatory sidebar sections** exist and are wired to real backend data (no dummy KPI series). An extra **Settings** section covers account, role permissions, and audit logs.

| Area | Status |
|---|---|
| Shell (sidebar, topbar, search, notices, profile) | Done |
| Overview dashboard (live aggregates + ranges) | Done |
| Invitations / Themes / Orders / Customers | Done |
| Media Library + MediaPicker / MediaField | Done |
| Designs & Pricing / Coupons / Support | Done |
| Marketing Site / Login Page CMS | Done |
| PDF / XLSX / CSV exports | Done |
| Indexes + EXPLAIN baselines | Done |
| Permission matrix + upload hardening | Done |

---

## 2. Frontend architecture

### Entry and routes
- Shell: `frontend/src/pages/admin/AdminLayout.tsx` → re-exports `admin/shell/AdminShell`
- Routes: `frontend/src/App.tsx` under `/admin`
- Auth: `/admin/login`, forgot/reset password pages

### Module map (`frontend/src/admin/`)

| Path | Role |
|---|---|
| `shell/AdminShell.tsx` | Layout: collapsible sidebar, breadcrumbs, notifications, profile |
| `shell/nav.ts` | Nav groups + permission gates + breadcrumbs |
| `shell/CommandPalette.tsx` | Global search (⌘/Ctrl+K) |
| `pages/OverviewPage.tsx` | Dashboard |
| `pages/InvitationsPage.tsx` + `InvitationStudio.tsx` | List + studio editor |
| `pages/ThemesPage.tsx` | Theme gallery / editor |
| `pages/MediaLibraryPage.tsx` | Media management |
| `pages/OrdersPage.tsx` | Orders + invoice actions |
| `pages/CustomersPage.tsx` | Customers + profile drawer |
| `pages/DesignsPage.tsx` | Designs & pricing |
| `pages/CouponsPage.tsx` | Coupons |
| `pages/SupportPage.tsx` | Support inbox |
| `pages/MarketingSitePage.tsx` | Marketing CMS |
| `pages/LoginPageEditor.tsx` | Login appearance |
| `pages/SettingsPage.tsx` | System settings / audit |
| `media/MediaPicker.tsx` | Central picker (library + upload) |
| `media/MediaField.tsx` | Form field wrapping the picker |
| `media/Uploader.tsx` | Drag-drop upload with progress |
| `ui/*` | Kit, DataTable, filters, charts, overlays, feedback |
| `lib/http.ts` + `hooks.ts` | Admin API client, list state, resources |

### Sidebar (required → implemented)

| Required | Route | Notes |
|---|---|---|
| Overview | `/admin` | Real KPIs + charts |
| Invitations | `/admin/invitations` | Filters, bulk, export, studio |
| Themes | `/admin/themes` | Gallery + MediaField assets |
| Media Library | `/admin/media` | Grid/list, usage-safe delete |
| Orders | `/admin/orders` | Analytics, invoice, refunds |
| Customers | `/admin/customers` | Profile + export |
| Designs & Pricing | `/admin/designs` | Pricing history, bulk feature |
| Coupons | `/admin/coupons` | Stats + export |
| Support Inbox | `/admin/support` | Replies, assign, priority |
| Marketing Site | `/admin/marketing` | Draft/publish/rollback |
| Login Page | `/admin/login-appearance` | Live preview iframe |
| *(extra)* Settings | `/admin/settings` | Roles, audit log |

---

## 3. Backend architecture

Admin routes live under `Route::prefix('admin')` in `backend/routes/api.php`, gated by `auth:sanctum` + `admin`, then `perm:*` middleware.

### Controllers (high level)

| Resource | Controller | Notable endpoints |
|---|---|---|
| Auth | `AuthController` | login, me, logout, password reset |
| Dashboard | `DashboardController` | `/dashboard` date-range KPIs + series |
| Workspace | `WorkspaceController` | global search, notifications, team |
| Media | `MediaController` + `UploadController` | list/stats/upload/replace/bulk/sync/download |
| Themes | `ThemeController` | CRUD + clone |
| Designs | `DesignAdminController` + `CommerceAdminController` | pricing, addons, bulk, export, price history |
| Orders | `OrderAdminController` + commerce actions | list, analytics, invoice, refund, approve/reject |
| Customers | `CustomerAdminController` | list, show, export, status |
| Coupons | `CouponAdminController` | CRUD, stats, export |
| Support | `SupportAdminController` | inbox, reply, bulk, export |
| Invitations | `InvitationAdminController` + studio/publish | CRUD, duplicate, status, bulk, export |
| Site | `SiteController` | settings, sections, publish, rollback, preview |
| Login | `LoginAppearanceController` | draft/publish/rollback/reset |
| Audit | `AuditLogController` | activity feed |

### Shared infrastructure
- `App\Support\Admin\ListQuery` — server-side q/sort/dir/page/date filters
- `App\Services\Export\Exporter` — streaming CSV/XLSX + Dompdf PDF
- `App\Services\Media\MediaService` + `MediaUsage` — validation, thumbs, usage guards
- `EnsureAdminPermission` — role → permission matrix

---

## 4. Database

### Critical tables for admin
`users`, `customers`, `invitations` (+ nested), `themes`, `media_assets`, `orders`, `payments`, `coupons`, `coupon_redemptions`, `support_messages`, `support_replies`, `site_settings`, `login_appearances`, `audit_logs`, `jobs`

### Upgrade migration (ran as batch 10)
`2026_12_17_070000_admin_panel_upgrade.php` adds:
- Media metadata (`name`, `kind`, `hash`, `thumb_path`, …) + indexes
- Support priority / assignment / replies table
- Coupon `description` + `theme_ids` + active/expiry index
- `site_settings.meta` for SEO
- Composite/list indexes on invitations, orders, customers, themes, payments, audit_logs

EXPLAIN baselines: `docs/admin-panel/explain-before.txt` / `explain-after.txt`

---

## 5. Media architecture

- All admin uploads register in `media_assets`
- Picker tabs: **Existing Media** | **Upload New**
- `MediaField` used in Themes, Marketing, Login, Invitation Studio, Support attachments
- Delete blocked when `MediaUsage` finds references
- Dedup via content hash; MIME sniffing rejects disguised files (covered by tests)

---

## 6. Gaps closed during this audit pass

1. Removed empty orphan `frontend/src/admin/MarketingSitePage.tsx` (duplicate of `pages/MarketingSitePage.tsx`).
2. Overview KPIs now also surface **Active themes**, **Media assets**, and **Active coupons** for permitted roles (previously only partially visible to non-sales).

### Accepted product choices (not defects)
- Designs & Pricing edits **commerce fields**; art assets are managed on **Themes** (single source of truth).
- Customer portal invitation uploads use `uploadOnly` (no shared library browse) by design.

---

## 7. Risk register

| Risk | Mitigation |
|---|---|
| Large export memory | Chunked/streamed `Exporter` |
| Accidental media delete | Usage checks + content-perm gate |
| Role leakage | `perm` middleware + `AdminApiTest` matrix |
| Draft CMS leakage | Public endpoints only serve published snapshots |

---

## 8. Verdict

Phase 1 audit complete. The codebase already satisfies the master-plan functional surface; remaining work is documentation, regression verification, and small UX completeness items — not a greenfield rewrite.
