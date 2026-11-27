#!/bin/sh
set -eu
exec 9>/run/lock/whatsapp-bot-ip-cert.lock
flock -n 9 || exit 0
docker run --rm \
  -v /opt/bot-whatsapp-gelado/acme/etc:/etc/letsencrypt \
  -v /opt/bot-whatsapp-gelado/acme/lib:/var/lib/letsencrypt \
  -v /opt/bot-whatsapp-gelado/acme/www:/var/www/acme \
  certbot/certbot:v5.4.0 renew --quiet
nginx -t && systemctl reload nginx
