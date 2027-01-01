# Madar (مدار) — School Management System

Arabic-first (RTL) school-management system, available as a **standalone Windows desktop app** (Electron + SQLite, fully offline) or on a **local institution server with MySQL** (Docker). No demo accounts and no mock data: on first run the system asks you to create the school admin account, stored with a scrypt-hashed password. Server-side sessions (HttpOnly cookie, 8-hour expiry, token stored as hash) and role permissions are enforced by the API.

## Windows desktop app (recommended for a single computer)
Download/run **`Madar-Setup.exe`** (Windows 10/11 x64, no Node.js needed). Data is stored locally in SQLite under `%APPDATA%\Madar\`, survives updates and normal uninstall, with automatic daily/on-close backups plus manual backup/restore inside the app (Settings section, admin only).

Arabic guide: [docs/DESKTOP-AR.md](docs/DESKTOP-AR.md)  
Login and permissions guide: [docs/LOGIN-AR.md](docs/LOGIN-AR.md)

Build it yourself:
```bash
npm ci
npm run dist:win      # release/Madar-Setup.exe (NSIS x64)
npm run test:desktop  # SQLite + backup/restore + server integration tests
```
Architecture: the existing Express API runs inside the Electron main process on `127.0.0.1` with a random port, backed by SQLite (`node:sqlite`, `DB_DRIVER=sqlite`); the same API still supports MySQL (`DB_DRIVER=mysql`) for the Docker deployment below. Electron uses `contextIsolation`, no `nodeIntegration`, a sandboxed preload bridge, and admin-verified IPC for backup/restore.

## Quick start (Docker, recommended)
```bash
cp .env.compose.example .env   # then set strong MySQL passwords in .env
docker compose up -d --build
```
Open `http://localhost:8080`, create the first admin, then add classes, teachers, students and user accounts.

Full Arabic installation/handover guide: [docs/LOCAL-DEPLOYMENT-AR.md](docs/LOCAL-DEPLOYMENT-AR.md)

## Development
Requirements: Node.js 22.12+, MySQL 8.
```bash
# database: run database/schema.sql, copy server/.env.example to server/.env
npm ci
cd server && npm ci && npm run dev   # API on :4000
npm run dev                          # frontend on :5173, proxies /api to :4000
```
If the API/MySQL is unavailable the UI shows a clear error and no fake data.

## API (all protected except health/setup/login)
- `GET /api/health`, `GET /api/auth/setup-status`, `POST /api/auth/setup` (only when no users exist), `POST /api/auth/login|logout`, `GET /api/auth/me`
- `GET /api/dashboard/summary`
- `GET|POST /api/users`, `PATCH /api/users/:id/active` (admin only)
- `GET|POST|PUT|DELETE /api/students|teachers|classes`
- `GET|POST /api/subjects`, `GET|POST /api/attendance`, `GET|POST /api/grades`
- `GET /api/audit-logs` (admin only)
- `GET|POST /api/invoices`, `PATCH /api/invoices/:id/status`, `DELETE /api/invoices/:id` (finance)
- `GET /api/reports/summary`, `GET|PUT /api/settings`, `POST /api/auth/change-password`

Roles: `super_admin`, `school_admin`, `teacher`, `student`, `parent`. Students/parents only see records linked to their account (`students.user_id` / `students.guardian_user_id`).

## Checks
```bash
npm test && npm run test:desktop && npm run build && npm run lint
npm --prefix server run typecheck && npm run build:desktop
```

## Notes
- GitHub Pages can only host the static frontend; the real system needs the API + MySQL on the institution server (Docker Compose above).
- Never commit `.env` files or real passwords. Put the app behind HTTPS on the internal network and set `COOKIE_SECURE=true`.
