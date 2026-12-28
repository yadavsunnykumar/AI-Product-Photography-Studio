# Architecture

    React SPA ──/api/v1──▶ FastAPI
                             api          HTTP, validation, auth
                             services     business rules, transactions
                             repositories queries, always scoped to the owner
                             models       SQLAlchemy ──▶ PostgreSQL
                             storage      adapter ──▶ local disk (S3-compatible later)
                             ai/          prompts, image prep, providers ──▶ OpenAI

## Folders

    backend/app/{api,services,repositories,models,schemas,core,storage,ai}
    backend/alembic/     migrations
    backend/tests/
    frontend/src/app/            router, layout, query client
    frontend/src/features/       auth, dashboard, projects, uploads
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

## Uploads

`uploaded_images.storage_url` holds a storage key, not a public URL. Files are served only
through the authorised content endpoint. Images are validated by decoding them; the original
bytes are stored unchanged. Request bodies are size-limited before multipart parsing.

## Generation

1. `POST /generation` builds the prompt, saves `pending` rows and returns at once.
2. A FastAPI background task marks them `processing`, prepares an upright sRGB copy of the photo
   without EXIF or GPS data, and calls the provider. No database session is held during the call.
3. Output is decoded to check it, stored, and the row becomes `completed` or `failed`.

Providers implement `ImageProvider` (`app/ai/providers/base.py`) and declare their capabilities.
The OpenAI adapter does not retry automatically, to avoid billing twice.

Background tasks live in the API process: a restart loses running jobs (they are marked failed
after the timeout). Move to a task queue before scaling out.

`generated_images` adds `model`, `settings`, `image_width`, `image_height`, `file_type` and
`file_size` to the original design (migration `0002`).

## For later phases

- Phase 4: before/after comparison, approval before download, full studio settings.
- Not built yet: product segmentation, similarity checks, automatic category detection.
- Phase 5: deleting a project must also delete its stored files; database cascades do not.

### Scenes
Every style except white background has a pool of set ideas in `app/ai/prompts.py`. Each variation gets a different one, so it has its own prompt and its own provider call. Retry reuses the stored prompt. An explicit `background` setting replaces the scene.
