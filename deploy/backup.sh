#!/bin/sh
# Saves the database and the stored images to ./backups. Run from the project root.
set -eu
umask 077
compose="docker compose -f deploy/docker-compose.yml --env-file deploy/.env"
stamp=$(date +%Y%m%d-%H%M%S)
mkdir -p backups
$compose exec -T db pg_dump -U studio -Fc studio > "backups/db-$stamp.dump"
$compose exec -T backend tar -C /data -czf - storage > "backups/images-$stamp.tar.gz"
echo "Saved backups/db-$stamp.dump and backups/images-$stamp.tar.gz"
