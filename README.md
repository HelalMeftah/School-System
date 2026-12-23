# Madar (مدار) — School Management System

Arabic-first, responsive school administration demo built with React 19, TypeScript, and Vite.

## Run locally

Requirements: Node.js 22.12+ and npm 10+.

```bash
npm install
npm run dev
```

## Quality checks

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## GitHub Pages deployment

The Vite base path is configured as `/School-System/`.

1. Push the project to the `main` branch.
2. In GitHub, open **Settings → Pages**.
3. Choose **GitHub Actions** as the deployment source.
4. Add a Pages workflow that installs dependencies, runs `npm run build`, and uploads the `dist` directory, or use the repository's configured Pages workflow if present.
5. After deployment, open `https://helalmeftah.github.io/School-System/`.

## Demo behavior and data

Demo records are stored in `src/data/mock-data.ts`. Interactive changes are local to the browser session unless a feature explicitly persists a preference. This is a front-end demonstration, not a secure production system. Real student data requires a backend, server-side authorization, secure sessions, backups, audit retention, and a privacy review.

## Current scope

The interface includes a principal dashboard, student directory, teacher and class views, attendance and grades workflows, timetable, alerts, parent-message log, printable reports, calendar, settings, and audit activity. Some workflows use local mock data and are not connected to a live school database or messaging provider.
