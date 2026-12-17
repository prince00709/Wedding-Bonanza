# Admin Panel — Changelog

## 2026-12-17 — Complete redesign & modernization

### Added
- New admin application under `frontend/src/admin/` (shell, kit, charts, filters, overlays, feedback).
- All mandatory sections: Overview, Invitations, Themes, Media Library, Orders, Customers, Designs & Pricing, Coupons, Support Inbox, Marketing Site, Login Page (+ Settings).
- Centralized `MediaPicker` / `MediaField` / `Uploader` with Existing + Upload tabs.
- Streaming exports (CSV, XLSX, PDF) via `App\Services\Export\Exporter`.
- Dashboard date-range analytics from live aggregates.
- Support replies, assignment, priority; coupon theme scoping; media metadata & thumbs.
- `AdminApiTest` feature suite (32 tests).
- Documentation pack: audit, master plan, task tracker, DB optimization, API docs, test report.

### Changed
- Replaced legacy `frontend/src/pages/admin/*` list/dashboard/commerce pages with the new module (route wrappers retained for login/layout).
- Admin routes expanded with export, bulk, analytics, media, workspace endpoints.
- Overview KPIs include active themes, media storage, and coupon usage for permitted roles.

### Database
- Applied `2026_12_17_070000_admin_panel_upgrade` (media meta, support replies, coupon/site fields, list indexes). Safe additive migration.

### Security
- Stricter `perm` middleware coverage; media mass-assign ignored; upload MIME sniffing; draft CMS not public until publish; invitation delete guards for paid orders.

### Removed
- Empty orphan `frontend/src/admin/MarketingSitePage.tsx` (duplicate of `pages/MarketingSitePage.tsx`).
- Obsolete commerce/dashboard page files under `pages/admin/` (deleted in working tree).
