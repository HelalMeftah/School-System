# Madar (مدار) — School Management System

A React + TypeScript + Vite school-management interface, with Arabic-first RTL styling and a demo dataset.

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

## GitHub Pages

The Vite base path is configured as `/School-System/`. A GitHub Actions workflow at `.github/workflows/deploy.yml` builds the project and publishes `dist` after pushes to `main`.

In GitHub, open **Settings → Pages** and select **GitHub Actions** as the deployment source. Once the workflow succeeds, the site URL is:

https://helalmeftah.github.io/School-System/

## Current implementation

The current interface contains Dashboard, Students, Teachers, Classes, Attendance, and Grades views. Shared demo records are in `src/data/mock-data.ts`. The repository includes a deployment workflow and the design foundation for the next application modules.

## Important

This is a front-end demonstration using local mock data. It is not connected to a live school database, identity provider, SMS/email gateway, or secure backend. Do not enter real student information. A production deployment needs server-side authentication and authorization, secure sessions, backups, audit retention, and a data-protection review.
