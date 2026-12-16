# Wedding Bonanza

Premium interactive 3D wedding invitation platform.

Guests open a unique invitation URL, interact with a cinematic ring-and-box experience, travel through a luxury wedding hall, then scroll into full wedding details and RSVP — all managed from an admin panel.

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, GSAP, Zustand, Lenis |
| Backend | Laravel 12, Sanctum, MySQL (MariaDB) |
| Runtime | XAMPP PHP 8.2 |

## Project structure

```
backend/    Laravel REST API
frontend/   Guest 3D experience + admin dashboard
```

## Setup

### 1. Database

Ensure MySQL/MariaDB is running (XAMPP), then:

```sql
CREATE DATABASE wedding_bonanza CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Backend

```bash
cd backend
cp .env.example .env   # if needed
# Configure DB_* to wedding_bonanza / root
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve
```

API: `http://127.0.0.1:8000`

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

App: `http://localhost:5173`

## Admin access

Super Admin credentials are set via `SUPER_ADMIN_*` in `backend/.env` (never commit real passwords). Seed with:

```bash
php artisan db:seed --class=SuperAdminSeeder
```

- Login UI: `/admin/login`
- Demo invitation: `/invite/demo`

## Guest experience flow

1. Open `/invite/{slug}`
2. Tap the ring → box opens → invitation card
3. Tap the card → cinematic hall camera path
4. Couple names reveal at the stage
5. Scroll for schedule, venue, gallery, RSVP

## Admin modules

Dashboard, Invitations, Couple, Family, Events, Venues, Gallery, RSVPs, Theme/Audio, Contacts
