#!/bin/sh
set -e

DOMAIN="${DOMAIN:-ruchiesmantra.com}"
export DOMAIN

mkdir -p /etc/nginx/templates /var/www/certbot

if [ -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ]; then
  cp /etc/nginx/origin-templates/https.conf.template /etc/nginx/templates/default.conf.template
else
  cp /etc/nginx/origin-templates/http.conf.template /etc/nginx/templates/default.conf.template
fi

# Pick up renewed Let's Encrypt certs without a full container recreate.
( while :; do sleep 21600; nginx -s reload 2>/dev/null || true; done ) &

exec /docker-entrypoint.sh nginx -g "daemon off;"
