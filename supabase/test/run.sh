#!/usr/bin/env bash
# Applies every migration to a throwaway Postgres, then checks permissions. Needs Docker.
set -euo pipefail
cd "$(dirname "$0")/.."

container="veedundo-sqltest-$$"
docker run -d --rm --name "$container" -e POSTGRES_PASSWORD=test postgres:17-alpine >/dev/null
trap 'docker stop "$container" >/dev/null' EXIT
# TCP check: the init-time server listens on the socket only
until docker exec "$container" pg_isready -q -h 127.0.0.1 -U postgres; do sleep 1; done

run() { docker exec -i "$container" psql -q -U postgres -v ON_ERROR_STOP=1 >/dev/null; }

# Same order as the README
migrations=(schema phase1-listing-mode phase2-property-details phase3-5 phase4-land-commercial phase5-search
  phase6-trust phase6-whatsapp phase-location-hierarchy phase-rented-autohide phase-rented-visibility
  saved-listings phase7-security)

run < test/stubs.sql
for m in "${migrations[@]}"; do
  echo "apply $m"
  sed '/create extension if not exists pg_cron/d' "$m.sql" | run # pg_cron is stubbed
done
echo "re-apply phase7-security (must be idempotent)"
run < phase7-security.sql
run < test/permissions.sql
echo "OK: all permission checks passed"
