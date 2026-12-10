#!/usr/bin/env bash
# Makes one full copy of the app's data through the app's own backup endpoint
# and writes it to the file given as $1. Needs SCOUT_BASE_URL, SCOUT_BACKUP_USER,
# SCOUT_BACKUP_PASS in the environment. Never prints the password.
set -euo pipefail

BASE="${SCOUT_BASE_URL:?SCOUT_BASE_URL missing}"
USER_="${SCOUT_BACKUP_USER:?SCOUT_BACKUP_USER missing}"
PASS_="${SCOUT_BACKUP_PASS:?SCOUT_BACKUP_PASS missing}"
OUT="${1:-backup-$(date -u +%F).json}"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

say() { printf '%s\n' "$*"; }

# 1) log in
body="$(jq -n --arg u "$USER_" --arg p "$PASS_" '{user:$u,pass:$p}')"
code=000
for i in 1 2 3 4 5 6; do
  code="$(curl -sS --max-time 180 -D "$tmp/h" -o "$tmp/b" -w '%{http_code}' \
    -X POST "$BASE/api/login" -H 'content-type: application/json' --data "$body" || echo 000)"
  say "login attempt $i -> $code"
  [ "$code" = "200" ] && break
  # Render's free tier sleeps when idle; the first call can take a minute
  sleep 20
done
if [ "$code" != "200" ]; then
  say "login failed with $code: $(head -c 200 "$tmp/b")"
  exit 1
fi

# the app answers with its session cookie; keep its name and value together
sess="$(sed -nE 's/^[Ss]et-[Cc]ookie: *((scout_sid|scout_auth)=[^;]+).*/\1/p' "$tmp/h" | tail -1)"
tok="${sess#*=}"
if [ -z "$tok" ] || [ -z "$sess" ]; then
  say "login answered 200 but no session cookie came back"
  exit 1
fi

# 2) ask the app to take the copy
code="$(curl -sS --max-time 180 -o "$tmp/b" -w '%{http_code}' \
  -X POST "$BASE/api/backup" -H "Cookie: $sess" -H 'content-type: application/json' --data '{}' || echo 000)"
say "create copy -> $code"
if [ "$code" != "200" ]; then
  say "creating the copy failed: $(head -c 200 "$tmp/b")"
  exit 1
fi
id="$(jq -r '.backups[-1].id' "$tmp/b")"
if [ -z "$id" ] || [ "$id" = "null" ]; then
  say "no copy id in the answer: $(head -c 200 "$tmp/b")"
  exit 1
fi

# 3) download that copy
code="$(curl -sS --max-time 180 -o "$OUT" -w '%{http_code}' \
  "$BASE/api/backup?id=$id" -H "Cookie: $sess" || echo 000)"
say "download copy $id -> $code"
if [ "$code" != "200" ]; then
  say "download failed: $(head -c 200 "$OUT")"
  exit 1
fi

jq -e . "$OUT" > /dev/null || { say "the downloaded file is not valid JSON"; exit 1; }
size="$(wc -c < "$OUT" | tr -d ' ')"
keys="$(jq 'keys | length' "$OUT")"
say "snapshot id=$id bytes=$size keys=$keys file=$OUT"
if [ "$size" -lt 1000 ]; then
  say "the copy looks too small to be a real one"
  exit 1
fi
say "OK"
