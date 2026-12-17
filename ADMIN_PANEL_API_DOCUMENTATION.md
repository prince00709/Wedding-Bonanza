# Admin Panel — API Documentation

**Base:** `http://127.0.0.1:8000/api/admin`  
**Auth:** Laravel Sanctum bearer token from `POST /login`  
**Middleware:** `auth:sanctum` + `admin` + resource `perm:*`  
**Envelope:** List endpoints return `{ data: T[], meta: { current_page, last_page, per_page, total, ... } }`. Singular resources return `{ data, message? }`.

Permissions (role matrix in `EnsureAdminPermission`): `invitations`, `catalog`, `content`, `sales`, `customers`, `support`, `audit`.

---

## Auth & workspace

| Method | Path | Perm | Notes |
|---|---|---|---|
| POST | `/login` | public | email/password → token + user |
| POST | `/logout` | auth | |
| GET | `/me` | auth | user + permissions |
| POST | `/password/forgot` | public | throttled |
| POST | `/password/reset` | public | throttled |
| GET | `/dashboard` | auth | `range`, `from`, `to` |
| GET | `/search` | auth | global command palette |
| GET | `/notifications` | auth | payments + tickets needing attention |
| GET | `/team` | support\|sales | assignees |
| GET | `/audit-logs` | audit | |

---

## Media

| Method | Path | Perm |
|---|---|---|
| GET | `/media` | content\|catalog\|invitations\|support |
| GET | `/media/stats` | same |
| GET | `/media/{id}` | same |
| GET | `/media/{id}/download` | same |
| POST | `/media` | same (upload) |
| POST | `/upload` | invitations\|content\|catalog |
| PUT | `/media/{id}` | content |
| POST | `/media/{id}/replace` | content |
| DELETE | `/media/{id}` | content (blocked if in use) |
| POST | `/media/bulk` | content |
| POST | `/media/sync` | content |

Query: `q`, `kind`, `source`, `folder`, `sort`, `dir`, `page`, `per_page`.

---

## Catalog & commerce

| Resource | Paths | Perm |
|---|---|---|
| Themes | `GET/POST /themes`, `GET/PUT/DELETE /themes/{id}`, `POST /themes/{id}/clone` | read: catalog\|content\|invitations\|sales; write: catalog |
| Designs | `GET /designs`, `GET /designs/export`, `POST /designs/bulk`, `GET /designs/{id}/price-history`, `PUT /designs/{id}/commerce` | catalog |
| Addons | `GET/POST /addons`, `PUT/DELETE /addons/{id}` | catalog |
| Orders | `GET /orders`, `/orders/export`, `/orders/analytics`, `GET /orders/{number}`, `/orders/{number}/invoice`, approve/reject/refund/cancel/notes | sales |
| Coupons | `GET/POST /coupons`, `GET/PUT/DELETE /coupons/{id}`, `/coupons/stats`, `/coupons/export` | sales |
| Customers | `GET /customers`, `/customers/export`, `GET /customers/{id}`, `PUT /customers/{id}/status` | customers |
| Sales summary | `GET /sales/summary` | sales |

Export query: `format=csv|xlsx|pdf` plus the same filters as the list; optional `ids[]` for selected rows.

---

## Invitations

| Method | Path | Perm |
|---|---|---|
| GET/POST | `/invitations` | invitations |
| GET/PUT/DELETE | `/invitations/{id}` | invitations |
| GET | `/invitations/export` | invitations |
| POST | `/invitations/bulk` | invitations |
| POST | `/invitations/{id}/duplicate` | invitations |
| PUT | `/invitations/{id}/status` | invitations |
| PUT | `/invitations/{id}/couple` `/theme` `/catalog-theme` `/sections` `/overrides` | invitations |
| POST | `/invitations/{id}/preview-token` `/publish` `/rollback` | invitations |
| Nested | `/invitations/{invitationId}/{family\|events\|venues\|gallery\|contacts}` | invitations |

---

## Support

| Method | Path | Perm |
|---|---|---|
| GET | `/support` | support |
| GET | `/support/export` | support |
| POST | `/support/bulk` | support |
| GET/PUT | `/support/{id}` | support |
| POST | `/support/{id}/replies` | support |

---

## Marketing & login CMS

| Method | Path | Perm |
|---|---|---|
| GET | `/site` `/site/preview` | content |
| PUT | `/site/settings` `/site/sections` | content |
| POST | `/site/publish` `/site/rollback` | content |
| GET/PUT | `/login-appearance` | content |
| POST | `/login-appearance/publish` `/rollback` `/reset` | content |

Public counterparts (published only): `GET /api/site`, `GET /api/login-appearance`.

---

## Errors
- `401` unauthenticated  
- `403` wrong role/permission or customer token  
- `422` validation (`errors` object)  
- `404` missing resource  
- `409`/`422` media delete when referenced  

Never send secrets or raw payment credentials in responses.
