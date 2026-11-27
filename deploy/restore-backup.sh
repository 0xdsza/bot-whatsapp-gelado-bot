#!/bin/sh
set -eu
case "${1:-}" in backup-*.json.gz) ;; *) echo 'Uso: restore-backup.sh backup-AAAA-MM-DD....json.gz'; exit 1;; esac
cd /opt/bot-whatsapp-gelado
image=$(docker inspect --format '{{.Config.Image}}' bot-whatsapp-gelado)
docker stop --timeout 30 bot-whatsapp-gelado
trap 'docker start bot-whatsapp-gelado >/dev/null' EXIT
docker run --rm -e BOT_MAINTENANCE_MODE=true -v /opt/bot-whatsapp-gelado/src/data:/app/src/data "$image" node scripts/restore-backup.js "$1"
