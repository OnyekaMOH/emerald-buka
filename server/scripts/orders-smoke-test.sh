#!/usr/bin/env bash
# Smoke test for B5 (customer orders). Run it while the server is running, from the project root:
#   bash server/scripts/orders-smoke-test.sh
#
# It signs in as your seeded ADMIN only to build a small throwaway menu (two meals with one extra
# each, with prices it knows), then acts as two customers and checks EVERYTHING that matters:
#   - the server calculates the prices itself (and refuses any price the browser sends)
#   - pickup is free, delivery costs the flat fee, points ignore the delivery fee
#   - sold-out and hidden meals, unavailable extras and extras of another meal are refused
#   - pressing "place order" twice (even at the same instant) makes ONE order
#   - a customer sees only their own orders (someone else's order is a 404)
#
# It creates two throwaway customers (smoke...@example.com), two hidden throwaway meals
# ("Smoke Order A/B ...") and a handful of orders. A cleanup SQL is in the guide.
# Placing orders is rate limited (30 successful orders per 10 minutes per address); a run uses 9.
#
# The admin email and password are read from server/.env (ADMIN_SEED_EMAIL, ADMIN_SEED_PASSWORD).
# If they are not there, you are asked to type them (the password is not shown on screen).
# You can also set ADMIN_EMAIL and ADMIN_PASSWORD yourself. The password is never printed.
#
# NOTE FOR ANYONE EDITING THIS FILE: never write JSON as "{\"a\":\"b\"}" inside $( ... ).
# The older bash that ships with macOS (3.2) mangles those backslashes and the server then answers
# 400. Every request body below is built by a helper with printf and a SINGLE-quoted format.

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BASE="${BASE:-http://localhost:4000/api/v1}"
TMP="$(mktemp -d)"
ADMIN_JAR="$TMP/admin.txt"
A_JAR="$TMP/customer-a.txt"
B_JAR="$TMP/customer-b.txt"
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
      -H "$JSON" -H "$CSRF" -b "$jar" -c "$jar" --data-binary "$body"
  else
    curl -s -o "$TMP/body" -w '%{http_code}' -X "$method" "$BASE$path" \
      -H "$CSRF" -b "$jar" -c "$jar"
  fi
}

first_id() { grep -o '"id":"[^"]*"' "$TMP/body" | head -1 | cut -d'"' -f4; }
second_id() { grep -o '"id":"[^"]*"' "$TMP/body" | sed -n 2p | cut -d'"' -f4; }
# num NAME -> the first whole number stored under "NAME" in the last answer
num() { grep -o '"'"$1"'":[0-9]*' "$TMP/body" | head -1 | cut -d: -f2; }

# ---------- JSON helpers: printf with SINGLE-quoted formats only ----------
json_ids() { # json_ids ID1 ID2 ...  ->  ["ID1","ID2"]   (no arguments -> [])
  local out="" sep="" id piece
  for id in "$@"; do
    piece="$(printf '"%s"' "$id")"
    out="$out$sep$piece"
    sep=","
  done
  printf '[%s]' "$out"
}
json_list() { # json_list PIECE1 PIECE2 ...  ->  [PIECE1,PIECE2]
  local out="" sep="" piece
  for piece in "$@"; do
    out="$out$sep$piece"
    sep=","
  done
  printf '[%s]' "$out"
}
json_item() { # json_item MEAL_ID QUANTITY IDS_JSON [NOTE]
  if [ -n "${4:-}" ]; then
    printf '{"mealId":"%s","quantity":%s,"addOnIds":%s,"note":"%s"}' "$1" "$2" "$3" "$4"
  else
    printf '{"mealId":"%s","quantity":%s,"addOnIds":%s}' "$1" "$2" "$3"
  fi
}
meal_json() { # meal_json CATEGORY_ID NAME DESCRIPTION PRICE VEGETARIAN(true|false)
  printf '{"categoryId":"%s","name":"%s","description":"%s","price":%s,"imageUrl":"","isSpicy":false,"isVegetarian":%s,"isAvailable":true}' "$1" "$2" "$3" "$4" "$5"
}
addon_json() { # addon_json NAME PRICE
  printf '{"name":"%s","price":%s,"isAvailable":true}' "$1" "$2"
}
register_json() { # register_json NAME EMAIL PHONE PASSWORD
  printf '{"name":"%s","email":"%s","phone":"%s","password":"%s"}' "$1" "$2" "$3" "$4"
}
# order_json FULFILLMENT ITEMS_JSON REFERENCE [EXTRA_JSON_FIELDS, starting with a comma]
order_json() {
  printf '{"fulfillment":"%s","items":%s,"contactPhone":"%s","deliveryAddress":"1 Test Street, Warri","paymentReference":"%s"%s}' \
    "$1" "$2" "$PHONE" "$3" "${4:-}"
}
delivery_json() { # delivery_json ITEMS_JSON REFERENCE   (with an address and a landmark)
  printf '{"fulfillment":"DELIVERY","items":%s,"contactPhone":"%s","deliveryAddress":"5 Test Road, Warri","landmark":"Near the market","paymentReference":"%s"}' \
    "$1" "$PHONE" "$2"
}
no_address_json() { # no_address_json ITEMS_JSON REFERENCE   (delivery WITHOUT an address)
  printf '{"fulfillment":"DELIVERY","items":%s,"contactPhone":"%s","paymentReference":"%s"}' "$1" "$PHONE" "$2"
}

# order_check "what we test" EXPECTED_CODE FULFILLMENT ITEMS_JSON REFERENCE [EXTRA_JSON_FIELDS]
# Places an order as customer A and checks the status code.
order_check() {
  local body
  body="$(order_json "$3" "$4" "$5" "${6:-}")"
  check "$1" "$2" "$(api "$A_JAR" POST /orders "$body")"
}

# Leave things tidy even if the test stops half way: hide the throwaway meals.
tidy() {
  if [ -n "${MEAL_A:-}" ]; then api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_A/visibility" '{"isHidden":true}' > /dev/null; fi
  if [ -n "${MEAL_B:-}" ]; then api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_B/visibility" '{"isHidden":true}' > /dev/null; fi
  rm -rf "$TMP"
}
trap tidy EXIT

# ---- Find the admin login ----
env_value() { grep -E "^$1=" "$ROOT/server/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d "'" | tr -d '"'; }
if [ -n "${ADMIN_EMAIL:-}" ] || [ -n "${ADMIN_PASSWORD:-}" ]; then
  ADMIN_SOURCE="your shell variables (ADMIN_EMAIL / ADMIN_PASSWORD), which beat server/.env"
else
  ADMIN_SOURCE="server/.env"
fi
ADMIN_EMAIL="${ADMIN_EMAIL:-$(env_value ADMIN_SEED_EMAIL)}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-$(env_value ADMIN_SEED_PASSWORD)}"
if [ -z "$ADMIN_EMAIL" ]; then read -r -p "Admin email: " ADMIN_EMAIL; fi
if [ -z "$ADMIN_PASSWORD" ]; then read -r -s -p "Admin password (not shown): " ADMIN_PASSWORD; echo; fi

N="${RANDOM}${RANDOM}"
EMAIL_A="smoke${N}a@example.com"
EMAIL_B="smoke${N}b@example.com"
PASSWORD='Smoke-Test-Pass-123'
PHONE="08012345678"
UNKNOWN_ID="00000000-0000-4000-8000-000000000000"

# Prices we choose ourselves, so we know exactly what the server must answer
PRICE_A=1234
EXTRA_A=300
PRICE_B=500
EXTRA_B=100

echo "Testing $BASE   (script version v3: request bodies are built with printf helpers)"
echo "Admin login: $ADMIN_EMAIL (taken from $ADMIN_SOURCE; the password is never printed)"
echo

# ---------- 1. Visitors are turned away ----------
echo "== Visitors (not signed in)"
check "visitor: POST /orders is 401" 401 "$(api "$VISITOR_JAR" POST /orders '{"items":[]}')"
check "visitor: GET /orders is 401" 401 "$(api "$VISITOR_JAR" GET /orders)"
check "visitor: GET /orders/1 is 401" 401 "$(api "$VISITOR_JAR" GET /orders/1)"

# ---------- 2. Set up: a throwaway menu and two customers ----------
echo
echo "== Setup"
# The login JSON is built by node, which escapes ANY character in a password correctly.
LOGIN_BODY="$(ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" node -e 'process.stdout.write(JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }))')"
check "admin: signs in (200)" 200 "$(api "$ADMIN_JAR" POST /auth/login "$LOGIN_BODY")"
if ! grep -q '"success":true' "$TMP/body"; then
  echo "      The server answered: $(head -c 300 "$TMP/body")"
  echo "      Admin login used: $ADMIN_EMAIL (from $ADMIN_SOURCE)"
  echo "      The request body I sent, checked (the password is not shown):"
  printf '%s' "$LOGIN_BODY" | node -e '
    const raw = require("fs").readFileSync(0, "utf8");
    try {
      const o = JSON.parse(raw);
      console.log("        valid JSON, " + raw.length + " characters, password length " + String(o.password).length);
    } catch (e) {
      console.log("        NOT valid JSON: " + e.message);
    }'
  echo "      The rest of the test needs the admin, so it stops here."
  exit 1
fi

check "admin: reads the meal list (200)" 200 "$(api "$ADMIN_JAR" GET /admin/meals)"
CATEGORY_ID=$(grep -o '"categoryId":"[^"]*"' "$TMP/body" | head -1 | cut -d'"' -f4)
if [ -z "$CATEGORY_ID" ]; then echo "FAIL  could not read a category id from the list; the test stops here"; exit 1; fi

BODY_MEAL_A="$(meal_json "$CATEGORY_ID" "Smoke Order A $N" 'A throwaway meal made by the orders test.' "$PRICE_A" true)"
check "setup: create throwaway meal A (201)" 201 "$(api "$ADMIN_JAR" POST /admin/meals "$BODY_MEAL_A")"
if [ "$(first_id)" != "" ]; then MEAL_A="$(first_id)"; fi
BODY_EXTRA_A="$(addon_json 'Smoke Extra A' "$EXTRA_A")"
check "setup: add an extra to meal A (201)" 201 "$(api "$ADMIN_JAR" POST "/admin/meals/$MEAL_A/add-ons" "$BODY_EXTRA_A")"
ADDON_A="$(second_id)"

BODY_MEAL_B="$(meal_json "$CATEGORY_ID" "Smoke Order B $N" 'A second throwaway meal.' "$PRICE_B" false)"
check "setup: create throwaway meal B (201)" 201 "$(api "$ADMIN_JAR" POST /admin/meals "$BODY_MEAL_B")"
if [ "$(first_id)" != "" ]; then MEAL_B="$(first_id)"; fi
BODY_EXTRA_B="$(addon_json 'Smoke Extra B' "$EXTRA_B")"
check "setup: add an extra to meal B (201)" 201 "$(api "$ADMIN_JAR" POST "/admin/meals/$MEAL_B/add-ons" "$BODY_EXTRA_B")"
ADDON_B="$(second_id)"

if [ -z "${MEAL_A:-}" ] || [ -z "${ADDON_A:-}" ] || [ -z "${MEAL_B:-}" ] || [ -z "${ADDON_B:-}" ]; then
  echo "FAIL  could not read the ids of the throwaway meals and extras; the test stops here"
  exit 1
fi

BODY_REG_A="$(register_json 'Smoke Customer A' "$EMAIL_A" "$PHONE" "$PASSWORD")"
code=$(api "$A_JAR" POST /auth/register "$BODY_REG_A")
check "setup: customer A registers (201)" 201 "$code"
if [ "$code" = "429" ]; then echo "      Too many sign-ups from this address. Wait 15 minutes and run the test again."; fi
BODY_REG_B="$(register_json 'Smoke Customer B' "$EMAIL_B" "$PHONE" "$PASSWORD")"
check "setup: customer B registers (201)" 201 "$(api "$B_JAR" POST /auth/register "$BODY_REG_B")"

# Pieces we reuse. Each one is built on its own line.
NO_IDS="$(json_ids)"
IDS_A="$(json_ids "$ADDON_A")"
IDS_B="$(json_ids "$ADDON_B")"
IDS_A_TWICE="$(json_ids "$ADDON_A" "$ADDON_A")"

# ---------- 3. A pickup order: the server prices it ----------
echo
echo "== Customer A: a pickup order"
REF1="DEMO-SMOKE${N}A"
LINE_A2="$(json_item "$MEAL_A" 2 "$IDS_A" 'no pepper')"
LINE_B1="$(json_item "$MEAL_B" 1 "$NO_IDS")"
ITEMS1="$(json_list "$LINE_A2" "$LINE_B1")"
SUBTOTAL1=$(( 2 * (PRICE_A + EXTRA_A) + PRICE_B ))
POINTS1=$(( SUBTOTAL1 / 200 ))
ORDER1="$(order_json PICKUP "$ITEMS1" "$REF1" ',"note":"Please pack it well"')"

check "pickup: placed (201)" 201 "$(api "$A_JAR" POST /orders "$ORDER1")"
NO1=$(num orderNumber)
check "pickup: subtotal is $SUBTOTAL1 (calculated by the server)" "$SUBTOTAL1" "$(num subtotal)"
check "pickup: delivery fee is 0" 0 "$(num deliveryFee)"
check "pickup: total is $SUBTOTAL1" "$SUBTOTAL1" "$(num total)"
check "pickup: points to earn are $POINTS1 (1 per 200 naira)" "$POINTS1" "$(num pointsEarned)"
contains "pickup: status is RECEIVED" '"status":"RECEIVED"'
contains "pickup: payment is PAID (demo)" '"paymentStatus":"PAID"'
contains "pickup: the address the browser sent was not kept" '"deliveryAddress":null'
contains "pickup: one status event, from nothing to RECEIVED" '"fromStatus":null,"toStatus":"RECEIVED"'
contains "pickup: the meal name was copied into the order" "Smoke Order A $N"
contains "pickup: the meal price was copied (unitPrice $PRICE_A)" '"unitPrice":'"$PRICE_A"
contains "pickup: the extra was copied with its price" '"name":"Smoke Extra A","price":'"$EXTRA_A"
contains "pickup: the line note was kept" '"note":"no pepper"'
lacks "pickup: no customer id in the answer" 'userId'
lacks "pickup: no changedById in the answer" 'changedById'
lacks "pickup: no password hash in the answer" 'passwordHash'

# ---------- 4. A delivery order: flat fee, points ignore it ----------
echo
echo "== Customer A: a rider delivery order"
REF2="DEMO-SMOKE${N}B"
LINE_A1="$(json_item "$MEAL_A" 1 "$NO_IDS")"
LINE_B2="$(json_item "$MEAL_B" 2 "$IDS_B")"
ITEMS2="$(json_list "$LINE_A1" "$LINE_B2")"
SUBTOTAL2=$(( PRICE_A + 2 * (PRICE_B + EXTRA_B) ))
POINTS2=$(( SUBTOTAL2 / 200 ))
ORDER2="$(delivery_json "$ITEMS2" "$REF2")"

check "delivery: placed (201)" 201 "$(api "$A_JAR" POST /orders "$ORDER2")"
NO2=$(num orderNumber)
check "delivery: subtotal is $SUBTOTAL2" "$SUBTOTAL2" "$(num subtotal)"
check "delivery: fee is 2000" 2000 "$(num deliveryFee)"
check "delivery: total is subtotal + 2000" $(( SUBTOTAL2 + 2000 )) "$(num total)"
check "delivery: points are $POINTS2 (the 2000 fee is NOT counted)" "$POINTS2" "$(num pointsEarned)"
contains "delivery: the address was kept" '"deliveryAddress":"5 Test Road, Warri"'
contains "delivery: the landmark was kept" '"landmark":"Near the market"'
if [ "$NO1" != "$NO2" ]; then SAME_WORD="different"; else SAME_WORD="same"; fi
check "the two orders have different numbers" "different" "$SAME_WORD"

# ---------- 5. Pressing "place order" twice ----------
echo
echo "== Customer A: double click"
check "same payment reference again returns the first order (200, not 201)" 200 "$(api "$A_JAR" POST /orders "$ORDER1")"
check "...and it is the SAME order" "$NO1" "$(num orderNumber)"
check "A has exactly 2 orders so far" 200 "$(api "$A_JAR" GET /orders)"
contains "A's list says total 2" '"meta":{"page":1,"pageSize":20,"total":2}'

LINE_B_ONLY="$(json_item "$MEAL_B" 1 "$NO_IDS")"
ONLY_B="$(json_list "$LINE_B_ONLY")"
RACE_BODY="$(order_json PICKUP "$ONLY_B" "DEMO-SMOKE${N}RACE")"
( curl -s -o "$TMP/race1" -w '%{http_code}\n' -X POST "$BASE/orders" -H "$JSON" -H "$CSRF" -b "$A_JAR" --data-binary "$RACE_BODY" > "$TMP/race1.code" ) &
( curl -s -o "$TMP/race2" -w '%{http_code}\n' -X POST "$BASE/orders" -H "$JSON" -H "$CSRF" -b "$A_JAR" --data-binary "$RACE_BODY" > "$TMP/race2.code" ) &
wait
check "two identical requests at the same instant: one 201 and one 200" "200 201 " "$(cat "$TMP/race1.code" "$TMP/race2.code" | sort | tr '\n' ' ')"
RACE_NO_1="$(grep -o '"orderNumber":[0-9]*' "$TMP/race1" | head -1)"
RACE_NO_2="$(grep -o '"orderNumber":[0-9]*' "$TMP/race2" | head -1)"
check "...both answers are the same order" "$RACE_NO_1" "$RACE_NO_2"
check "A now has exactly 3 orders" 200 "$(api "$A_JAR" GET /orders)"
contains "A's list says total 3 (the race made ONE order)" '"meta":{"page":1,"pageSize":20,"total":3}'

# ---------- 6. Refusals ----------
echo
echo "== Customer A: things that must be refused"
ITEM_WITH_PRICE="$(printf '[{"mealId":"%s","quantity":1,"addOnIds":[],"price":1}]' "$MEAL_B")"
LINE_UNKNOWN="$(json_item "$UNKNOWN_ID" 1 "$NO_IDS")"
ITEMS_UNKNOWN="$(json_list "$LINE_UNKNOWN")"
LINE_NOT_AN_ID="$(json_item 'not-a-meal' 1 "$NO_IDS")"
ITEMS_NOT_AN_ID="$(json_list "$LINE_NOT_AN_ID")"
LINE_TWICE="$(json_item "$MEAL_A" 1 "$IDS_A_TWICE")"
ITEMS_TWICE="$(json_list "$LINE_TWICE")"
LINE_FOREIGN="$(json_item "$MEAL_A" 1 "$IDS_B")"
ITEMS_FOREIGN="$(json_list "$LINE_FOREIGN")"
LINE_QTY0="$(json_item "$MEAL_B" 0 "$NO_IDS")"
ITEMS_QTY0="$(json_list "$LINE_QTY0")"
LINE_QTY51="$(json_item "$MEAL_B" 51 "$NO_IDS")"
ITEMS_QTY51="$(json_list "$LINE_QTY51")"
BODY_NO_ADDRESS="$(no_address_json "$ITEMS1" "DEMO-T${N}4")"

order_check "refused: a total sent by the browser is 400" 400 PICKUP "$ITEMS1" "DEMO-T${N}1" ',"total":1'
order_check "refused: a price on an item is 400" 400 PICKUP "$ITEM_WITH_PRICE" "DEMO-T${N}2"
order_check "refused: a userId sent by the browser is 400" 400 PICKUP "$ITEMS1" "DEMO-T${N}3" ',"userId":"someone-else"'
check "refused: delivery without an address is 400" 400 "$(api "$A_JAR" POST /orders "$BODY_NO_ADDRESS")"
order_check "refused: an empty order is 400" 400 PICKUP '[]' "DEMO-T${N}5"
order_check "refused: a payment reference that is not DEMO- is 400" 400 PICKUP "$ITEMS1" "CARD-4242${N}"
order_check "refused: a lower-case demo- reference is 400" 400 PICKUP "$ITEMS1" "demo-abc${N}"
order_check "refused: a reference that is only DEMO- is 400" 400 PICKUP "$ITEMS1" "DEMO-"
order_check "refused: a meal that does not exist is 400" 400 PICKUP "$ITEMS_UNKNOWN" "DEMO-T${N}6"
order_check "refused: a meal id that is not even an id is 400" 400 PICKUP "$ITEMS_NOT_AN_ID" "DEMO-T${N}7"
order_check "refused: the same extra twice is 400" 400 PICKUP "$ITEMS_TWICE" "DEMO-T${N}8"
order_check "refused: an extra that belongs to another meal is 400" 400 PICKUP "$ITEMS_FOREIGN" "DEMO-T${N}9"
order_check "refused: quantity 0 is 400" 400 PICKUP "$ITEMS_QTY0" "DEMO-T${N}10"
order_check "refused: quantity 51 is 400" 400 PICKUP "$ITEMS_QTY51" "DEMO-T${N}11"
check "refused: broken JSON is 400" 400 "$(curl -s -o "$TMP/body" -w '%{http_code}' -X POST "$BASE/orders" -H "$JSON" -H "$CSRF" -b "$A_JAR" --data-binary '{bad json')"
BODY_NO_CSRF="$(order_json PICKUP "$ITEMS1" "DEMO-T${N}12")"
check "refused: no CSRF header is 403" 403 "$(curl -s -o "$TMP/body" -w '%{http_code}' -X POST "$BASE/orders" -H "$JSON" -b "$A_JAR" --data-binary "$BODY_NO_CSRF")"

# ---------- 7. Sold out, hidden, unavailable extras ----------
echo
echo "== Menu changes while a customer is ordering"
LINE_A_WITH_EXTRA="$(json_item "$MEAL_A" 1 "$IDS_A")"
ITEMS_A_WITH_EXTRA="$(json_list "$LINE_A_WITH_EXTRA")"

check "admin: marks meal B sold out (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_B" '{"isAvailable":false}')"
order_check "sold out: ordering it is 409" 409 PICKUP "$ONLY_B" "DEMO-T${N}13"
contains "sold out: the answer says so" 'sold out'
check "admin: puts meal B back (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_B" '{"isAvailable":true}')"

check "admin: hides meal B (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_B/visibility" '{"isHidden":true}')"
order_check "hidden: ordering it is 400 (same as a meal that does not exist)" 400 PICKUP "$ONLY_B" "DEMO-T${N}14"
contains "hidden: the answer says it is not on the menu" 'not on the menu'
check "admin: shows meal B again (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_B/visibility" '{"isHidden":false}')"

check "admin: switches extra A off (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/add-ons/$ADDON_A" '{"isAvailable":false}')"
order_check "unavailable extra: ordering it is 409" 409 PICKUP "$ITEMS_A_WITH_EXTRA" "DEMO-T${N}15"
contains "unavailable extra: the answer says so" 'unavailable'
check "admin: switches extra A on again (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/add-ons/$ADDON_A" '{"isAvailable":true}')"

order_check "after the changes are undone, meal B can be ordered again (201)" 201 PICKUP "$ONLY_B" "DEMO-SMOKE${N}C"
NO4=$(num orderNumber)

# ---------- 8. Reading orders ----------
echo
echo "== Customer A: reading orders"
check "list: GET /orders is 200" 200 "$(api "$A_JAR" GET /orders)"
contains "list: A has 4 orders" '"meta":{"page":1,"pageSize":20,"total":4}'
check "list: the newest order is first" "$NO4" "$(num orderNumber)"
check "list: pageSize=1 is 200" 200 "$(api "$A_JAR" GET '/orders?pageSize=1')"
contains "list: one order per page, 4 in total" '"meta":{"page":1,"pageSize":1,"total":4}'
check "list: only one order came back" 1 "$(grep -o '"orderNumber":' "$TMP/body" | wc -l | tr -d ' ')"
check "list: page 2 with pageSize=3 is 200" 200 "$(api "$A_JAR" GET '/orders?page=2&pageSize=3')"
check "list: page 2 holds the last order" 1 "$(grep -o '"orderNumber":' "$TMP/body" | wc -l | tr -d ' ')"
check "list: pageSize=999 is 400" 400 "$(api "$A_JAR" GET '/orders?pageSize=999')"
check "list: page=0 is 400" 400 "$(api "$A_JAR" GET '/orders?page=0')"

check "one order: GET /orders/$NO1 is 200" 200 "$(api "$A_JAR" GET "/orders/$NO1")"
contains "one order: it is the pickup order" "$REF1"
EB_FORMAT="EB-$(printf '%06d' "$NO1")"
check "one order: the screen format $EB_FORMAT is 200" 200 "$(api "$A_JAR" GET "/orders/$EB_FORMAT")"
contains "one order: same order as before" "$REF1"
check "one order: 'abc' is 400" 400 "$(api "$A_JAR" GET /orders/abc)"
check "one order: 0 is 400" 400 "$(api "$A_JAR" GET /orders/0)"
check "one order: EB-12ab is 400" 400 "$(api "$A_JAR" GET /orders/EB-12ab)"
check "one order: a 10-digit number is 400" 400 "$(api "$A_JAR" GET /orders/1234567890)"
check "one order: a number nobody has is 404" 404 "$(api "$A_JAR" GET /orders/999999999)"

# ---------- 9. Customers cannot see each other's orders ----------
echo
echo "== Customer B: sees only their own"
check "B: GET /orders is 200 and starts empty" 200 "$(api "$B_JAR" GET /orders)"
contains "B: the list is empty" '"data":\[\]'
check "B: reading A's order is 404 (not 403)" 404 "$(api "$B_JAR" GET "/orders/$NO1")"
BODY_B_OWN="$(order_json PICKUP "$ONLY_B" "DEMO-SMOKE${N}D")"
check "B: places an order of their own (201)" 201 "$(api "$B_JAR" POST /orders "$BODY_B_OWN")"
NO_B=$(num orderNumber)
check "A: reading B's order is 404" 404 "$(api "$A_JAR" GET "/orders/$NO_B")"
BODY_B_SAME_REF="$(order_json PICKUP "$ONLY_B" "$REF1")"
check "B: using A's payment reference makes B's OWN new order (201)" 201 "$(api "$B_JAR" POST /orders "$BODY_B_SAME_REF")"
if [ "$(num orderNumber)" != "$NO1" ]; then OTHER_WORD="different"; else OTHER_WORD="same"; fi
check "...which is not A's order" "different" "$OTHER_WORD"
check "B: the list is 200" 200 "$(api "$B_JAR" GET /orders)"
contains "B: has exactly 2 orders" '"meta":{"page":1,"pageSize":20,"total":2}'
check "A: still has exactly 4 orders" 200 "$(api "$A_JAR" GET /orders)"
contains "A: total is still 4" '"meta":{"page":1,"pageSize":20,"total":4}'

echo
echo "Result: $PASS passed, $FAIL failed"
echo "(The throwaway meals 'Smoke Order A/B $N' are hidden, and the customers $EMAIL_A and $EMAIL_B remain; see the cleanup SQL in the guide.)"
[ "$FAIL" -eq 0 ]
