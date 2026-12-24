#!/usr/bin/env bash
# Runs the Playwright tests against throwaway Postgres + PostgREST and a fake auth server.
# Never touches the live project: every URL and key below is local and test-only.
set -euo pipefail
cd "$(dirname "$0")/.."

export JWT_SECRET="e2e-only-secret-not-used-anywhere-else-000000"
sign() {
  node -e 'const c=require("crypto"),b=o=>Buffer.from(JSON.stringify(o)).toString("base64url");const d=b({alg:"HS256",typ:"JWT"})+"."+b({role:process.argv[1],exp:2000000000});console.log(d+"."+c.createHmac("sha256",process.env.JWT_SECRET).update(d).digest("base64url"))' "$1"
}
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
export NEXT_PUBLIC_SUPABASE_ANON_KEY="$(sign anon)"
export SUPABASE_SERVICE_ROLE_KEY="$(sign service_role)"

sql=../supabase
gateway=""
cleanup() {
  [ -n "$gateway" ] && kill "$gateway" 2>/dev/null || true
  docker stop vu-e2e-rest vu-e2e-db >/dev/null 2>&1 || true
  docker network rm vu-e2e >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker network create vu-e2e >/dev/null
docker run -d --rm --name vu-e2e-db --network vu-e2e -e POSTGRES_PASSWORD=test postgres:17-alpine >/dev/null
until docker exec vu-e2e-db pg_isready -q -h 127.0.0.1 -U postgres; do sleep 1; done
run() { docker exec -i vu-e2e-db psql -q -U postgres -v ON_ERROR_STOP=1 >/dev/null 2>&1; }
run <"$sql/test/stubs.sql"
for m in schema phase1-listing-mode phase2-property-details phase3-5 phase4-land-commercial phase5-search \
  phase6-trust phase6-whatsapp phase-location-hierarchy phase-rented-autohide phase-rented-visibility \
  saved-listings phase7-security; do
  sed '/create extension if not exists pg_cron/d' "$sql/$m.sql" | run
done
run <<'SQL'
create role authenticator login password 'test' noinherit;
grant anon, authenticated, service_role to authenticator;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000aa'), ('00000000-0000-0000-0000-0000000000bb');
SQL
docker run -d --rm --name vu-e2e-rest --network vu-e2e -p 127.0.0.1:54322:3000 \
  -e PGRST_DB_URI=postgres://authenticator:test@vu-e2e-db:5432/postgres -e PGRST_DB_SCHEMAS=public \
  -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$JWT_SECRET" postgrest/postgrest:v12.2.8 >/dev/null

node e2e/gateway.mjs &
gateway=$!
until curl -sf http://127.0.0.1:54321/rest/v1/ >/dev/null; do sleep 1; done

npx playwright test "$@"
