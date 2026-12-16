# Wedding Bonanza — Product

## What it is

Wedding Bonanza is an invitation studio: couples get a cinematic digital invite; admins manage content, themes, media, and a marketing homepage from one panel.

## Who it is for

- **Couples / hosts** — share a branded guest experience (`/invite/:slug`)
- **Studio admins** — configure invitations, themes, media, and the public marketing site

## Jobs to be done

1. Publish a polished guest invite without writing code
2. Pick a distinct visual theme world (not just colors)
3. Control section order, visibility, and copy
4. Manage a marketing homepage that showcases the product
5. Preview drafts, publish, and roll back safely

## Surfaces

| Surface | Route | Mode |
| --- | --- | --- |
| Marketing homepage | `/` | Persuade |
| Guest invite | `/invite/:slug` | Experience |
| Admin panel | `/admin/*` | Operate |

## Constraints

- Stack: Laravel 12 API + React/Vite admin & guest
- Royal Palace flower hero composition stays locked unless explicitly unlocked
- Themes are full layout worlds with section registries and tokens
- Public APIs serve published content only; drafts use signed preview
