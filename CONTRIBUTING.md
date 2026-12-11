# Contributing to ZayroFinder

ZayroFinder runs **100% natively without Docker** across **Git Bash (`MINGW64`)**, **PowerShell**, **macOS**, and **Linux**. Every contributor uses isolated frontend (`client/node_modules`) and backend (`server/.venv`) dependencies plus a dedicated project-local PostgreSQL 17 cluster (`server/.pgdata` on port `5433`).

---

## 1. Non-Negotiable Rules

1. **No Docker required:** Never reintroduce `docker-compose` dependencies into local setup scripts without team approval.
2. **Keep environments isolated:** Frontend packages stay in `client/node_modules/` (`bun`), backend packages stay in `server/.venv/` (`uv`), and local DB files stay in `server/.pgdata/`. Never install project libraries globally.
3. **Never delete or regenerate lockfiles** (`client/bun.lock`, `server/uv.lock`) to work around install issues.
4. **Never commit secrets:** Keep `server/.env`, `client/.env`, `.pgdata/`, keys, and passwords out of Git. Only commit `.env.example` templates with placeholders.
5. **Never place backend secrets in `NEXT_PUBLIC_*`** variables (they are exposed to browser code).
6. **Never commit or push directly to `main`** without review/approval; work on descriptive `feature/`, `bugfix/`, `hotfix/`, or `docs/` branches.
7. **Run all verification checks** (`manage.py test`, `manage.py check`, `bun run typecheck`, `next build`) before opening a PR.

---

## 2. Approved Tooling & Layout

| Tool | Version | Purpose |
|---|---|---|
| **Git** | `2.40+` | Version control |
| **PostgreSQL** | `17` | Database server, `psql`, `initdb`, `pg_ctl`, **pgAdmin 4** |
| **Python + uv** | `3.12.x` + `uv` | Django 6 API & virtual environment (`server/.venv`) |
| **Node.js + Bun** | `24.x` + `Bun 1.4+` | Next.js 16 client & lockfile installs (`client/node_modules`) |

```text
ZayroFinder/
├── client/                  # Next.js 16 + React 19 + TypeScript + Tailwind v4 + Bun
│   ├── src/app/             # App Router pages (/, /dashboard, /find-device, /superadmin/*, /track)
│   ├── src/features/        # auth, landing, user-panel, superadmin-panel
│   └── src/shared/          # Google Maps, BroadcastChannel sync, HttpClient, shared UI
├── server/                  # Django 6 + DRF + SimpleJWT + Channels
│   ├── apps/user_core/      # Accounts, JWT cookies, devices, location consent timers
│   ├── apps/superadmin_core/# SuperAdmin views, user governance, AuditEvent ledger
│   ├── config/              # settings/base.py, development.py, env.py, urls.py
│   └── scripts/local_db.py  # Cross-platform local PostgreSQL 17 cluster manager
├── docs/screenshots/        # UI screenshots for README.md
├── CONTRIBUTING.md          # This guide
├── README.md                # Project overview & screenshots
└── setup.md                 # Full step-by-step setup & troubleshooting guide
```

---

## 3. Local Setup & Daily Run Summary (From `setup.md`)

### Step A — Environment Files & Dependencies (Run Once)

In **Git Bash (`MINGW64`)**:

```bash
cp -n client/.env.example client/.env
cp -n server/.env.example server/.env

# Backend dependencies
cd server
python -m pip install --upgrade uv
python -m uv sync --frozen --no-install-project

# Frontend dependencies
cd ../client
bun install --frozen-lockfile
```

Verify `server/.env` contains:
- `DATABASE_URL=postgresql://zayro_user:zayro_pass@127.0.0.1:5433/zayrofinder_dev`
- `DJANGO_SECRET_KEY=<generated-50-char-secret>`
- `ZAYROFINDER_USE_IN_MEMORY_SERVICES=true`
- `SUPERADMIN_EMAIL`, `SUPERADMIN_USERNAME`, `SUPERADMIN_PASSWORD` (>= 14 chars, mixed case + digit + symbol)

Verify `client/.env` contains:
- `NEXT_PUBLIC_API_BASE_URL=/api/v1` (same-origin proxy to Django `127.0.0.1:8000` via `client/next.config.ts`)
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=<your-google-maps-key>`

### Step B — Run in 3 Terminals (In Order)

*(Use `.venv/Scripts/python.exe` on Windows Git Bash/PowerShell, or `.venv/bin/python` on macOS/Linux.)*

1. **Terminal 1 (Database — port `5433`):**

```bash
cd server
.venv/Scripts/python.exe scripts/local_db.py serve
```

2. **Terminal 2 (Django API — port `8000`):**

```bash
cd server
.venv/Scripts/python.exe manage.py migrate --noinput
.venv/Scripts/python.exe manage.py seed_superadmin
.venv/Scripts/python.exe manage.py runserver 127.0.0.1:8000
```

*(Optional QA user/admin batch seeding: `cat seed-accounts.json | .venv/Scripts/python.exe manage.py provision_test_accounts --stdin --confirm-test-data`.)*

3. **Terminal 3 (Next.js Client — port `3000`):**

```bash
cd client
bun run dev
```

### Step C — Required Verification Commands

```bash
# Backend checks & full test suite (run in server/ while Terminal 1 Postgres is up)
cd server
.venv/Scripts/python.exe manage.py check
.venv/Scripts/python.exe manage.py migrate --check
.venv/Scripts/python.exe manage.py makemigrations --check --dry-run
.venv/Scripts/python.exe manage.py test

# Frontend typecheck & clean production build
cd ../client
bun run typecheck
NEXT_DIST_DIR=.next-build bun run build && rm -rf .next-build
```

---

## 4. pgAdmin 4 Connection & Important PostgreSQL Commands

### When & How to Connect pgAdmin 4

- **When:** After starting Terminal 1 (`local_db.py serve`) and preferably after `manage.py migrate`.
- **pgAdmin 4 Connection Settings:**
  - **Host name/address:** `127.0.0.1`
  - **Port:** `5433` *(project cluster; do not confuse with system Windows Postgres on `5432`)*
  - **Database:** `zayrofinder_dev`
  - **Username:** `zayro_user`
  - **Password:** `zayro_pass`
  - **SSL mode:** `prefer`

### Essential PostgreSQL / pgAdmin 4 Query Tool Commands

Open **Tools -> Query Tool** inside pgAdmin 4 (connected to `zayrofinder_dev`), or connect via CLI:

```bash
PGPASSWORD=zayro_pass psql -h 127.0.0.1 -p 5433 -U zayro_user -d zayrofinder_dev
```

#### 1. Inspect Database Tables & Sizes

```sql
-- List all application tables in public schema
SELECT tablename
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- Check row counts and disk sizes per table
SELECT
  relname AS table_name,
  n_live_tup AS row_count,
  pg_size_pretty(pg_total_relation_size(relid)) AS total_size
FROM pg_stat_user_tables
ORDER BY n_live_tup DESC;
```

#### 2. Inspect Users, Roles & Location Permission Timers

```sql
SELECT
  id,
  email,
  username,
  role,
  is_active,
  email_verified,
  location_consent,
  location_allow_until_close,
  location_allow_24h,
  location_allow_24h_expires_at,
  location_allow_1w,
  location_allow_1w_expires_at,
  location_allow_forever,
  last_login
FROM user_core_user
ORDER BY id;
```

#### 3. Inspect Enrolled Devices & Rolling 5-Fix GPS History

```sql
-- Registered devices by owner
SELECT
  d.id,
  u.email AS owner_email,
  d.name,
  d.device_type,
  d.pairing_code,
  d.is_active,
  d.last_seen
FROM user_core_registereddevice d
JOIN user_core_user u ON u.id = d.user_id
ORDER BY d.id DESC;

-- Latest GPS fixes
SELECT
  l.id,
  u.email,
  l.latitude,
  l.longitude,
  l.accuracy_meters,
  l.capture_status,
  l.created_at
FROM user_core_locationupdate l
JOIN user_core_user u ON u.id = l.user_id
ORDER BY l.created_at DESC
LIMIT 25;
```

#### 4. Inspect SuperAdmin Audit Events & Active/Blacklisted JWT Tokens

```sql
-- Recent audit events (uses `username_*` attribution fields)
SELECT
  a.id,
  a.action,
  u.email AS username_email,
  a.username_role,
  a.target_type,
  a.target_id,
  a.created_at
FROM superadmin_core_auditevent a
LEFT JOIN user_core_user u ON u.id = a.username_id
ORDER BY a.created_at DESC
LIMIT 30;

-- Check issued vs blacklisted refresh tokens
SELECT
  o.id,
  u.email,
  o.created_at,
  o.expires_at,
  (b.id IS NOT NULL) AS is_blacklisted
FROM token_blacklist_outstandingtoken o
JOIN user_core_user u ON u.id = o.user_id
LEFT JOIN token_blacklist_blacklistedtoken b ON b.token_id = o.id
ORDER BY o.created_at DESC
LIMIT 25;
```

#### 5. Manual Role / Database Provisioning (If Using Custom System Postgres on `5432`)

```sql
-- Run as superuser (e.g., `postgres`) if manually configuring an external Postgres server:
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'zayro_user') THEN
    CREATE USER zayro_user WITH PASSWORD 'zayro_pass' CREATEDB;
  ELSE
    ALTER USER zayro_user WITH PASSWORD 'zayro_pass' CREATEDB;
  END IF;
END
$$;

CREATE DATABASE zayrofinder_dev OWNER zayro_user;
GRANT ALL PRIVILEGES ON DATABASE zayrofinder_dev TO zayro_user;
```

#### 6. Clean Up Stale Test Database or Reset Schema

```sql
-- Check active connections on zayrofinder_dev
SELECT pid, usename, application_name, client_addr, state
FROM pg_stat_activity
WHERE datname = 'zayrofinder_dev';

-- Drop leftover test database if an interrupted test run left `test_zayrofinder_dev`
DROP DATABASE IF EXISTS test_zayrofinder_dev;
```

#### 7. PSQL Meta-Commands (Inside pgAdmin 4 PSQL Workspace or `psql`)

| Command | Purpose |
|---|---|
| `\l` | List all databases |
| `\du` | List roles and privileges (`CREATEDB`, `SUPERUSER`) |
| `\dt` | List all tables in current database |
| `\d user_core_user` | Show columns, types, and indexes of `user_core_user` |
| `\conninfo` | Show active database, user, host, and port |
| `\q` | Exit PSQL |

---

## 5. Frontend & Code Quality Conventions

- Use relative CSS units (`rem`, `em`, `clamp(...)`, `cqi`, `%`) in `client/src`; avoid hardcoded `px` lengths where relative/fluid sizing belongs.
- Keep functions modular, avoid duplicating API/sync logic, and preserve existing comments/docstrings.
- Never bypass CSRF, role-scoped JWT cookies, or server-side rate limiters.
