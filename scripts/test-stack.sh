#!/usr/bin/env bash
# Integration test for the running stack (docker compose up -d). Usage: bash scripts/test-stack.sh
# Requires: curl, python3. Creates two throw-away users (one USER, one ADMIN) and one test series.
set -u
AUTH=${AUTH_URL:-http://localhost:8080/auth}
MOVIE=${MOVIE_URL:-http://localhost:3000/movies}
SOAP=${SOAP_URL:-http://localhost:6002/movieExtra}
BILLING=${BILLING_URL:-http://localhost:9090/api/paypal}
NS="http://course.university.com/"
RUN=$(date +%s)
PASS=0; FAIL=0

ok()   { echo "  PASS  $1"; PASS=$((PASS+1)); }
bad()  { echo "  FAIL  $1"; FAIL=$((FAIL+1)); }
check(){ if [ "$2" = "0" ]; then ok "$1"; else bad "$1"; fi; }

soap() { # soap <operation> <inner xml>
  curl -s -m 15 -X POST "$SOAP" -H 'Content-Type: text/xml; charset=utf-8' -H 'SOAPAction: ""' \
    -d "<?xml version=\"1.0\"?><soap:Envelope xmlns:soap=\"http://schemas.xmlsoap.org/soap/envelope/\" xmlns:mov=\"$NS\"><soap:Body><mov:$1>$2</mov:$1></soap:Body></soap:Envelope>"
}
tag() { python3 -c "import re,sys; m=re.search(r'<(?:\w+:)?$1>([^<]*)<', sys.stdin.read()); print(m.group(1) if m else '')"; }
register_login() { # register_login <email> <role-or-empty> -> prints token
  local extra=""; [ -n "$2" ] && extra=",\"role\":\"$2\""
  curl -s -m 15 -X POST "$AUTH/register" -H 'Content-Type: application/json' \
    -d "{\"username\":\"t$RUN\",\"email\":\"$1\",\"password\":\"Passw0rd!$RUN\"$extra}" >/dev/null
  curl -s -m 15 -X POST "$AUTH/login" -H 'Content-Type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"Passw0rd!$RUN\"}" | python3 -c "import json,sys; print(json.load(sys.stdin).get('token',''))"
}
role_of() { python3 - "$1" <<'PY'
import base64,json,sys
p=sys.argv[1].split('.')[1]; p+='='*(-len(p)%4)
print(json.loads(base64.urlsafe_b64decode(p)).get('role',''))
PY
}

echo "== SOAP WSDL"
WSDL=$(curl -s -m 15 "$SOAP?wsdl")
for op in addSeries addSeason addEpisode getSeriesByTitle getSeasonsBySeries getEpisodesBySeason; do
  echo "$WSDL" | grep -q "name=\"$op\""; check "WSDL has $op" $?
done

echo "== Auth (REST)"
USER_TOKEN=$(register_login "user$RUN@test.tn" "")
[ -n "$USER_TOKEN" ]; check "USER login returns a JWT" $?
[ "$(role_of "$USER_TOKEN")" = "USER" ]; check "USER token has role USER" $?
# NOTE: this relies on /auth/register accepting a "role" field (see README, "Known security issue").
ADMIN_TOKEN=$(register_login "admin$RUN@test.tn" "ADMIN")
[ "$(role_of "$ADMIN_TOKEN")" = "ADMIN" ]; check "ADMIN token has role ADMIN" $?

echo "== SOAP authorization"
R=$(soap getSeriesByTitle "<title>x</title><token>$USER_TOKEN</token>")
echo "$R" | grep -q "getSeriesByTitleResponse"; check "USER can read (getSeriesByTitle)" $?
R=$(soap addSeries "<title>Denied$RUN</title><description>d</description><genre>g</genre><releaseYear>2020</releaseYear><token>$USER_TOKEN</token>")
echo "$R" | grep -qi "Fault"; check "USER cannot addSeries" $?
R=$(soap getSeriesByTitle "<title>x</title><token>not.a.jwt</token>")
echo "$R" | grep -qi "Fault"; check "invalid JWT rejected" $?
R=$(soap getSeriesByTitle "<title>x</title><token></token>")
echo "$R" | grep -qi "Fault"; check "missing JWT rejected" $?

echo "== SOAP admin flow (series -> season -> episode)"
T="Test Series $RUN"
R=$(soap addSeries "<title>$T</title><description>demo</description><genre>Drama</genre><releaseYear>2024</releaseYear><token>$ADMIN_TOKEN</token>")
echo "$R" | grep -q "Series added"; check "ADMIN addSeries" $?
SID=$(soap getSeriesByTitle "<title>$T</title><token>$USER_TOKEN</token>" | tag seriesId)
[ -n "$SID" ]; check "getSeriesByTitle returns seriesId ($SID)" $?
R=$(soap addSeason "<seriesId>${SID:-0}</seriesId><seasonNumber>1</seasonNumber><releaseYear>2024</releaseYear><token>$ADMIN_TOKEN</token>")
echo "$R" | grep -q "Season 1 added"; check "ADMIN addSeason" $?
SEID=$(soap getSeasonsBySeries "<seriesId>${SID:-0}</seriesId><token>$USER_TOKEN</token>" | tag seasonId)
[ -n "$SEID" ]; check "getSeasonsBySeries returns seasonId ($SEID)" $?
R=$(soap addEpisode "<seasonId>${SEID:-0}</seasonId><episodeNumber>1</episodeNumber><title>Pilot</title><durationMinutes>45</durationMinutes><videoUrl>https://example.com/v.mp4</videoUrl><token>$ADMIN_TOKEN</token>")
echo "$R" | grep -q "Episode 1 added"; check "ADMIN addEpisode" $?
soap getEpisodesBySeason "<seasonId>${SEID:-0}</seasonId><token>$USER_TOKEN</token>" | grep -q "Pilot"; check "getEpisodesBySeason returns the episode" $?

echo "== REST movies + gRPC watch (via Movie-Service gateway)"
CODE=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $USER_TOKEN" "$MOVIE")
[ "$CODE" = "200" ]; check "GET /movies -> 200 (got $CODE)" $?
CODE=$(curl -s -o /dev/null -w '%{http_code}' -X PUT -H "Authorization: Bearer $USER_TOKEN" -H 'Content-Type: application/json' \
  -d '{"positionSeconds":120,"durationSeconds":7200}' "$MOVIE/test-$RUN/progress")
[ "$CODE" = "200" ]; check "PUT /movies/:id/progress (REST->gRPC) -> 200 (got $CODE)" $?
curl -s -H "Authorization: Bearer $USER_TOKEN" "$MOVIE/me/history" | grep -q "test-$RUN"; check "GET /movies/me/history lists it" $?
CODE=$(curl -s -o /dev/null -w '%{http_code}' "$MOVIE/me/history")
[ "$CODE" = "401" ]; check "history without token -> 401 (got $CODE)" $?

echo "== Billing"
CODE=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $USER_TOKEN" -H "X-Partner-Email: user$RUN@test.tn" "$BILLING/check-subscription")
[ "$CODE" = "200" ]; check "GET /api/paypal/check-subscription -> 200 (got $CODE)" $?
CODE=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:9090/BillingService.svc?wsdl")
[ "$CODE" = "200" ]; check "Billing SOAP WSDL reachable (got $CODE)" $?

echo; echo "Result: $PASS passed, $FAIL failed"
[ "$FAIL" = "0" ]
