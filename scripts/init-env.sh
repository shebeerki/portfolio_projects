#!/bin/sh
# Writes .env with random secrets. Never replaces an existing file.
set -eu
cd "${1:-$(dirname "$0")/..}"
if [ -e .env ]; then
  echo ".env already exists; leaving it as it is." >&2
  exit 1
fi
secret() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }
admin=$(secret 10)
umask 077
cat > .env <<EOF
POSTGRES_PASSWORD=$(secret 16)
ADMIN_PASSWORD=$admin
SESSION_SECRET=$(secret 32)
SITE_URL=http://localhost:8080
PORT=8080
DB_PORT=5434
TRUSTED_PROXIES=
EOF
echo "Wrote .env. Your editor password is: $admin"
