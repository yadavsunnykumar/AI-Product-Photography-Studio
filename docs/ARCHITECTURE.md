# Architecture

    React SPA ──/api/v1──▶ FastAPI
                             api          HTTP, validation, auth
                             services     business rules, transactions
                             repositories queries, always scoped to the owner
                             models       SQLAlchemy ──▶ PostgreSQL
                             (Phase 2)    storage adapter ──▶ object storage
                             (Phase 3)    ai/ providers ──▶ OpenAI, others

## Folders

    backend/app/{api,services,repositories,models,schemas,core}
    backend/alembic/     migrations
    backend/tests/
    frontend/src/app/            router, layout, query client
    frontend/src/features/       auth, dashboard, projects
    frontend/src/components/ui/  shadcn-style primitives
    frontend/src/lib/            API client, helpers

## Database

`DATABASE_URL` selects the database; Alembic owns the schema. The first migration creates
`users`, `projects`, `uploaded_images`, `generated_images` with UUID keys, cascading foreign
keys and indexes on the list queries. `category` and `status` are strings with CHECK
constraints, which are easier to extend than PostgreSQL enum types.

## Decisions

| Decision | Why | Revisit when |
| --- | --- | --- |
| Synchronous SQLAlchemy + psycopg 3 | Simpler; FastAPI runs sync routes in a thread pool | Database concurrency becomes a bottleneck |
| Access token in `localStorage` | Simple for a POC | Before public launch: move to an httpOnly cookie, add refresh and revocation |
| In-memory rate limiting by client IP | No extra service | More than one process, or behind a proxy (set trusted forwarded headers, use Redis) |
| Vite proxy in development | Same-origin calls; CORS only matters in deployment | Deployment (Phase 6) |

## For later phases

- Phase 2: `storage_url` holds a storage key behind a storage adapter (local disk first,
  S3-compatible later). Images are served through authorised endpoints or signed URLs.
- Phase 2: deleting a project must also delete its stored files; database cascades do not.
- Phase 3: generation runs in the background and the client polls its status. Each provider
  adapter declares what it supports (reference images, masks, output count).
