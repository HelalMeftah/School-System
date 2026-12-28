# Madar (مدار) — School Management System

Arabic-first school-management system built with React, TypeScript, and Vite. The project now includes a separate local Node.js API and a MySQL schema.

## Requirements

- Node.js 22.12+ and npm 10+
- MySQL Server 8.0+ (running locally)
- MySQL Workbench (recommended, optional)

## Run the frontend

```bash
npm install
npm run dev
```

## Set up the local MySQL database

1. Install and start MySQL Server on your computer.
2. Open MySQL Workbench or the MySQL command-line client.
3. Run the SQL script in `database/schema.sql`. It creates the `madar_school` database and the tables for users, students, teachers, classes, subjects, attendance, grades, fee invoices, and audit logs.
4. Create a dedicated local database user and grant it access. Example (choose your own strong password):

```sql
CREATE USER 'madar_app'@'localhost' IDENTIFIED BY 'REPLACE_WITH_A_STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
ON madar_school.* TO 'madar_app'@'localhost';
FLUSH PRIVILEGES;
```

5. Copy `server/.env.example` to `server/.env` and enter the local MySQL username/password. Never commit `server/.env`.
6. Install the API dependencies and start the API:

```bash
cd server
npm install
npm run dev
```

The API runs at `http://localhost:4000`. Keep it running while using the frontend.

## Student data integration

The student directory requests records from `VITE_API_URL` (default: `http://localhost:4000/api`). Copy `.env.example` to `.env` and adjust the URL when the API is hosted elsewhere.

When the API or MySQL is unavailable, the frontend shows the bundled demo students and clearly labels that data as local-only. New students created in demo mode are not persisted. When connected, new students are inserted through the API; the selected grade is linked to the first class whose `grade_level` exactly matches it, if such a class exists.

## API endpoints currently scaffolded

- `GET /api` — API information
- `GET /api/health` — API and MySQL connection status
- `GET /api/students` — list students from MySQL
- `POST /api/students` — create a student in MySQL

Example request body for creating a student:

```json
{
  "studentNumber": "STU-1001",
  "firstName": "Ahmed",
  "lastName": "Ali",
  "email": "ahmed@example.com",
  "phone": null,
  "status": "active"
}
```

## Quality checks

Frontend:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Backend (from repository root):

```bash
npm run api:typecheck
npm run api:build
```

## GitHub Pages

GitHub Pages hosts only the static frontend. It cannot run this Node.js API or access a MySQL database installed on your personal computer. MySQL-backed data is available when the API and database are running on the local machine. A remotely accessible deployment requires hosting the API and database separately with appropriate network security.

## Security note

The current login screen is still a demo login and has not yet been connected to server-side authentication. Do not enter real student or family information until authentication, role authorization, validation, backups, audit policies, and privacy safeguards are completed. Keep database credentials only in the ignored local `server/.env` file.
