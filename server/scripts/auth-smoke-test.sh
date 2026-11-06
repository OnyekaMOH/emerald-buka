#!/usr/bin/env bash
# Smoke test for B2 (accounts). Run it while the server is running:
#   bash server/scripts/auth-smoke-test.sh
# It creates one throwaway customer (smoke...@example.com). A cleanup SQL is in the guide.
# It takes about 25 seconds because one step waits for the refresh-token grace window to pass.

BASE="${BASE:-http://localhost:4000/api/v1}"
TMP="$(mktemp -d)"
JAR="$TMP/jar.txt"
OLD_JAR="$TMP/old-jar.txt"
EMAIL="smoke${RANDOM}${RANDOM}@example.com"
PASSWORD='Smoke-Test-Pass-123'
JSON='Content-Type: application/json'
CSRF='X-Requested-With: XMLHttpRequest'
PASS=0
FAIL=0

check() { # check "what we test" expected actual
  if [ "$2" = "$3" ]; then
    echo "PASS  $1"
    PASS=$((PASS + 1))
  else
    echo "FAIL  $1   (expected $2, got $3)"
    FAIL=$((FAIL + 1))
  fi
}

contains() { # contains "what we test" file text
  if grep -qi -- "$3" "$2"; then
    echo "PASS  $1"
    PASS=$((PASS + 1))
  else
    echo "FAIL  $1   (did not find: $3)"
    FAIL=$((FAIL + 1))
  fi
}

# post PATH BODY [extra curl args...]  -> prints the HTTP status; body in $TMP/body, headers in $TMP/headers
post() {
  local path="$1" body="$2"
  shift 2
  curl -s -o "$TMP/body" -D "$TMP/headers" -w '%{http_code}' -X POST "$BASE$path" \
    -H "$JSON" -H "$CSRF" -d "$body" "$@"
}

echo "Testing $BASE with a new customer $EMAIL"
echo

REGISTER_BODY="{\"name\":\"Smoke Test\",\"email\":\"$EMAIL\",\"phone\":\"08012345678\",\"password\":\"$PASSWORD\"}"

# --- Register ---
code=$(post /auth/register "$REGISTER_BODY" -c "$JAR")
check "register returns 201" 201 "$code"
contains "register: access cookie is HttpOnly" "$TMP/headers" 'set-cookie: access_token=[^;]*;.*HttpOnly'
contains "register: access cookie is SameSite=Lax" "$TMP/headers" 'set-cookie: access_token=.*SameSite=Lax'
contains "register: refresh cookie is limited to /api/v1/auth" "$TMP/headers" 'set-cookie: refresh_token=.*Path=/api/v1/auth'
contains "register: the new account is a CUSTOMER" "$TMP/body" '"role":"CUSTOMER"'
if grep -qi 'passwordHash\|argon2' "$TMP/body"; then check "register: no password hash in the answer" none leaked; else check "register: no password hash in the answer" none none; fi

code=$(post /auth/register "$REGISTER_BODY")
check "registering the same email again returns 409" 409 "$code"

code=$(post /auth/register "{\"name\":\"Evil Admin\",\"email\":\"evil${RANDOM}@example.com\",\"phone\":\"08012345678\",\"password\":\"$PASSWORD\",\"role\":\"ADMIN\"}")
check "registering with a role field is rejected (400)" 400 "$code"

code=$(post /auth/register '{"name":"A","email":"not-an-email","phone":"1","password":"short"}')
check "invalid registration input returns 400" 400 "$code"

# --- Who am I ---
code=$(curl -s -o "$TMP/body" -w '%{http_code}' -b "$JAR" "$BASE/auth/me")
check "me with the cookie returns 200" 200 "$code"
contains "me returns the right email" "$TMP/body" "$EMAIL"

code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/auth/me")
check "me without a cookie returns 401" 401 "$code"

code=$(curl -s -o /dev/null -w '%{http_code}' -b "access_token=not.a.real.token" "$BASE/auth/me")
check "me with a forged cookie returns 401" 401 "$code"

# --- Login: both failures must look identical ---
code=$(post /auth/login "{\"email\":\"$EMAIL\",\"password\":\"wrong-password-123\"}")
check "login with a wrong password returns 401" 401 "$code"
cp "$TMP/body" "$TMP/wrong-password.json"

code=$(post /auth/login "{\"email\":\"nobody${RANDOM}@example.com\",\"password\":\"wrong-password-123\"}")
check "login with an unknown email returns 401" 401 "$code"
if [ "$(cat "$TMP/body")" = "$(cat "$TMP/wrong-password.json")" ]; then
  check "both failures give the SAME answer (no hint which part was wrong)" same same
else
  check "both failures give the SAME answer (no hint which part was wrong)" same different
fi

code=$(post /auth/login "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"role\":\"ADMIN\"}")
check "login with an extra field is rejected (400)" 400 "$code"

code=$(post /auth/login "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" -c "$JAR")
check "login with the right password returns 200" 200 "$code"

# --- Refresh: rotation and theft detection ---
cp "$JAR" "$OLD_JAR" # keep the cookies from BEFORE the refresh
code=$(post /auth/refresh '{}' -b "$JAR" -c "$JAR")
check "refresh returns 200" 200 "$code"
contains "refresh gives a new refresh cookie" "$TMP/headers" 'set-cookie: refresh_token='

echo "      (waiting 11 seconds so the old token is clearly 'old', not a race between two tabs...)"
sleep 11

code=$(post /auth/refresh '{}' -b "$OLD_JAR")
check "re-using the OLD refresh token returns 401" 401 "$code"

code=$(post /auth/refresh '{}' -b "$JAR")
check "...and that ended the NEWER session too (theft protection)" 401 "$code"

# --- Logout ---
code=$(post /auth/login "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" -c "$JAR")
check "login again returns 200" 200 "$code"
cp "$JAR" "$OLD_JAR"
code=$(post /auth/logout '{}' -b "$JAR" -c "$JAR")
check "logout returns 204" 204 "$code"
code=$(post /auth/refresh '{}' -b "$OLD_JAR")
check "the refresh token no longer works after logout (401)" 401 "$code"

# --- CSRF guard ---
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/auth/logout")
check "a changing request WITHOUT the CSRF header returns 403" 403 "$code"

# --- Admin (optional) ---
echo
read -r -p "Admin email from your server/.env (press Enter to skip the admin check): " ADMIN_EMAIL
if [ -n "$ADMIN_EMAIL" ]; then
  read -r -s -p "Admin password (typing is hidden): " ADMIN_PASSWORD
  echo
  ADMIN_BODY="{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}"
  code=$(post /auth/login "$ADMIN_BODY" -c "$TMP/admin-jar.txt")
  check "admin login returns 200" 200 "$code"
  code=$(curl -s -o "$TMP/body" -w '%{http_code}' -b "$TMP/admin-jar.txt" "$BASE/auth/me")
  check "admin me returns 200" 200 "$code"
  contains "the admin's role is ADMIN" "$TMP/body" '"role":"ADMIN"'
  ADMIN_PASSWORD=''
fi

rm -rf "$TMP"
echo
echo "Result: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
