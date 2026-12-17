# Admin Panel Redesign — Master Plan (executed)

**Admin URL:** http://127.0.0.1:5173/admin  
**Status:** Implemented against the Dec 2026 modernization brief  
**Companion docs:** `ADMIN_PANEL_AUDIT.md`, `ADMIN_PANEL_TASK_TRACKER.xlsx`, `ADMIN_PANEL_DATABASE_OPTIMIZATION.md`, `ADMIN_PANEL_API_DOCUMENTATION.md`, `ADMIN_PANEL_TEST_REPORT.md`, `ADMIN_PANEL_CHANGELOG.md`

---

## Design direction

Operate-mode wedding studio admin: peach/burgundy/gold accents aligned with Wedding Bonanza brand, not generic purple SaaS. Dense but calm tables, soft cards, clear status badges, micro-interactions on drawers/modals only.

### Shell
- Collapsible sidebar grouped Create / Sell / Publish / System
- Top bar: breadcrumbs, global search (command palette), notifications, profile
- Permission-aware nav (`nav.ts` + Sanctum role permissions)

### Shared primitives
- `DataTable`, `FilterBar`, `SearchInput`, `RangePicker`, `ExportMenu`, `BulkBar`
- `Modal` / `Drawer` / `Popover` / `Menu`
- `MediaPicker` + `MediaField` + `Uploader`
- Charts: `TrendChart`, `Distribution`, `BarList`
- Feedback: toasts, confirm dialogs, skeletons, empty/error states

---

## Phase plan (as shipped)

| Phase | Goal | Outcome |
|---|---|---|
| 1 Audit | Map FE/BE/DB before rewrite | `ADMIN_PANEL_AUDIT.md` |
| 2 Design system | Shell + kit | `frontend/src/admin/{shell,ui,admin.css}` |
| 3 Core pages | Overview, Invitations, Themes, Orders, Customers | Live APIs + exports |
| 4 Media | Library + centralized picker | Usage-safe delete; field reuse |
| 5 Business | Designs, Coupons, Support | Pricing history, coupon scope, inbox |
| 6 Site & brand | Marketing + Login CMS | Draft/publish/rollback + preview |
| 7 Perf & security | Indexes, exports, RBAC | Migration 070000 + AdminApiTest |
| 8 Testing & docs | Regression + deliverables | This doc set + 32 passing tests |

---

## Page contracts

### Overview
Date presets (today / 7d / 30d / this month / last month / custom) → real `DashboardController` aggregates: revenue, orders, customers, invitations, themes, media, coupons, support; charts + recent lists.

### Invitations
Server filters (q, status, theme, customer, dates), sort, pagination, bulk status, duplicate, delete guard, studio editor, PDF/XLSX/CSV export.

### Themes
Visual gallery, status/category, clone, publish, MediaField art slots, preview.

### Media Library
Grid/list, kind/date/folder/search, stats, rename, download, bulk, usage-protected delete, sync.

### Orders
Status/payment/method/date/amount filters, analytics, detail drawer, invoice PDF, refund/approve/reject, export.

### Customers
Search + status/date filters, profile (orders/invitations/support), status management, export.

### Designs & Pricing
Commerce fields only (price, compare, featured, packages/addons); art owned by Themes; price history; bulk feature/publish; export.

### Coupons
CRUD, %/fixed, limits, date window, theme scope, stats, export; eligibility enforced server-side.

### Support Inbox
Status/priority filters, conversation + internal notes, assign, attachments via MediaPicker, export.

### Marketing Site
Section editor, SEO meta, MediaField imagery, preview, publish/rollback (existing CMS — no duplicate system).

### Login Page
Brand/logo/background/copy/colors via MediaField + live preview iframe; auth endpoints unchanged.

---

## Non-goals
- Rewriting guest invitation themes or public marketing motion
- Replacing SSLCommerz / checkout flows
- Hardcoding credentials in the frontend
