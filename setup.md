# ZayroFinder Local Setup Guide (No Docker — LLM & Developer Ready)

> **100% Local Workflow (`mise` + No Docker Required).**
> Works identically in **Windows Git Bash (`MINGW64`)**, **PowerShell**, **Windows Terminal (`cmd`)**, **macOS**, and **Linux** using **3 or 4 terminals**:
> - **Terminal 1:** Project-local PostgreSQL 17 cluster (`127.0.0.1:5433`)
> - **Terminal 2 (Optional unless using real Redis):** Local Redis (`127.0.0.1:6379`) when `ZAYROFINDER_USE_IN_MEMORY_SERVICES=false`
> - **Terminal 3:** Django backend API (`127.0.0.1:8000`) via `mise exec`
> - **Terminal 4:** Next.js frontend app (`http://localhost:3000`) via `mise exec`

---

## 🎯 How This Setup Avoids Local Password Errors

Most teammates hit `FATAL: password authentication failed for user "postgres"` or `"zayro_user"` when installing PostgreSQL on Windows because the system Postgres service on port **`5432`** uses a forgotten installer password.

ZayroFinder avoids that completely by using [`server/scripts/local_db.py`](server/scripts/local_db.py) to run a **dedicated, project-scoped PostgreSQL cluster** stored in `server/.pgdata/` on port **`5433`** with **one shared local team credential set**:

| Setting | Value | Notes |
|---|---|---|
| **Server Name (pgAdmin 4)** | `ZayroFinder Local` | Any display label works |
| **Host name/address** | `127.0.0.1` | Always `127.0.0.1` |
| **Port** | `5433` | Avoids system Postgres on `5432` |
| **Database** | `zayrofinder_dev` | Created automatically by `local_db.py` |
| **Username** | `zayro_user` | Cluster superuser (can create/drop `test_*` DBs) |
| **Password** | `zayro_pass` | Local dev password (never used in production) |
| **SSL mode** | `prefer` | Default in pgAdmin 4 |

> **AI Agent Quick Map:**
> - Backend settings: `server/config/settings/base.py`, `server/config/settings/development.py`, `server/config/env.py`
> - Local DB manager: `server/scripts/local_db.py`
> - Seed commands: `seed_superadmin` (`apps/superadmin_core`), `provision_test_accounts` (`apps/user_core`), `seed_demo_fleet` (`apps/devices`)
> - Frontend proxy: `client/next.config.ts` (`BACKEND_INTERNAL_URL` defaults to `http://127.0.0.1:8000`)

---

## 📋 Step 0: Strict Version & Prerequisite Check (Run First — Fail-Fast Gate)

> **For Teammates & AI Agents — MANDATORY FIRST STEP:**
> Run the strict version check **before** touching any `.env` files, dependencies, or servers. If **any** tool below is missing, untrusted, or does not match the pinned version in [`mise.toml`](mise.toml), **STOP immediately and install/configure that tool first.**

| Tool | Required / Pinned Version | Source | Purpose |
|---|---|---|---|
| **mise** | `2026+` (on `PATH`) | System (`winget install jdx.mise`) | Pins & executes exact `node`, `bun`, `python`, `uv` from `mise.toml` |
| **Git** | `2.40+` | System (`winget install Git.Git`) | Version control + Git Bash (`MINGW64`) |
| **PostgreSQL** | `17.x` (server + CLI + pgAdmin 4) | System (`winget install PostgreSQL.PostgreSQL.17`) | Local DB cluster (`initdb`, `pg_ctl`, `psql`, `createdb`) & GUI |
| **Node.js** | `24.18.0` (exact) | [`mise.toml`](mise.toml) | Next.js build/runtime |
| **Bun** | `1.4.4` (exact) | [`mise.toml`](mise.toml) | Frontend package manager & dev runner |
| **Python** | `3.12.16` (exact) | [`mise.toml`](mise.toml) | Django 6 runtime (`server/.venv`) |
| **uv** | `0.11.29` (exact) | [`mise.toml`](mise.toml) | Backend lockfile sync (`uv.lock`) |
| **Redis** *(optional)* | `7.x+` (WSL2 / Memurai / Homebrew) | System / WSL2 | Required **only** if `ZAYROFINDER_USE_IN_MEMORY_SERVICES=false` |

### Strict Check Command — Git Bash (`MINGW64`) / macOS / Linux

Run from repository root:

```bash
set -e
fail() { echo "ERROR: $1"; echo "ACTION REQUIRED: Install or fix it first, then re-run Step 0."; exit 1; }

command -v mise >/dev/null 2>&1 || fail "mise is NOT installed or not on PATH. Install: winget install jdx.mise (Windows) / curl https://mise.run | sh, add ~/.local/bin & ~/.local/share/mise/shims (Windows: %LOCALAPPDATA%/mise/shims) to PATH, and restart terminal."
command -v git >/dev/null 2>&1 || fail "Git is NOT installed. Install Git 2.40+ first (Windows: winget install Git.Git)."
command -v psql >/dev/null 2>&1 || fail "PostgreSQL 17 CLI (psql) is NOT installed or not on PATH. Install PostgreSQL 17 + pgAdmin 4 first."

GIT_VER=$(git --version | awk '{print $3}')
PSQL_MAJ=$(psql --version | sed -E 's/.* ([0-9]+)\..*/\1/')
[ "$PSQL_MAJ" = "17" ] || fail "PostgreSQL major version 17 required (found: $(psql --version)). Install PostgreSQL 17 first."

mise exec -- node --version >/dev/null 2>&1 || fail "mise.toml is untrusted or tools are not installed. Run: mise trust && mise install"
NODE_V=$(mise exec -- node --version | tr -d '\r')
BUN_V=$(mise exec -- bun --version | tr -d '\r')
PY_V=$(mise exec -- python --version | tr -d '\r')
UV_V=$(mise exec -- uv --version | tr -d '\r')

[[ "$NODE_V" == "v24.18.0" ]] || fail "mise Node 24.18.0 required (got: $NODE_V). Run: mise trust && mise install"
[[ "$BUN_V" == "1.4.4" ]]    || fail "mise Bun 1.4.4 required (got: $BUN_V). Run: mise trust && mise install"
[[ "$PY_V" == "Python 3.12.16" ]] || fail "mise Python 3.12.16 required (got: $PY_V). Run: mise trust && mise install"
[[ "$UV_V" == uv\ 0.11.29* ]]     || fail "mise uv 0.11.29 required (got: $UV_V). Run: mise trust && mise install"

echo "PASS: mise=$(mise --version), git=$GIT_VER, psql=$(psql --version), node=$NODE_V, bun=$BUN_V, $PY_V, $UV_V"
```

### Strict Check Command — Windows PowerShell

Run from repository root:

```powershell
$ErrorActionPreference = "Stop"
function Fail($msg) { Write-Host "ERROR: $msg" -ForegroundColor Red; Write-Host "ACTION REQUIRED: Install or fix it first, then re-run Step 0." -ForegroundColor Yellow; exit 1 }

if (-not (Get-Command mise -ErrorAction SilentlyContinue)) { Fail "mise is NOT installed or not on PATH. If installed at $env:USERPROFILE\.local\bin\mise.exe, add $env:USERPROFILE\.local\bin and $env:LOCALAPPDATA\mise\shims to User PATH and restart terminal; otherwise run: winget install jdx.mise" }
if (-not (Get-Command git -ErrorAction SilentlyContinue))  { Fail "Git is NOT installed. Run: winget install Git.Git" }
if (-not (Get-Command psql -ErrorAction SilentlyContinue)) { Fail "PostgreSQL 17 CLI (psql) is NOT installed or not on PATH. Run: winget install PostgreSQL.PostgreSQL.17" }

$psqlVer = (& psql --version)
if ($psqlVer -notmatch '\s17\.') { Fail "PostgreSQL 17 required (got: $psqlVer). Install PostgreSQL 17 first." }

try {
  $nodeV = (& mise exec -- node --version).Trim()
  $bunV  = (& mise exec -- bun --version).Trim()
  $pyV   = (& mise exec -- python --version).Trim()
  $uvV   = (& mise exec -- uv --version).Trim()
} catch {
  Fail "mise.toml is untrusted or pinned tools are missing. Run: mise trust; mise install"
}

if ($nodeV -ne "v24.18.0")       { Fail "mise Node v24.18.0 required (got: $nodeV). Run: mise trust; mise install" }
if ($bunV  -ne "1.4.4")          { Fail "mise Bun 1.4.4 required (got: $bunV). Run: mise trust; mise install" }
if ($pyV   -ne "Python 3.12.16") { Fail "mise Python 3.12.16 required (got: $pyV). Run: mise trust; mise install" }
if ($uvV   -notmatch "^uv 0\.11\.29") { Fail "mise uv 0.11.29 required (got: $uvV). Run: mise trust; mise install" }

Write-Host "PASS: mise=$(& mise --version), $psqlVer, node=$nodeV, bun=$bunV, $pyV, $uvV" -ForegroundColor Green
```

### If `mise` Is Installed at `%USERPROFILE%\.local\bin\mise.exe` But Not Found on `PATH` (Windows Fix Once)

Run once in **PowerShell** (makes `mise` work in **PowerShell**, **CMD / Windows Terminal**, and **Git Bash** after opening a new terminal):

```powershell
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
$entries = @("$env:USERPROFILE\.local\bin", "$env:LOCALAPPDATA\mise\shims")
foreach ($entry in $entries) {
  if (($userPath -split ';') -notcontains $entry) {
    $userPath = "$entry;$userPath"
  }
}
[Environment]::SetEnvironmentVariable("Path", $userPath.TrimEnd(';'), "User")
```

Then open a **new** terminal window in repository root and run:

```bash
mise trust
mise install
```

> **If you want real local Redis on Windows (`ZAYROFINDER_USE_IN_MEMORY_SERVICES=false`):** check WSL2 Ubuntu Redis first (`wsl -d Ubuntu -- which redis-server`). If missing, install it once: `wsl -d Ubuntu -- bash -c "sudo apt update && sudo apt install -y redis-server"`.

---

## 🔐 Step 1: Configure Environment Files (Run Once)

Run from repository root in **Git Bash (`MINGW64`)**:

```bash
cp -n client/.env.example client/.env
cp -n server/.env.example server/.env
```

Generate a local `DJANGO_SECRET_KEY`:

```bash
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

### Edit `server/.env`

Ensure these non-secret local defaults match `server/.env.example`:

```env
DEBUG=True
DATABASE_URL=postgresql://zayro_user:zayro_pass@127.0.0.1:5433/zayrofinder_dev
DJANGO_SECRET_KEY=<paste-generated-50-char-secret>
DJANGO_SETTINGS_MODULE=config.settings.development
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost,testserver
DJANGO_CSRF_TRUSTED_ORIGINS=http://127.0.0.1:3000,http://localhost:3000
DJANGO_CORS_ALLOWED_ORIGINS=http://127.0.0.1:3000,http://localhost:3000
FRONTEND_BASE_URL=http://127.0.0.1:3000

# Initial SuperAdmin for `python manage.py seed_superadmin`
SUPERADMIN_EMAIL=admin@gmail.com
SUPERADMIN_USERNAME=superadmin
SUPERADMIN_PASSWORD=<strong-password-14+-chars-upper-lower-number-symbol>

# Uses local in-memory cache/channels (set to `false` if running local Redis on 127.0.0.1:6379)
ZAYROFINDER_USE_IN_MEMORY_SERVICES=true
REDIS_URL=redis://127.0.0.1:6379/0

# Gmail SMTP + django-post_office (16-char Google App Password)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=true
EMAIL_USE_SSL=false
EMAIL_HOST_USER=<your-gmail-address>@gmail.com
EMAIL_HOST_PASSWORD=<your-16-char-gmail-app-password>
DEFAULT_FROM_EMAIL=ZayroFinder <<your-gmail-address>@gmail.com>
POST_OFFICE_DEFAULT_PRIORITY=now
```

> **Gmail App Password (for real OTPs during local testing):**
> Enable 2-Step Verification on your Google Account -> **Google Account -> Security -> App passwords** -> generate a 16-character password for `Mail` and put it in `EMAIL_HOST_PASSWORD` inside `server/.env`.

> **Production `django-post_office` Security Rules (Enforced):**
> 1. `config/settings/production.py` enforces `EMAIL_USE_TLS=True` (port `587`) or `EMAIL_USE_SSL=True` (port `465`) and rejects insecure ports.
> 2. `POST_OFFICE["LOG_LEVEL"] = 1` logs failures only (no duplicate OTP success logs). Schedule daily DB cleanup so old OTP bodies never linger:
>    `mise exec -- .venv/Scripts/python.exe manage.py cleanup_mail --days=1`
> 3. Run queued mail flush every 10–30s via cron/systemd in production (`mise exec -- .venv/Scripts/python.exe manage.py send_queued_mail`) and configure **SPF, DKIM, and DMARC** DNS records on your sending domain.

### Edit `client/.env`

```env
NEXT_PUBLIC_API_BASE_URL=/api/v1
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=<your-google-maps-browser-key>
NEXT_PUBLIC_GOOGLE_MAP_ID=
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<optional-google-oauth-client-id>
```

> - Keep `NEXT_PUBLIC_API_BASE_URL=/api/v1` so browser requests go same-origin through `client/next.config.ts` (`http://127.0.0.1:8000`) and CSRF/cookies always work on both `localhost:3000` and `127.0.0.1:3000`.

> - Never commit `server/.env` or `client/.env` (both are gitignored).
> - `server/config/env.py` automatically loads `server/.env` whenever you run `manage.py`, `asgi.py`, or `wsgi.py`.
> - Delete `NEXT_PUBLIC_MAP_TILE_URL` if upgrading an old `.env` — maps now use Google Maps via `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.

---

## 📦 Step 2: Install Dependencies via `mise` (Run Once or After Lockfile Updates)

### Backend (`server/`)

```bash
cd server
mise exec -- python -m uv sync --frozen --no-install-project
```

Verify the virtualenv Python works (`3.12.16`):

```bash
# Windows (Git Bash / PowerShell / CMD)
.venv/Scripts/python.exe --version

# macOS / Linux
# .venv/bin/python --version
```

### Frontend (`client/`)

```bash
cd client
mise exec -- bun install --frozen-lockfile
```

---

## 🚀 Step 3: Start All Services with `mise` (3 or 4 Terminals in Order)

Start terminals **in order (`1 -> 2 -> 3 -> 4`)**. Always keep `mise trust && mise install` completed from Step 0.

### Terminal 1: Start Local PostgreSQL (`127.0.0.1:5433`) — **START FIRST**

**Git Bash (`MINGW64`):**
```bash
cd server && mise exec -- .venv/Scripts/python.exe scripts/local_db.py serve
```

**PowerShell / Windows Terminal (`cmd`):**
```powershell
cd server; mise exec -- .venv\Scripts\python.exe scripts\local_db.py serve
```
*(In `cmd`, replace `;` with `&&`. On macOS / Linux, use `.venv/bin/python`.)*

Expected output:

```text
PostgreSQL serving on 127.0.0.1:5433 (db=zayrofinder_dev, user=zayro_user)
```

Leave Terminal 1 running. *(Optional background mode: `start` / `status` / `stop`.)*

---

### Terminal 2: Start Local Redis (`127.0.0.1:6379`) — **OPTIONAL / IF `ZAYROFINDER_USE_IN_MEMORY_SERVICES=false`**

- **In-memory mode (`ZAYROFINDER_USE_IN_MEMORY_SERVICES=true`, default):** Skip this terminal — Django uses `LocMemCache` + `InMemoryChannelLayer`.
- **Real Redis mode (`ZAYROFINDER_USE_IN_MEMORY_SERVICES=false` in `server/.env`):**

**Windows (Git Bash, PowerShell, or CMD via WSL2 Ubuntu):**
```bash
wsl -d Ubuntu -- redis-server --bind 127.0.0.1 --port 6379
```
*(Verify in another tab: `wsl -d Ubuntu -- redis-cli -h 127.0.0.1 -p 6379 ping` -> `PONG`.)*

**macOS / Linux:**
```bash
redis-server --bind 127.0.0.1 --port 6379
```

---

### Terminal 3: Migrate, Seed Accounts & Start Django (`127.0.0.1:8000`) — **START NEXT**

> Always run inside `server/`. `server/config/env.py` loads `server/.env` automatically.

**Git Bash (`MINGW64`):**
```bash
cd server && \
mise exec -- .venv/Scripts/python.exe manage.py migrate --noinput && \
mise exec -- .venv/Scripts/python.exe manage.py seed_superadmin && \
mise exec -- .venv/Scripts/python.exe manage.py runserver 127.0.0.1:8000
```

**PowerShell:**
```powershell
cd server
mise exec -- .venv\Scripts\python.exe manage.py migrate --noinput
mise exec -- .venv\Scripts\python.exe manage.py seed_superadmin
mise exec -- .venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

**CMD (`Windows Terminal` Command Prompt):**
```bat
cd server && mise exec -- .venv\Scripts\python.exe manage.py migrate --noinput && mise exec -- .venv\Scripts\python.exe manage.py seed_superadmin && mise exec -- .venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

*(Optional QA/team dataset — pipe JSON into `provision_test_accounts --stdin --confirm-test-data`, minimum 12 chars for users and 14 chars for SuperAdmins, upper + lower + digit + symbol):*

```bash
cat path/to/seed-accounts.json | mise exec -- .venv/Scripts/python.exe manage.py provision_test_accounts --stdin --confirm-test-data
```

---

### Terminal 4: Start Next.js Frontend (`http://localhost:3000`) — **START LAST**

**Git Bash (`MINGW64`) / CMD / macOS / Linux:**
```bash
cd client && mise exec -- bun run dev
```

**PowerShell:**
```powershell
cd client; mise exec -- bun run dev
```

Open **`http://localhost:3000`** in your browser.

---

## 🗄️ Step 4: Connect pgAdmin 4 (When & Exact Credentials)

### When to Connect pgAdmin 4

- **Minimum requirement:** Connect **after Step 3 Terminal 1** (`local_db.py serve`) is running on `127.0.0.1:5433`.
- **Recommended timing:** Connect **right after running `manage.py migrate`** in Terminal 3 so all ZayroFinder tables (`user_core_user`, `user_core_registereddevice`, `user_core_locationupdate`, `superadmin_core_auditevent`, `token_blacklist_outstandingtoken`) already appear under `Schemas -> public -> Tables`.
- You can connect **before or after** starting `manage.py runserver` — Django and pgAdmin 4 safely share the same PostgreSQL server on port `5433`.

### Click-by-Click Setup Inside pgAdmin 4

#### Method A — Save Permanent Server in Object Explorer (Recommended)
1. Open **pgAdmin 4** desktop app.
2. In the top-left **Object Explorer** panel, right-click **Servers** -> **Register** -> **Server...**.
3. On the **General** tab:
   - **Name:** `ZayroFinder Local`
4. Click the **Connection** tab and fill in:
   - **Host name/address:** `127.0.0.1`
   - **Port:** **`5433`** *(Do **NOT** leave `5432` — `5432` hits your Windows installer Postgres and rejects `zayro_user`)*
   - **Maintenance database:** `zayrofinder_dev`
   - **Username:** `zayro_user`
   - **Password:** `zayro_pass`
   - Toggle **Save password?** ON.
5. *(Optional)* On the **Parameters** tab: ensure `sslmode` = `prefer`.
6. Click **Save**.
7. In the left sidebar expand:
   **Servers -> ZayroFinder Local -> Databases -> zayrofinder_dev -> Schemas -> public -> Tables**.
8. Right-click any table (e.g., `user_core_user`) -> **View/Edit Data -> All Rows** (or **Tools -> Query Tool** to run SQL).

#### Method B — Quick Welcome Screen (Query Tool / PSQL Workspace)
1. Click the **Query Tool** icon (or **PSQL** icon) on the pgAdmin 4 Welcome screen.
2. Fill **"Let's connect to the server"**:
   - **Server Name:** `ZayroFinder Local`
   - **Host name/address:** `127.0.0.1`
   - **Port:** **`5433`**
   - **Database:** `zayrofinder_dev`
   - **User:** `zayro_user`
   - **Password:** `zayro_pass`
   - **SSL mode:** `prefer`
3. Click **Connect & Open Query Tool** (or **Connect & Open PSQL**).

> If pgAdmin 4 pops **"Please enter the password for user 'zayro_user'"**: type **`zayro_pass`** and confirm **Port is `5433`**.

---

## ✅ Step 5: Verify & Run All Tests (Before Every Commit/PR)

Stop or keep servers running in Terminals 1–4, and run checks in another shell (Keep Terminal 1 Postgres running for Django tests!).

### Backend Checks & Django Tests (`server/`)

```bash
cd server
mise exec -- .venv/Scripts/python.exe manage.py check
mise exec -- .venv/Scripts/python.exe manage.py migrate --check
mise exec -- .venv/Scripts/python.exe manage.py makemigrations --check --dry-run
mise exec -- .venv/Scripts/python.exe manage.py test
```

Expected: `Ran 83 test(s)... OK`.

### Frontend Checks (`client/`)

```bash
cd client
mise exec -- bun run typecheck

# Clean production build check without disturbing a running `bun run dev` `.next` folder:
NEXT_DIST_DIR=.next-build mise exec -- bun run build && rm -rf .next-build
```

### Live Endpoint Health Checks

```bash
curl -sS http://127.0.0.1:8000/api/v1/health
curl -sS http://localhost:3000/api/v1/health
```

Both must return: `{"success": true, "data": {"status": "healthy", "database": "ready"}}`.

---

## 🛠️ Error Fix Playbook (For Devs & AI Agents)

| Error | Root Cause | Exact Fix |
|---|---|---|
| `mise: command not found` / `'mise' is not recognized` | `%USERPROFILE%\.local\bin` missing from Windows `PATH` or `mise` not installed | Install `mise` (`winget install jdx.mise`), add `%USERPROFILE%\.local\bin` & `%LOCALAPPDATA%\mise\shims` to User `PATH`, restart terminal, run `mise trust && mise install` |
| `mise.toml` ignored / wrong Node or Bun version | `mise trust` not executed yet | Run `mise trust && mise install` in repo root and verify Step 0 passes |
| `Unable to verify username availability` / fetch fails with `C:/Program Files/Git/api/v1` | Git Bash (MSYS2) converted inherited `NEXT_PUBLIC_API_BASE_URL=/api/v1` into a Windows path | Open a fresh terminal (or `unset NEXT_PUBLIC_API_BASE_URL`), keep frontend vars only in `client/.env`, and restart `mise exec -- bun run dev` |
| `FATAL: password authentication failed for user "zayro_user"` on port `5432` | Connected to system Windows Postgres (`5432`) instead of project cluster (`5433`) | Start `mise exec -- .venv/Scripts/python.exe scripts/local_db.py serve` (Terminal 1), use `127.0.0.1:5433` in `server/.env` and pgAdmin 4 |
| `psycopg.errors.ConnectionTimeout` | Terminal 1 (`local_db.py serve`) is not running | Start `mise exec -- .venv/Scripts/python.exe scripts/local_db.py serve` in `server/` first |
| `ConnectionRefusedError` on port `6379` (Redis) | `ZAYROFINDER_USE_IN_MEMORY_SERVICES=false` without local Redis running | Set `ZAYROFINDER_USE_IN_MEMORY_SERVICES=true` in `server/.env` and restart Django |
| `permission denied to create database` during `manage.py test` | Non-superuser DB role lacks `CREATEDB` | Use `local_db.py` (`zayro_user` is superuser) or run `ALTER USER zayro_user CREATEDB;` |
| `ImproperlyConfigured: DATABASE_URL must be set` | Missing `server/.env` | Copy `server/.env.example` to `server/.env` |
| `429 Too Many Requests` on `/api/v1/auth/login` | Login rate limit (`5/minute`) hit during rapid sign-in tests | Wait 60 seconds before retrying login |
| Google Map shows missing key error box | Missing `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Add valid key in `client/.env` and restart `mise exec -- bun run dev` |
| `Google Maps JavaScript API error: ApiTargetBlockedMapError` | Maps JavaScript API disabled on key or stale root `.env` key injected into shell | Enable **Maps JavaScript API** on your Google Cloud key, verify `client/.env`, and restart Terminal 4 in a fresh terminal |
| Next.js `EPERM` or `(stale)` Turbopack chunk error | Corrupted `.next` cache or hard reload needed | Delete `client/.next`, restart `mise exec -- bun run dev`, hard-refresh browser (`Ctrl+Shift+R`) |
| Reset entire local database cleanly | Corrupted local DB state | Stop Terminal 1 (`Ctrl+C`), delete `server/.pgdata`, run Terminal 1 -> `migrate` -> `seed_superadmin` |

---

## 📂 Project Structure Reference

```text
ZayroFinder/
├── client/                          # Next.js 16 + React 19 + TypeScript + Tailwind v4 + Bun
│   ├── src/
│   │   ├── app/                     # App Router routes (landing, user, superadmin, /track)
│   │   ├── features/                # auth, landing, user-panel, superadmin-panel
│   │   └── shared/                  # Google Maps, BroadcastChannel sync, HttpClient, UI
│   ├── package.json
│   ├── bun.lock
│   └── .env.example
├── server/                          # Django 6 + DRF + SimpleJWT + Channels
│   ├── apps/
│   │   ├── user_core/               # User auth, OTP, devices, location timers, alerts
│   │   ├── superadmin_core/         # SuperAdmin console, user mgmt, immutable audit logs
│   │   └── health/                  # Health & readiness endpoints
│   ├── config/
│   │   ├── env.py                   # Auto-loads server/.env for local execution
│   │   ├── settings/                # base.py, development.py, local.py, production.py
│   │   ├── asgi.py / wsgi.py
│   ├── scripts/
│   │   └── local_db.py              # Cross-platform local PostgreSQL 17 cluster helper
│   ├── manage.py
│   ├── pyproject.toml
│   ├── uv.lock
│   └── .env.example
├── docs/screenshots/                # App UI screenshots used in README.md
├── CONTRIBUTING.md
├── mise.toml                        # Pinned runtimes (node 24.18.0, bun 1.4.4, python 3.12.16, uv 0.11.29)
├── README.md
└── setup.md                         # This guide
