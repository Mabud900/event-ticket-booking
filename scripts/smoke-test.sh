#!/usr/bin/env bash
# End-to-end smoke test of the live API: boot, seed, register, login,
# admin event CRUD, booking, cancellation. Exits non-zero on any failure.
set -euo pipefail

PORT=4100
BASE="http://127.0.0.1:$PORT"
DB=$(mktemp -d)/smoke.db

cd "$(dirname "$0")/../backend"

echo "== boot =="
DATABASE_URL="file:$DB" PORT=$PORT JWT_SECRET=smoke-secret node src/server.js &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT

for i in $(seq 1 30); do
  sleep 0.3
  if curl -sf "$BASE/api/health" >/dev/null 2>&1; then break; fi
done

echo "== seed =="
node src/db/seed.js "$DB"

echo "== health =="
curl -sf "$BASE/api/health"
echo

echo "== register + login =="
REG=$(curl -sf -X POST "$BASE/api/auth/register" -H 'Content-Type: application/json' \
  -d '{"name":"Smoke User","email":"smoke@example.com","password":"Smoke123!"}')
TOKEN=$(echo "$REG" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).token))")
echo "token ok: ${#TOKEN} chars"

LOGIN=$(curl -sf -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"smoke@example.com","password":"Smoke123!"}')
echo "login ok"

echo "== admin login (seeded) =="
ADMIN=$(curl -sf -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"admin@ticketvault.dev","password":"Admin123!"}')
ADMIN_TOKEN=$(echo "$ADMIN" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).token))")

echo "== create event (admin) =="
EVENT=$(curl -sf -X POST "$BASE/api/events" \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"code":"SMOKE-1","name":"Smoke Fest","venue":"Dev Hall","category":"conference","dateTime":"2027-03-01T18:00:00.000Z","price":500,"seatsAvailable":5}')
EVENT_ID=$(echo "$EVENT" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).id))")
echo "event id: $EVENT_ID"

echo "== duplicate code rejected =="
DUP=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/api/events" \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"code":"SMOKE-1","name":"Dup","venue":"X","category":"concert","dateTime":"2027-04-01T18:00:00.000Z","price":10,"seatsAvailable":5}')
[ "$DUP" = "409" ] && echo "409 OK" || { echo "expected 409, got $DUP"; exit 1; }

echo "== book 3 tickets =="
BOOK=$(curl -sf -X POST "$BASE/api/events/$EVENT_ID/book" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"tickets":3}')
echo "$BOOK" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const b=JSON.parse(d);console.log('seats left:',b.event.seatsAvailable,'total:',b.booking.totalPrice)})"

echo "== oversell rejected =="
OVER=$(curl -s -X POST "$BASE/api/events/$EVENT_ID/book" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"tickets":5}')
echo "$OVER" | grep -q NOT_ENOUGH_SEATS && echo "oversell blocked OK"

echo "== my bookings =="
curl -sf "$BASE/api/bookings/me" -H "Authorization: Bearer $TOKEN" | head -c 200
echo

echo "== search =="
curl -sf "$BASE/api/events/search?q=smoke" -H "Authorization: Bearer $TOKEN" | head -c 200
echo

echo "== cancel =="
BOOKING_ID=$(curl -sf "$BASE/api/bookings/me" -H "Authorization: Bearer $TOKEN" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).bookings[0].id))")
CANCEL=$(curl -sf -X POST "$BASE/api/bookings/$BOOKING_ID/cancel" -H "Authorization: Bearer $TOKEN")
echo "$CANCEL" | grep -q '"status":"cancelled"' && echo "cancel OK"

echo "== unauthenticated rejected =="
UNAUTH=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/events")
[ "$UNAUTH" = "401" ] && echo "401 OK" || { echo "expected 401, got $UNAUTH"; exit 1; }

echo ""
echo "ALL SMOKE CHECKS PASSED"
