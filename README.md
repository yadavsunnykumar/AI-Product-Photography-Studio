# AI Product Photography Studio

Turns mobile product photos into catalogue images. **Current state: Phase 3 (AI integration).**
Full studio settings, comparison and downloads are Phase 4.

## Requirements

- Python 3.12+
- Node.js 22.12+
- PostgreSQL 16 (Docker, or a local install)

## Run it

### 1. Database

    docker compose up -d db

If port 5432 is already taken, change the port in `docker-compose.yml` and in both database URLs
in `backend/.env`.

Without Docker (macOS, Homebrew):

    brew install postgresql@16 && brew services start postgresql@16
    export PATH="$(brew --prefix postgresql@16)/bin:$PATH"
    psql postgres -c "CREATE ROLE studio LOGIN PASSWORD 'studio'"
    createdb -O studio studio && createdb -O studio studio_test

### 2. Backend (terminal 1)

    cd backend
    python3 -m venv .venv && source .venv/bin/activate
    python -m pip install -r requirements-dev.txt
    cp .env.example .env
    python3 -c "import secrets; print(secrets.token_urlsafe(48))"   # paste into JWT_SECRET in .env
    python -m alembic upgrade head
    python -m uvicorn app.main:app --reload --port 8000

`python -m` makes sure the tools come from the active virtual environment.
Uploaded originals are stored in `backend/storage/` (`STORAGE_DIR`, `MAX_UPLOAD_MB` in `.env`).

API docs: http://localhost:8000/docs

### 3. Frontend (terminal 2)

    cd frontend
    npm ci
    npm run dev

Open http://localhost:5173 and create an account.

To try the camera from a phone on the same trusted Wi-Fi, run `npm run dev -- --host` and open
the "Network" address it prints.

## AI generation

Set `OPENAI_API_KEY` in `backend/.env` and restart the backend. Calls are billed to that key.
OpenAI may require organisation verification before GPT Image models can be used.

| Variable | Default | Notes |
| --- | --- | --- |
| `OPENAI_IMAGE_MODEL` | `gpt-image-2.6-sunburst` | `gpt-image-2.6-flare` is the faster option |
| `OPENAI_IMAGE_QUALITY` | `high` | `low` or `medium` for cheaper drafts |
| `OPENAI_TIMEOUT_SECONDS` | `300` | |

Generated images are not guaranteed to match the product. Compare each with the original.

## Test

    cd backend && source .venv/bin/activate && pytest     # needs the studio_test database
    cd frontend && npm test && npm run build

The backend tests drop and recreate tables in `TEST_DATABASE_URL`; its name must end in `_test`.

## Phases

- [x] 1. Foundation (plus authentication and project creation)
- [x] 2. Upload management
- [x] 3. AI integration
- [ ] 4. Photography studio
- [ ] 5. Project management
- [ ] 6. Testing and deployment

## More

- [Architecture](docs/ARCHITECTURE.md)
- [API contract](docs/API.md)

## Photography studio (Phase 4)
Pick a style, then adjust background, lighting, model and aspect ratio. Click a result to compare it with the original, zoom in, and approve it. PNG and JPG downloads are available only after approval. Approval records your own check; the app does not verify product accuracy automatically. Run `python -m alembic upgrade head` after updating.

## Projects and gallery (Phase 5)
The Projects page searches, edits and deletes projects. The Gallery shows generation history across projects with compare, approve, download, retry and delete. No new migration.

## Deployment (Phase 6)
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Run all tests with `pytest` in `backend/` and `npm test && npm run build` in `frontend/`.
