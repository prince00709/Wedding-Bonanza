# Admin Panel — Test Report

**Date:** 17 Dec 2026  
**Environment:** Windows + XAMPP PHP 8.2, MySQL `wedding_bonanza`, Vite `127.0.0.1:5173`, Laravel `127.0.0.1:8000`

---

## 1. Automated backend

```text
php artisan test --filter=AdminApiTest
Tests: 32 passed (122 assertions)
Duration: ~3.4s
```

Coverage highlights:
- Guest / customer tokens blocked from admin
- Role permission matrix (sales, editor, support, admin)
- Paginated list envelope + unknown sort ignored
- Dashboard date ranges
- Export streams CSV / XLSX / PDF
- Media upload dedupe + usage-protected delete + MIME disguise rejection
- Mass-assignment protection on media update
- Coupon design scope enforcement
- Invitation delete guard for paid orders + duplicate as draft
- Support reply flow
- Site / login drafts stay private until publish
- Permission-aware global search
- Customer studio cannot bypass publishing or inject CSS

---

## 2. API smoke (authenticated super admin)

All returned HTTP 200:

`/dashboard`, `/invitations`, `/media`, `/orders`, `/customers`, `/themes`, `/designs`, `/coupons`, `/support`, `/site`, `/login-appearance`

---

## 3. UI verification (live browser)

Logged-in Overview at `/admin` confirmed:

- Sidebar groups Create / Sell / Publish / System with all 11 required links + Settings
- Collapsible sidebar, notifications badge, profile menu, range picker
- Live KPIs: revenue, orders, customers, invitations, payments to verify, tickets, **active themes**, **media assets**, **active coupons**
- Charts + recent orders / invitations / customers / support
- Popular themes strip with real invitation/order counts

---

## 4. Functional checklist

| Area | Result |
|---|---|
| Server-side filters + pagination | Pass (ListQuery + page tests) |
| Exports respect filters | Pass (AdminApiTest export formats) |
| Media picker Existing + Upload | Implemented; upload/dedupe/delete tested |
| CMS draft privacy | Pass |
| RBAC | Pass |
| Indexes migration applied | Pass (batch 10) |
| Frontend TypeScript | `tsc -b --noEmit` exit 0 |

---

## 5. Residual / non-blocking

- Manual click-through of every export download in a real browser still recommended after deploy.
- Very large PDF exports may need queue jobs if report volume grows beyond current studio scale.
- Optional: visual regression snapshots for each admin route at mobile width.

---

## 6. Verdict

Admin panel modernization meets acceptance criteria for production use on this environment: real data, permissioned APIs, exports, media library/picker, and indexed list queries. No critical or high-priority automated failures remaining.
