# Madar Desktop — Testing Report (v3.0.0, 2026-12-30)

Environment: Linux x86_64, Node 24.22.1, Electron 45.8.3, electron-builder 26.18.0.

## Automated tests — all passing
- `npm test` — frontend unit tests: **9 files, 27 tests passed**.
- `npm run test:desktop` — **4 files, 13 tests passed**:
  - SQLite SQL translation (NOW/CURDATE/CONCAT/ON DUPLICATE KEY → ON CONFLICT), param normalization.
  - Schema creation, unique + foreign-key enforcement with MySQL-compatible error codes.
  - Attendance/settings upserts.
  - Backup creation (VACUUM INTO), validation (header + integrity_check + required tables), restore with pre-restore copy, data survives reopen, invalid-file rejection, rotation keeping newest N.
  - Server integration on a real SQLite file: first-admin setup, second setup rejected (409), class/student/attendance/grade/invoice creation, invoice status change, reports summary, dashboard attendance, 401 without session, wrong-password rejection, teacher role 403 on users/finance, and **data persistence after server + database restart**.
- `npm run typecheck`, `npm run api:typecheck`, `npm run typecheck:electron` — clean (TypeScript strict).
- `npm run lint` — 0 errors (1 pre-existing fast-refresh warning in `button.tsx`).
- `npm run build:desktop` — frontend + server + Electron main/preload build clean.

## Real Electron run (headless, Xvfb, Linux)
- Launched the actual Electron app (`MADAR_SMOKE=1`): window loaded the Arabic setup/login screen, `window.madarDesktop` preload bridge present, `/api/auth/setup-status` returned `needsSetup:true`.
- Database created at `<userData>/Madar/madar.db`; automatic backups created on first run (daily) and on close in `<userData>/Madar/backups/`.

## Windows installer build (on Linux, no Wine)
- `release/win-unpacked/Madar.exe` — PE32+ x86-64 GUI executable, icon + version injected via resedit.
- `release/Madar-Setup.exe` — NSIS-3 Unicode installer (Arabic + English), compiled with makensis from `build/installer.nsi`, icon + version injected. Archive listing verified with 7-Zip: contains Madar.exe, resources/app.asar (dist + dist-server + dist-electron), ar/en locales, uninstaller.
- Installer: per-user install to `%LOCALAPPDATA%\Programs\Madar`, Desktop + Start Menu shortcuts («مدار»), uninstall registry entry, running instance closed before update, **user data in `%APPDATA%\Madar` preserved on uninstall/update**.

## Not tested (honest limits)
- **Not run on a real Windows 10/11 machine** in this environment; installer execution, shortcut creation, and SmartScreen behavior need a Windows smoke test (the GitHub Actions `desktop-windows.yml` workflow builds on `windows-latest`).
- Installer is **not code-signed** (no certificate); SmartScreen may warn.
- MySQL/Docker mode was typechecked but not run against a real MySQL server in this session (unchanged behavior from v2.0.0 apart from the driver abstraction).
- GitHub Pages remains a static frontend only; the desktop app is the offline product.
