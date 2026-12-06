# Contact Manager

A full-stack contact-management project with a React frontend, Express API, JWT authentication and MongoDB persistence.

## Architecture

```mermaid
flowchart LR
    U[Browser] --> R[React frontend]
    R -->|REST + Bearer token| E[Express API]
    E --> A[JWT verification]
    A --> C[Contact controller]
    C --> M[(MongoDB)]
```

The API scopes contact reads, updates, deletes and searches to the authenticated user's ID. Update operations allow only name, email and phone fields. A text index is defined on these fields; the current search endpoint uses escaped, case-insensitive regular expressions rather than MongoDB text search.

## Local setup

Use Node.js 22 and a reachable MongoDB instance.

1. In `contact-manager-backend`, copy `.env.example` to `.env.development`. Supply a valid MongoDB connection string and strong random secrets. Never commit these values.
2. Run `npm ci` and `npm run dev` in the backend directory.
3. In `contact-manager-frontend`, set `REACT_APP_API_URL` in a local environment file to your backend URL (see the existing frontend configuration), then run `npm ci` and `npm start`.
4. Open the local React app at http://localhost:3000.

Both application directories also contain Dockerfiles. The Compose configuration is retained as an earlier deployment experiment; validate its port mappings and environment configuration before deploying.

## API

All contact routes require a Bearer token.

| Method | Path | Description |
|---|---|---|
| GET | /api/contacts | List own contacts |
| GET | /api/contacts/search?query=... | Search own contacts |
| POST | /api/contacts | Create contact |
| GET | /api/contacts/:id | Read own contact |
| PUT | /api/contacts/:id | Update allowed contact fields |
| DELETE | /api/contacts/:id | Delete own contact |

## Tests

```sh
cd contact-manager-backend
npm ci
npm test
```

The Node test runner exercises authorization filters, validation, ownership assignment, update field allowlisting and literal search escaping with mocked database calls. GitHub Actions runs the backend tests on relevant pushes and pull requests. These unit tests are not a complete integration or security audit.

## Security notes

Previously tracked backend environment files have been removed from the current tree. Their historical contents may remain in Git history and cached images. Rotate any credentials ever committed, revoke old tokens, rebuild affected images, and review repository history before public deployment.

## Engineering lessons

- Enforce ownership at the database query boundary, not just in the UI.
- Avoid passing arbitrary request bodies into database updates.
- Put static routes before parameterized routes.
- Keep secrets out of Git and Docker build contexts.
- Use regression tests to document security expectations.
