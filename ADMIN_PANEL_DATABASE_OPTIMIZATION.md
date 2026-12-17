# Admin Panel — Database Optimization

**Migration:** `backend/database/migrations/2026_12_17_070000_admin_panel_upgrade.php` (batch 10, applied)  
**EXPLAIN tool:** `php artisan admin:explain` → `docs/admin-panel/explain-*.txt`  
**Policy:** Additive only — no destructive column rewrites; reversible `down()`.

---

## 1. Indexes added

| Table | Index | Why |
|---|---|---|
| `media_assets` | `created_at` | Newest-first library |
| `media_assets` | `(kind, created_at)` | Kind filter + sort |
| `media_assets` | `hash` | Dedup lookups |
| `media_assets` | unique `(disk, path)` | Path integrity |
| `support_messages` | `(status, created_at)` | Inbox lists |
| `support_messages` | `priority`, `email` | Filters / search |
| `support_replies` | `(support_message_id, created_at)` | Thread load |
| `coupons` | `(is_active, ends_at)` | Active coupon counts |
| `invitations` | `(status, created_at)`, `created_at`, `published_at` | Admin lists + trends |
| `orders` | `(status, paid_at)`, `created_at`, `total` | Status filter + revenue series; replaced redundant single `status` index |
| `customers` | `created_at`, `(status, last_login_at)` | Registration / activity filters |
| `themes` | `(status, sort_order)`, `category` | Catalog listing |
| `payments` | `(gateway, status)` | Payment method filters |
| `audit_logs` | `created_at`, `action` | Settings activity feed |

---

## 2. EXPLAIN highlights (after)

From `docs/admin-panel/explain-after.txt` (MySQL, sample data):

- `orders.list_by_status` → `orders_status_paid_at_index` (ref)
- `invitations.list_by_status` → `invitations_status_created_at_index` (ref)
- `customers.registered_range` → `customers_created_at_index` (range)
- `support.list_by_status` → `support_messages_status_created_at_index` (ref)
- `media.list_newest` → `media_assets_created_at_index` (index)
- `themes.catalog` → `themes_status_sort_order_index` (ref)

Note: `orders.revenue_by_day` may still scan small tables; composite `(status, paid_at)` covers the paid filter. Revisit if order volume grows past ~100k rows (consider covering or summary tables).

---

## 3. Query practices

- List endpoints use `ListQuery` (whitelist sorts; ignore unknown columns).
- Dashboard uses grouped aggregates + filled series (no N+1 on KPI cards).
- Recent lists eager-load only needed relations (`customer:id,name`, etc.).
- Exports chunk/stream via OpenSpout / Dompdf — do not hydrate full result sets into PHP arrays for CSV/XLSX.

---

## 4. Schema additions for admin features

| Change | Purpose |
|---|---|
| `media_assets` name/kind/hash/thumb/customer_id | Library UX + dedup + thumbs |
| `support_messages` priority, assigned_to, last_reply_at | Inbox triage |
| `support_replies` table | Conversation + internal notes |
| `coupons.description`, `theme_ids` | Admin copy + design scoping |
| `site_settings.meta` | Marketing SEO |

---

## 5. Follow-ups (optional, not blocking)

1. If `orders` grows large, add a daily revenue summary table for dashboards.
2. Full-text search on invitations/customers if LIKE `%q%` becomes slow.
3. Soft-delete media with delayed purge after usage check.
