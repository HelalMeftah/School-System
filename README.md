# School System — منصة الإدارة المدرسية

A bilingual (Arabic/English), role-aware school management platform built with React, TypeScript, and Vite. The project is being developed incrementally with a feature-based architecture and a mock API for local development.

## Technology

- React 19, TypeScript (strict), Vite 7
- React Router 7
- Tailwind CSS 4 with the official Vite plugin; Radix UI primitives
- TanStack Query 5 and TanStack Table 8
- Zustand for client-side UI state
- React Hook Form and Zod
- Recharts, Lucide React, Sonner
- i18next / react-i18next and date-fns
- MSW for API mocking
- Vitest, React Testing Library, and Playwright

## Requirements

- Node.js 22.12+ (recommended)
- npm 10+

## Getting started

```bash
npm install
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`.

## Quality checks

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Run browser tests with `npm run test:e2e` after installing the Playwright browser using `npx playwright install`.

## Project status

The repository is being upgraded in verified, incremental deliverables. The current commit establishes the modern toolchain and quality scripts while retaining the existing application until the application-shell migration is completed.

## Important

The initial authentication and API layers are intended for demonstration and development. Mock authentication and MSW data are not a security boundary and must not be used to protect real student information. A production deployment requires a trusted backend, server-side authorization, secure session management, audit logging, and an appropriate data-protection review.
