# ZayroFinder

ZayroFinder is a consent-first, browser-based device verification, live GPS tracking, and remote acoustic recovery platform built with **Next.js 16** and **Django 6** backed by **PostgreSQL 17**.

## Core Highlights

- **Consent-Verified Tracking:** Browser geolocation with explicit permission timers, rolling 5-fix trail history, and instant history clearing.
- **Interactive Google Maps:** Live multi-device & operator map locators across both User and SuperAdmin portals.
- **Role-Scoped Security:** HttpOnly JWT cookies (`5m` access + `30d` rotating refresh), CSRF protection, and server-side rate limiting.
- **Instant Multi-Tab Sync:** Cross-tab theme, device/user status, and sign-out synchronization via `BroadcastChannel`.
- **SuperAdmin Governance:** Fleet command overview, device locator, user suspension controls, and immutable audit ledger.

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, `@googlemaps/js-api-loader`, Bun
- **Backend:** Django 6, Django REST Framework, SimpleJWT (with token blacklist), Channels, Python 3.12 (`uv`)
- **Database:** Local PostgreSQL 17 (no Docker required)

---

## Screenshots

### 1. Landing Page
![ZayroFinder Landing Page](docs/screenshots/landing-page.png)

### 2. User Dashboard — Enrolled Devices Overview
![User Dashboard Overview](docs/screenshots/user-dashboard.png)

### 3. User Dashboard — Find My Device (Live Google Maps)
![User Find My Device Google Maps](docs/screenshots/user-find-device.png)

### 4. SuperAdmin Dashboard — Global Fleet Overview
![SuperAdmin Global Dashboard](docs/screenshots/superadmin-dashboard.png)

### 5. SuperAdmin Dashboard — Locate Device (Live Google Maps)
![SuperAdmin Locate Device Google Maps](docs/screenshots/superadmin-locate-device.png)

---

## Quick Start (Local, No Docker)

See **[setup.md](setup.md)** for complete step-by-step terminal commands, account seeding, and **pgAdmin 4** credentials, and **[CONTRIBUTING.md](CONTRIBUTING.md)** for contributor guidelines and PostgreSQL SQL commands.

```bash
# Prerequisite — Verify mise & install pinned runtimes
mise --version && mise trust && mise install

# Terminal 1 — Project-local PostgreSQL 17 (127.0.0.1:5433)
cd server && mise exec -- .venv/Scripts/python.exe scripts/local_db.py serve

# Terminal 2 — Migrate, seed SuperAdmin & start Django (127.0.0.1:8000)
cd server && mise exec -- .venv/Scripts/python.exe manage.py migrate && mise exec -- .venv/Scripts/python.exe manage.py seed_superadmin && mise exec -- .venv/Scripts/python.exe manage.py runserver 127.0.0.1:8000

# Terminal 3 — Start Next.js frontend (http://localhost:3000)
cd client && mise exec -- bun run dev
```
