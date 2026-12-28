# Deployment (single server)

Needs a Linux server with Docker and the Compose plugin, ports 80 and 443 open, and a domain whose DNS A record points at the server.

## First run
1. Copy the project to the server, without `.env` files, `.venv`, `node_modules` or `backend/storage`.
2. `cp deploy/.env.example deploy/.env && chmod 600 deploy/.env`, then fill it in.
3. Set `ALLOW_REGISTRATION=true`.
4. `docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build`
5. Open `https://your-domain` and create your account.
6. Set `ALLOW_REGISTRATION=false` and run the command from step 4 again.

Migrations run automatically when the backend starts.

## Update
Back up, copy the new code, then run the step 4 command.

## Logs
`docker compose -f deploy/docker-compose.yml --env-file deploy/.env logs -f backend`

## Backup and restore
Run `sh deploy/backup.sh` (for example daily from cron) and copy `backups/` off the server.

Restore into a running stack, replacing the current data (`C="docker compose -f deploy/docker-compose.yml --env-file deploy/.env"`):

    $C exec -T db pg_restore -U studio -d studio --clean --if-exists < backups/db-STAMP.dump
    $C exec -T backend tar -C /data -xzf - < backups/images-STAMP.tar.gz

## Limits of this setup
- One server and one backend process. A restart interrupts images being generated; they show as failed and can be retried.
- Rate limits are per process and in memory.
- Images are on a local volume. Moving to S3 needs a new storage adapter.
- Login tokens are kept in browser localStorage, and there is no password reset or email verification.
- Set a monthly spend limit in the OpenAI dashboard.
