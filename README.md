# AI Product Photography Studio

Turns mobile product photos into catalogue images. **Current state: Phase 1 (foundation).**
No image upload or AI generation yet.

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
    pip install -r requirements-dev.txt
    cp .env.example .env
    python3 -c "import secrets; print(secrets.token_urlsafe(48))"   # paste into JWT_SECRET in .env
    alembic upgrade head
    uvicorn app.main:app --reload --port 8000

API docs: http://localhost:8000/docs

### 3. Frontend (terminal 2)

    cd frontend
    npm ci
    npm run dev

Open http://localhost:5173 and create an account.

## Test

    cd backend && source .venv/bin/activate && pytest     # needs the studio_test database
    cd frontend && npm test && npm run build

The backend tests drop and recreate tables in `TEST_DATABASE_URL`; its name must end in `_test`.

## Phases

- [x] 1. Foundation (plus authentication and project creation)
- [ ] 2. Upload management
- [ ] 3. AI integration
- [ ] 4. Photography studio
- [ ] 5. Project management
- [ ] 6. Testing and deployment

## More

- [Architecture](docs/ARCHITECTURE.md)
- [API contract](docs/API.md)
