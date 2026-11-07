#!/usr/bin/env bash
# Smoke test for B4 (admin menu, write). Run it while the server is running, from the project root:
#   bash server/scripts/admin-menu-smoke-test.sh
#
# It signs in as your seeded ADMIN, tries every admin endpoint, and also tries the things that must
# FAIL: a visitor (401), a customer (403), bad data (400), missing meals (404), duplicates (409).
# It creates one throwaway customer (smoke...@example.com) and one throwaway meal ("Smoke Meal ...").
# The meal is hidden at the end so customers never see it. A cleanup SQL is in the guide.
#
# The admin email and password are read from server/.env (ADMIN_SEED_EMAIL, ADMIN_SEED_PASSWORD).
# If they are not there, you are asked to type them (the password is not shown on screen).
# You can also set ADMIN_EMAIL and ADMIN_PASSWORD yourself. The password is never printed:
# the script only says how many characters it has.

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BASE="${BASE:-http://localhost:4000/api/v1}"
TMP="$(mktemp -d)"
ADMIN_JAR="$TMP/admin.txt"
CUSTOMER_JAR="$TMP/customer.txt"
VISITOR_JAR="$TMP/visitor.txt"
: > "$VISITOR_JAR"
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

contains() { # contains "what we test" text   (looks inside the last answer)
  if grep -qi -- "$2" "$TMP/body"; then
    echo "PASS  $1"
    PASS=$((PASS + 1))
  else
    echo "FAIL  $1   (did not find: $2)"
    FAIL=$((FAIL + 1))
  fi
}

lacks() { # lacks "what we test" text   (the text must NOT be in the last answer)
  if grep -qi -- "$2" "$TMP/body"; then
    echo "FAIL  $1   (found: $2)"
    FAIL=$((FAIL + 1))
  else
    echo "PASS  $1"
    PASS=$((PASS + 1))
  fi
}

# api JAR METHOD PATH [BODY]  -> prints the HTTP status; the answer is saved in $TMP/body
api() {
  local jar="$1" method="$2" path="$3" body="${4:-}"
  if [ -n "$body" ]; then
    curl -s -o "$TMP/body" -w '%{http_code}' -X "$method" "$BASE$path" \
      -H "$JSON" -H "$CSRF" -b "$jar" -c "$jar" -d "$body"
  else
    curl -s -o "$TMP/body" -w '%{http_code}' -X "$method" "$BASE$path" \
      -H "$CSRF" -b "$jar" -c "$jar"
  fi
}

# pub PATH  -> a plain public GET with no cookies
pub() {
  curl -s -o "$TMP/body" -w '%{http_code}' "$BASE$1"
}

first_id() { grep -o '"id":"[^"]*"' "$TMP/body" | head -1 | cut -d'"' -f4; }

# ---- Find the admin login ----
# env_value NAME -> the value from server/.env, without quotes, comments or invisible line-end characters
env_value() {
  local line value
  line=$(grep -E "^$1=" "$ROOT/server/.env" 2>/dev/null | head -1 | tr -d '\r')
  value="${line#*=}"
  case "$value" in
    \"*) value="${value#\"}"; value="${value%%\"*}" ;; # "text" ... -> text
    \'*) value="${value#\'}"; value="${value%%\'*}" ;; # 'text' ... -> text
    *) value="${value%% \#*}" ;;                       # text # comment -> text
  esac
  printf '%s' "$value"
}

# json_escape TEXT -> TEXT made safe to put between double quotes in JSON (handles " and \)
json_escape() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g'; }
ADMIN_EMAIL="${ADMIN_EMAIL:-$(env_value ADMIN_SEED_EMAIL)}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-$(env_value ADMIN_SEED_PASSWORD)}"
if [ -z "$ADMIN_EMAIL" ]; then read -r -p "Admin email: " ADMIN_EMAIL; fi
if [ -z "$ADMIN_PASSWORD" ]; then read -r -s -p "Admin password (not shown): " ADMIN_PASSWORD; echo; fi

N="${RANDOM}${RANDOM}"
CUSTOMER_EMAIL="smoke${N}@example.com"
MEAL_NAME="Smoke Meal ${N}"
MEAL_SLUG="smoke-meal-${N}"
UNKNOWN_ID="00000000-0000-4000-8000-000000000000"

echo "Testing $BASE"
echo

# ---------- 1. Visitors are turned away ----------
echo "== Visitors (not signed in)"
check "visitor: GET /admin/meals is 401" 401 "$(api "$VISITOR_JAR" GET /admin/meals)"
check "visitor: POST /admin/meals is 401" 401 "$(api "$VISITOR_JAR" POST /admin/meals '{"name":"x"}')"
check "visitor: PATCH visibility is 401" 401 "$(api "$VISITOR_JAR" PATCH "/admin/meals/$UNKNOWN_ID/visibility" '{"isHidden":true}')"
check "visitor: PATCH add-on is 401" 401 "$(api "$VISITOR_JAR" PATCH "/admin/add-ons/$UNKNOWN_ID" '{"price":1}')"

# ---------- 2. A customer is turned away ----------
echo
echo "== A signed-in customer"
code=$(api "$CUSTOMER_JAR" POST /auth/register "{\"name\":\"Smoke Test\",\"email\":\"$CUSTOMER_EMAIL\",\"phone\":\"08012345678\",\"password\":\"Smoke-Test-Pass-123\"}")
check "customer: registers (201)" 201 "$code"
if [ "$code" = "429" ]; then echo "      Too many sign-ups from this address. Wait 15 minutes and run the test again."; fi
check "customer: GET /admin/meals is 403" 403 "$(api "$CUSTOMER_JAR" GET /admin/meals)"
contains "customer: the answer says FORBIDDEN" 'FORBIDDEN'
check "customer: POST /admin/meals is 403" 403 "$(api "$CUSTOMER_JAR" POST /admin/meals '{"name":"x"}')"
check "customer: PATCH visibility is 403" 403 "$(api "$CUSTOMER_JAR" PATCH "/admin/meals/$UNKNOWN_ID/visibility" '{"isHidden":true}')"
check "customer: DELETE add-on is 403" 403 "$(api "$CUSTOMER_JAR" DELETE "/admin/add-ons/$UNKNOWN_ID")"

# ---------- 3. The admin signs in ----------
echo
echo "== Admin: sign in and read"
LOGIN_BODY=$(printf '{"email":"%s","password":"%s"}' "$(json_escape "$ADMIN_EMAIL")" "$(json_escape "$ADMIN_PASSWORD")")
echo "Signing in as: $ADMIN_EMAIL  (password: ${#ADMIN_PASSWORD} characters, not shown)"
code=$(api "$ADMIN_JAR" POST /auth/login "$LOGIN_BODY")
check "admin: signs in (200)" 200 "$code"
if [ "$code" != "200" ]; then
  echo
  echo "      The server answered: $(cat "$TMP/body")"
  case "$code" in
    400) echo "      400 = the server did not accept the SHAPE of the email or password (look at the field named above)." ;;
    401) echo "      401 = the email or password is wrong, or this email is not an account. Remember: changing the password in server/.env does NOT change the account; only the seed creates it." ;;
    403) echo "      403 = a security header was refused. Is CLIENT_ORIGIN in server/.env correct?" ;;
    429) echo "      429 = too many attempts. Wait 15 minutes." ;;
    000) echo "      000 = the server could not be reached. Is it running on port 4000?" ;;
  esac
  echo
  echo "Result: $PASS passed, $FAIL failed (stopped: everything after this needs the admin to be signed in)"
  rm -rf "$TMP"
  exit 1
fi
contains "admin: the account has the ADMIN role" '"role":"ADMIN"'

check "admin: GET /admin/meals is 200" 200 "$(api "$ADMIN_JAR" GET /admin/meals)"
contains "admin list: has the isHidden flag" '"isHidden":'
contains "admin list: has the seeded Jollof Rice" 'jollof-rice'
lacks "admin list: no raw database dates (archivedAt)" 'archivedAt'
CATEGORY_ID=$(grep -o '"categoryId":"[^"]*"' "$TMP/body" | head -1 | cut -d'"' -f4)
if [ -z "$CATEGORY_ID" ]; then echo "FAIL  could not read a category id from the list; the rest cannot run"; exit 1; fi

# ---------- 4. Create ----------
echo
echo "== Admin: create a meal"
NEW_MEAL="{\"categoryId\":\"$CATEGORY_ID\",\"name\":\"$MEAL_NAME\",\"description\":\"A throwaway meal made by the smoke test.\",\"price\":1234,\"imageUrl\":\"\",\"isSpicy\":false,\"isVegetarian\":true,\"isAvailable\":true}"
check "create: 201" 201 "$(api "$ADMIN_JAR" POST /admin/meals "$NEW_MEAL")"
contains "create: the server made the slug from the name" "\"slug\":\"$MEAL_SLUG\""
contains "create: an empty photo address is accepted" '"imageUrl":""'
contains "create: a new meal starts visible" '"isHidden":false'
MEAL_ID=$(first_id)

check "create: the same name again is 409" 409 "$(api "$ADMIN_JAR" POST /admin/meals "$NEW_MEAL")"
LOWER_NAME=$(echo "$MEAL_NAME" | tr '[:upper:]' '[:lower:]')
check "create: the same name in lower case is 409" 409 "$(api "$ADMIN_JAR" POST /admin/meals "${NEW_MEAL/$MEAL_NAME/$LOWER_NAME}")"
check "create: a negative price is 400" 400 "$(api "$ADMIN_JAR" POST /admin/meals "{\"categoryId\":\"$CATEGORY_ID\",\"name\":\"Bad Price $N\",\"description\":\"A meal with a bad price.\",\"price\":-5,\"imageUrl\":\"\",\"isSpicy\":false,\"isVegetarian\":false,\"isAvailable\":true}")"
check "create: a photo address like javascript: is 400" 400 "$(api "$ADMIN_JAR" POST /admin/meals "{\"categoryId\":\"$CATEGORY_ID\",\"name\":\"Bad Image $N\",\"description\":\"A meal with a bad image.\",\"price\":100,\"imageUrl\":\"javascript:alert(1)\",\"isSpicy\":false,\"isVegetarian\":false,\"isAvailable\":true}")"
check "create: a typed-in slug is rejected (400)" 400 "$(api "$ADMIN_JAR" POST /admin/meals "{\"slug\":\"hacked\",\"categoryId\":\"$CATEGORY_ID\",\"name\":\"Slug Try $N\",\"description\":\"A meal that tries to set its slug.\",\"price\":100,\"imageUrl\":\"\",\"isSpicy\":false,\"isVegetarian\":false,\"isAvailable\":true}")"
check "create: an unknown category is 400" 400 "$(api "$ADMIN_JAR" POST /admin/meals "{\"categoryId\":\"$UNKNOWN_ID\",\"name\":\"No Category $N\",\"description\":\"A meal in a missing category.\",\"price\":100,\"imageUrl\":\"\",\"isSpicy\":false,\"isVegetarian\":false,\"isAvailable\":true}")"
check "create: without the CSRF header is 403" 403 "$(curl -s -o "$TMP/body" -w '%{http_code}' -X POST "$BASE/admin/meals" -H "$JSON" -b "$ADMIN_JAR" -d "$NEW_MEAL")"

# ---------- 5. Edit ----------
echo
echo "== Admin: edit a meal and the Sold out switch"
check "read one: GET /admin/meals/:id is 200" 200 "$(api "$ADMIN_JAR" GET "/admin/meals/$MEAL_ID")"
contains "read one: it is the meal we created" "\"slug\":\"$MEAL_SLUG\""
check "read one: a missing meal is 404" 404 "$(api "$ADMIN_JAR" GET "/admin/meals/$UNKNOWN_ID")"
check "read one: a bad id is 400" 400 "$(api "$ADMIN_JAR" GET /admin/meals/not-an-id)"
check "edit: change the price (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID" '{"price":777}')"
contains "edit: the new price is saved" '"price":777'
contains "edit: the slug did not change" "\"slug\":\"$MEAL_SLUG\""
check "edit: an empty change is 400" 400 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID" '{}')"
check "edit: trying to set archivedAt is 400" 400 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID" '{"archivedAt":null}')"
check "edit: trying to change the slug is 400" 400 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID" '{"slug":"other"}')"
check "edit: a missing meal is 404" 404 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$UNKNOWN_ID" '{"price":5}')"
check "edit: a bad id is 400" 400 "$(api "$ADMIN_JAR" PATCH "/admin/meals/not-an-id" '{"price":5}')"
check "edit: taking another meal's name is 409" 409 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID" '{"name":"Jollof Rice"}')"

check "sold out: switch it on (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID" '{"isAvailable":false}')"
contains "sold out: the answer says isAvailable false" '"isAvailable":false'
check "sold out: customers still SEE the meal (200)" 200 "$(pub "/meals/$MEAL_SLUG")"
contains "sold out: the public meal says it is unavailable" '"isAvailable":false'
check "sold out: switch it off again (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID" '{"isAvailable":true}')"

# ---------- 6. Hide and show ----------
echo
echo "== Admin: the Hide / Show switch"
check "hide: 200" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID/visibility" '{"isHidden":true}')"
contains "hide: the answer says isHidden true" '"isHidden":true'
check "hide: customers get 404 for the meal page" 404 "$(pub "/meals/$MEAL_SLUG")"
pub "/meals?q=Smoke" > /dev/null
lacks "hide: the meal is not in the customer list" "$MEAL_SLUG"
check "hide: the admin list still has it" 200 "$(api "$ADMIN_JAR" GET /admin/meals)"
contains "hide: the admin list shows it as hidden" "\"slug\":\"$MEAL_SLUG\""
check "hide: hiding it twice is fine (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID/visibility" '{"isHidden":true}')"
check "hide: extra fields are rejected (400)" 400 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID/visibility" '{"isHidden":false,"price":1}')"
check "show: 200" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID/visibility" '{"isHidden":false}')"
check "show: customers can open the meal page again (200)" 200 "$(pub "/meals/$MEAL_SLUG")"

# ---------- 7. Extras ----------
echo
echo "== Admin: extras"
check "extra: add (201)" 201 "$(api "$ADMIN_JAR" POST "/admin/meals/$MEAL_ID/add-ons" '{"name":"Smoke Extra","price":300,"isAvailable":true}')"
contains "extra: it is in the meal's list" '"name":"Smoke Extra"'
ADDON_ID=$(grep -o '"id":"[^"]*","name":"Smoke Extra"' "$TMP/body" | head -1 | cut -d'"' -f4)
check "extra: the same name again is 409" 409 "$(api "$ADMIN_JAR" POST "/admin/meals/$MEAL_ID/add-ons" '{"name":"smoke extra","price":300,"isAvailable":true}')"
check "extra: a negative price is 400" 400 "$(api "$ADMIN_JAR" POST "/admin/meals/$MEAL_ID/add-ons" '{"name":"Bad Extra","price":-1,"isAvailable":true}')"
check "extra: a missing meal is 404" 404 "$(api "$ADMIN_JAR" POST "/admin/meals/$UNKNOWN_ID/add-ons" '{"name":"Lost Extra","price":1,"isAvailable":true}')"

if [ -n "$ADDON_ID" ]; then
  check "extra: edit price and switch it off (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/add-ons/$ADDON_ID" '{"price":250,"isAvailable":false}')"
  contains "extra: the new price is saved" '"price":250'
  check "extra: an unknown field is 400" 400 "$(api "$ADMIN_JAR" PATCH "/admin/add-ons/$ADDON_ID" '{"mealId":"x"}')"
  check "extra: an empty change is 400" 400 "$(api "$ADMIN_JAR" PATCH "/admin/add-ons/$ADDON_ID" '{}')"
  check "extra: a missing extra is 404" 404 "$(api "$ADMIN_JAR" PATCH "/admin/add-ons/$UNKNOWN_ID" '{"price":1}')"
else
  echo "FAIL  could not read the new extra's id; the extra checks were skipped"
  FAIL=$((FAIL + 1))
fi

# Fill the meal up to 10 extras, then the 11th must be refused
for i in 2 3 4 5 6 7 8 9 10; do
  api "$ADMIN_JAR" POST "/admin/meals/$MEAL_ID/add-ons" "{\"name\":\"Smoke Extra $i\",\"price\":100,\"isAvailable\":true}" > /dev/null
done
check "extra: the 11th extra is 409 (limit is 10)" 409 "$(api "$ADMIN_JAR" POST "/admin/meals/$MEAL_ID/add-ons" '{"name":"One Too Many","price":100,"isAvailable":true}')"

if [ -n "$ADDON_ID" ]; then
  check "extra: remove (200)" 200 "$(api "$ADMIN_JAR" DELETE "/admin/add-ons/$ADDON_ID")"
  lacks "extra: it is gone from the meal" "$ADDON_ID"
  check "extra: removing it again is 404" 404 "$(api "$ADMIN_JAR" DELETE "/admin/add-ons/$ADDON_ID")"
fi

# ---------- 8. Leave things tidy ----------
echo
echo "== Tidy up"
check "tidy: hide the throwaway meal (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID/visibility" '{"isHidden":true}')"

echo
echo "Result: $PASS passed, $FAIL failed"
echo "(The throwaway meal '$MEAL_NAME' is hidden and the customer $CUSTOMER_EMAIL remains; see the cleanup SQL in the guide.)"
rm -rf "$TMP"
[ "$FAIL" -eq 0 ]
