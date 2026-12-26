# Demo accounts

The application currently uses a local-only demo authentication flow. These accounts are for development and preview only.

All demo accounts use the password: `Madar2026`

| Role | Email |
| --- | --- |
| System administrator | `superadmin@madar.edu` |
| School administrator | `admin@madar.edu` |
| Teacher | `teacher@madar.edu` |
| Student | `student@madar.edu` |
| Parent | `parent@madar.edu` |

## Session behavior

- A successful demo sign-in is persisted in browser local storage.
- Signing out clears the current demo user.
- The app shell redirects unauthenticated visitors to `/login`.
- The login page redirects signed-in users to the app home.
- Navigation items are filtered by the signed-in role.

## Important security note

This is not production authentication. Credentials and role profiles are bundled with the frontend, and the session is stored locally in the browser. Do not use real student, parent, or staff data. A production release must replace this flow with server-side authentication, secure cookies or an equivalent session mechanism, and server-enforced authorization.
