#!/usr/bin/env bash
# Smoke test for B7: loyalty points, the reorder plan and the admin dashboard numbers.
# Run it while the server is running, from the project root:
#   bash server/scripts/b7-smoke-test.sh
#
# It creates two throwaway meals, two throwaway customers and three orders, then changes the menu as
# the admin to see how the reorder plan reacts. The admin login is read from server/.env and the
# password is never printed. The cleanup SQL is in the guide.
# Run it ONCE per 15 minutes (it signs in and places orders, which are rate limited).
#
# Written for the old bash 3.2 on macOS: every JSON body is built into a variable first, never
# written with escaped quotes inside $( ).

BASE="${BASE:-http://localhost:4000/api/v1}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TMP="$(mktemp -d)"
ADMIN_JAR="$TMP/admin.txt"
CUST_JAR="$TMP/customer.txt"
OTHER_JAR="$TMP/other.txt"
JSON='Content-Type: application/json'
CSRF='X-Requested-With: XMLHttpRequest'
PASS=0
FAIL=0
N="${RANDOM}${RANDOM}"
PASSWORD='Smoke-Test-Pass-123'

check() { # check "what we test" expected actual
  if [ "$2" = "$3" ]; then
    echo "PASS  $1"
    PASS=$((PASS + 1))
  else
    echo "FAIL  $1   (expected $2, got $3)"
    FAIL=$((FAIL + 1))
    if [ -f "$TMP/body" ] && echo "$2" | grep -qE '^[0-9]{3}$'; then
      echo "        the server's last answer: $(head -c 300 "$TMP/body")"
    fi
  fi
}
contains() { # contains "what we test" text   (in the last answer, ignoring capitals)
  if grep -qi -- "$2" "$TMP/body"; then echo "PASS  $1"; PASS=$((PASS + 1)); else echo "FAIL  $1   (did not find: $2)"; FAIL=$((FAIL + 1)); fi
}
lacks() { # lacks "what we test" text
  if grep -qi -- "$2" "$TMP/body"; then echo "FAIL  $1   (found: $2)"; FAIL=$((FAIL + 1)); else echo "PASS  $1"; PASS=$((PASS + 1)); fi
}
header_has() { # header_has "what we test" text   (in the last answer's headers)
  if grep -qi -- "$2" "$TMP/headers"; then echo "PASS  $1"; PASS=$((PASS + 1)); else echo "FAIL  $1   (header not found: $2)"; FAIL=$((FAIL + 1)); fi
}

# api JAR METHOD PATH [BODY]  -> prints the HTTP status; the answer is in $TMP/body, the headers in $TMP/headers
api() {
  local jar="$1" method="$2" path="$3" body="${4:-}"
  if [ -n "$jar" ] && [ -n "$body" ]; then
    curl -s -o "$TMP/body" -D "$TMP/headers" -w '%{http_code}' -X "$method" "$BASE$path" -H "$JSON" -H "$CSRF" -b "$jar" -c "$jar" --data-binary "$body"
  elif [ -n "$jar" ]; then
    curl -s -o "$TMP/body" -D "$TMP/headers" -w '%{http_code}' -X "$method" "$BASE$path" -H "$CSRF" -b "$jar" -c "$jar"
  else
    curl -s -o "$TMP/body" -D "$TMP/headers" -w '%{http_code}' -X "$method" "$BASE$path" -H "$CSRF"
  fi
}
first_id() { grep -o '"id":"[^"]*"' "$TMP/body" | head -1 | cut -d'"' -f4; }
second_id() { grep -o '"id":"[^"]*"' "$TMP/body" | sed -n 2p | cut -d'"' -f4; }
number_in_body() { grep -o "\"$1\":[0-9.]*" "$TMP/body" | head -1 | cut -d: -f2; }

# env_value NAME -> the value from server/.env, without quotes, comments or invisible line-end characters
env_value() {
  local line value
  line=$(grep -E "^$1=" "$ROOT/server/.env" 2>/dev/null | head -1 | tr -d '\r')
  value="${line#*=}"
  case "$value" in
    \"*) value="${value#\"}"; value="${value%%\"*}" ;;
    \'*) value="${value#\'}"; value="${value%%\'*}" ;;
    *) value="${value%% \#*}" ;;
  esac
  printf '%s' "$value"
}

# Bodies (always built with printf into a variable first)
status_body() { printf '{"status":"%s"}' "$1"; }
cancel_body() { printf '{"reason":"%s"}' "$1"; }
# order_body REFERENCE -> meal X with its extra (2 of them) plus meal Y (1): (1000 + 200) x 2 + 500 = 2900
big_order_body() {
  printf '{"fulfillment":"PICKUP","items":[{"mealId":"%s","quantity":2,"addOnIds":["%s"]},{"mealId":"%s","quantity":1,"addOnIds":[]}],"contactPhone":"08012345678","paymentReference":"%s"}' "$MEAL_X" "$ADDON_X" "$MEAL_Y" "$1"
}
# small_order_body REFERENCE -> 2 of meal Y: 2 x 500 = 1000
small_order_body() {
  printf '{"fulfillment":"PICKUP","items":[{"mealId":"%s","quantity":2,"addOnIds":[]}],"contactPhone":"08012345678","paymentReference":"%s"}' "$MEAL_Y" "$1"
}

ADMIN_EMAIL="$(env_value ADMIN_SEED_EMAIL)"
ADMIN_PASSWORD="$(env_value ADMIN_SEED_PASSWORD)"
if [ -z "$ADMIN_EMAIL" ]; then read -r -p "Admin email: " ADMIN_EMAIL; fi
if [ -z "$ADMIN_PASSWORD" ]; then read -r -s -p "Admin password (not shown): " ADMIN_PASSWORD; echo; fi

echo "Testing $BASE"
echo "Admin login: $ADMIN_EMAIL (the password is never printed)"
echo

# ---------- Setup ----------
echo "== Setup"
LOGIN_BODY=$(ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" node -e 'process.stdout.write(JSON.stringify({email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD}))')
code=$(api "$ADMIN_JAR" POST /auth/login "$LOGIN_BODY")
check "admin signs in (200)" 200 "$code"
if [ "$code" != "200" ]; then
  echo "      The rest of the test needs the admin, so it stops here."
  rm -rf "$TMP"
  exit 1
fi

REG_BODY=$(printf '{"name":"B7 Customer","email":"smokeb7a%s@example.com","phone":"08012345678","password":"%s"}' "$N" "$PASSWORD")
code=$(api "$CUST_JAR" POST /auth/register "$REG_BODY")
check "customer A registers (201)" 201 "$code"
REG_BODY=$(printf '{"name":"B7 Other","email":"smokeb7b%s@example.com","phone":"08012345678","password":"%s"}' "$N" "$PASSWORD")
code=$(api "$OTHER_JAR" POST /auth/register "$REG_BODY")
check "customer B registers (201)" 201 "$code"

code=$(api "$ADMIN_JAR" GET /admin/meals)
CATEGORY_ID=$(grep -o '"categoryId":"[^"]*"' "$TMP/body" | head -1 | cut -d'"' -f4)
if [ -z "$CATEGORY_ID" ]; then echo "FAIL  could not read a category id; the test stops here"; rm -rf "$TMP"; exit 1; fi

MEAL_BODY=$(printf '{"categoryId":"%s","name":"Smoke B7 X %s","description":"A throwaway meal made by the B7 test.","price":1000,"imageUrl":"","isSpicy":false,"isVegetarian":true,"isAvailable":true}' "$CATEGORY_ID" "$N")
code=$(api "$ADMIN_JAR" POST /admin/meals "$MEAL_BODY")
check "the admin creates meal X priced 1000 (201)" 201 "$code"
MEAL_X=$(first_id)
EXTRA_BODY=$(printf '{"name":"Smoke B7 Extra","price":200,"isAvailable":true}')
code=$(api "$ADMIN_JAR" POST "/admin/meals/$MEAL_X/add-ons" "$EXTRA_BODY")
check "the admin adds an extra priced 200 to X (201)" 201 "$code"
ADDON_X=$(second_id)
MEAL_BODY=$(printf '{"categoryId":"%s","name":"Smoke B7 Y %s","description":"A second throwaway meal.","price":500,"imageUrl":"","isSpicy":false,"isVegetarian":false,"isAvailable":true}' "$CATEGORY_ID" "$N")
code=$(api "$ADMIN_JAR" POST /admin/meals "$MEAL_BODY")
check "the admin creates meal Y priced 500 (201)" 201 "$code"
MEAL_Y=$(first_id)
if [ -z "$MEAL_X" ] || [ -z "$ADDON_X" ] || [ -z "$MEAL_Y" ]; then echo "FAIL  could not read the new ids; the test stops here"; rm -rf "$TMP"; exit 1; fi

# ---------- Loyalty ----------
echo
echo "== Loyalty: reading the points"
check "a visitor reading loyalty is 401" 401 "$(api "" GET /loyalty)"
code=$(api "$CUST_JAR" GET /loyalty)
check "a new customer reads their loyalty (200)" 200 "$code"
contains "balance is 0" '"balance":0'
contains "nothing is on the way" '"pending":0'
contains "the history is empty" '"entries":\[\]'
header_has "the answer is marked no-store (never cached)" 'cache-control: no-store'

BODY=$(big_order_body "DEMO-B7A$N")
code=$(api "$CUST_JAR" POST /orders "$BODY")
check "order 1 placed: (1000+200) x 2 + 500 = 2900 (201)" 201 "$code"
NO_1=$(number_in_body orderNumber)
header_has "the orders answers are marked no-store too" 'cache-control: no-store'
code=$(api "$CUST_JAR" GET /loyalty)
check "loyalty is readable again (200)" 200 "$code"
contains "balance is still 0" '"balance":0'
contains "14 points are on the way (2900 / 200, rounded down)" '"pending":14'
contains "from 1 order" '"pendingOrders":1'

BODY=$(status_body PREPARING)
check "admin: order 1 to PREPARING (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_1/status" "$BODY")"
BODY=$(status_body READY_FOR_PICKUP)
check "admin: order 1 to READY_FOR_PICKUP (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_1/status" "$BODY")"
BODY=$(status_body COMPLETED)
check "admin: order 1 to COMPLETED (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_1/status" "$BODY")"

code=$(api "$CUST_JAR" GET /loyalty)
check "loyalty after completion (200)" 200 "$code"
contains "balance is now 14" '"balance":14'
contains "nothing is on the way any more" '"pending":0'
contains "1 completed order" '"completedOrders":1'
contains "the history has one EARN line" '"type":"EARN"'
contains "...worth 14 points" '"points":14'
contains "...for order $NO_1" "\"orderNumber\":$NO_1"
contains "the paging information says 1 entry in total" '"total":1}'
check "page size 51 is refused (400)" 400 "$(api "$CUST_JAR" GET "/loyalty?pageSize=51")"
check "page 0 is refused (400)" 400 "$(api "$CUST_JAR" GET "/loyalty?page=0")"

code=$(api "$OTHER_JAR" GET /loyalty)
check "customer B reads their own loyalty (200)" 200 "$code"
contains "B has 0 points: A's points are invisible to B" '"balance":0'
contains "B's history is empty" '"entries":\[\]'
POINTS_BODY='{"points":1000}'
check "there is no way to add points: POST /loyalty is 404" 404 "$(api "$CUST_JAR" POST /loyalty "$POINTS_BODY")"
check "...and neither is PATCH /loyalty (404)" 404 "$(api "$CUST_JAR" PATCH /loyalty "$POINTS_BODY")"

# ---------- Dashboard ----------
echo
echo "== Dashboard"
check "a visitor reading the dashboard is 401" 401 "$(api "" GET /admin/dashboard)"
check "a customer reading the dashboard is 403" 403 "$(api "$CUST_JAR" GET /admin/dashboard)"
code=$(api "$ADMIN_JAR" GET /admin/dashboard)
check "the admin reads the dashboard (200)" 200 "$code"
contains "it has the order counts per status" '"statusCounts":{'
contains "...including COMPLETED" '"COMPLETED":'
contains "it has today's orders" '"ordersToday":'
contains "it has today's sales" '"salesToday":'
contains "it has the sold-out meals list" '"soldOutMeals":\['
contains "it has the five newest orders" '"recentOrders":\['
lacks "customers' emails are not in it" '"email"'
lacks "customer ids are not in it" '"userId"'
header_has "the dashboard is marked no-store" 'cache-control: no-store'
ORDERS_0=$(number_in_body ordersToday)
SALES_0=$(number_in_body salesToday)
WAITING_0=$(number_in_body waiting)
CANCELLED_0=$(grep -o '"CANCELLED":[0-9]*' "$TMP/body" | head -1 | cut -d: -f2)
HIDDEN_0=$(number_in_body hiddenCount)
check "today's orders include the one we just placed" "yes" "$([ "$ORDERS_0" -ge 1 ] && echo yes || echo no)"
check "today's sales include its 2900" "yes" "$([ "${SALES_0%.*}" -ge 2900 ] && echo yes || echo no)"
check "at most five recent orders are listed" "yes" "$([ "$(grep -o '"orderNumber"' "$TMP/body" | wc -l | tr -d ' ')" -le 5 ] && echo yes || echo no)"

BODY=$(small_order_body "DEMO-B7B$N")
code=$(api "$CUST_JAR" POST /orders "$BODY")
check "order 2 placed: 2 x 500 = 1000 (201)" 201 "$code"
NO_2=$(number_in_body orderNumber)
code=$(api "$ADMIN_JAR" GET /admin/dashboard)
check "the dashboard again (200)" 200 "$code"
check "one more order today" "$((ORDERS_0 + 1))" "$(number_in_body ordersToday)"
check "sales rose by exactly 1000" "$(( ${SALES_0%.*} + 1000 ))" "$(number_in_body salesToday | cut -d. -f1)"
check "one more order is waiting" "$((WAITING_0 + 1))" "$(number_in_body waiting)"
check "the newest order is listed first" "$NO_2" "$(grep -o '"orderNumber":[0-9]*' "$TMP/body" | head -1 | cut -d: -f2)"

BODY=$(cancel_body "Cancelled by the B7 test")
check "admin: cancel order 2 (200)" 200 "$(api "$ADMIN_JAR" POST "/admin/orders/$NO_2/cancel" "$BODY")"
code=$(api "$ADMIN_JAR" GET /admin/dashboard)
check "the dashboard once more (200)" 200 "$code"
check "the cancelled order still counts as an order today" "$((ORDERS_0 + 1))" "$(number_in_body ordersToday)"
check "...but its 1000 is taken out of the sales" "${SALES_0%.*}" "$(number_in_body salesToday | cut -d. -f1)"
check "...and it is no longer waiting" "$WAITING_0" "$(number_in_body waiting)"
check "...and it is counted as cancelled" "$((CANCELLED_0 + 1))" "$(grep -o '"CANCELLED":[0-9]*' "$TMP/body" | head -1 | cut -d: -f2)"

# ---------- Reorder ----------
echo
echo "== Reorder: the plan"
check "a visitor asking for a reorder plan is 401" 401 "$(api "" GET "/orders/$NO_1/reorder")"
code=$(api "$CUST_JAR" GET "/orders/$NO_1/reorder")
check "the owner gets the plan (200)" 200 "$code"
check "both meals can go back in the cart" 2 "$(grep -o '"mealId"' "$TMP/body" | wc -l | tr -d ' ')"
contains "nothing skipped" '"skipped":\[\]'
contains "nothing adjusted" '"adjustments":\[\]'
contains "prices have not changed" '"pricesChanged":false'
contains "the extra comes with meal X" '"name":"Smoke B7 Extra"'
code=$(api "$CUST_JAR" GET /orders)
contains "asking for a plan placed no new order (customer A has 2 orders)" '"total":2}'

check "customer B asking for A's reorder plan is 404" 404 "$(api "$OTHER_JAR" GET "/orders/$NO_1/reorder")"
check "an order that does not exist is 404" 404 "$(api "$CUST_JAR" GET /orders/999999999/reorder)"
check "a badly shaped order number is 400" 400 "$(api "$CUST_JAR" GET /orders/abc/reorder)"

echo
echo "== Reorder: the menu changes under the old order"
PRICE_BODY='{"price":1500}'
check "admin: meal X now costs 1500 (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_X" "$PRICE_BODY")"
code=$(api "$CUST_JAR" GET "/orders/$NO_1/reorder")
check "the plan after a price change (200)" 200 "$code"
contains "it shows TODAY's price 1500" '"unitPrice":1500'
contains "it says prices changed" '"pricesChanged":true'
code=$(api "$CUST_JAR" GET "/orders/$NO_1")
contains "but the OLD order still says 1000" '"unitPrice":1000'

EXTRA_OFF='{"isAvailable":false}'
check "admin: switch the extra off (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/add-ons/$ADDON_X" "$EXTRA_OFF")"
code=$(api "$CUST_JAR" GET "/orders/$NO_1/reorder")
check "the plan after the extra is off (200)" 200 "$code"
contains "it explains the extra was left out" 'no longer available, so it was left out'
contains "meal X goes back without extras" '"addOns":\[\]'

SOLD_OUT='{"isAvailable":false}'
check "admin: meal Y is sold out (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_Y" "$SOLD_OUT")"
code=$(api "$CUST_JAR" GET "/orders/$NO_1/reorder")
check "the plan after Y is sold out (200)" 200 "$code"
contains "Y is skipped" '"reason":"Sold out right now"'
check "only meal X remains" 1 "$(grep -o '"mealId"' "$TMP/body" | wc -l | tr -d ' ')"
code=$(api "$ADMIN_JAR" GET /admin/dashboard)
contains "the dashboard lists Y as sold out" "Smoke B7 Y $N"

HIDE_BODY='{"isHidden":true}'
check "admin: hide meal X (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_X/visibility" "$HIDE_BODY")"
code=$(api "$CUST_JAR" GET "/orders/$NO_1/reorder")
check "the plan after X is hidden (200)" 200 "$code"
contains "X is skipped as no longer on the menu" '"reason":"No longer on the menu"'
check "nothing can go back in the cart" 0 "$(grep -o '"mealId"' "$TMP/body" | wc -l | tr -d ' ')"
code=$(api "$ADMIN_JAR" GET /admin/dashboard)
check "the dashboard counts one more hidden meal" "$((HIDDEN_0 + 1))" "$(number_in_body hiddenCount)"

# ---------- Tidy ----------
echo
VIS_BODY='{"isHidden":true}'
check "tidy: hide meal Y (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_Y/visibility" "$VIS_BODY")"

rm -rf "$TMP"
echo
echo "Result: $PASS passed, $FAIL failed"
echo "(The throwaway customers smokeb7a$N and smokeb7b$N @example.com, their orders and the two hidden meals remain; see the cleanup SQL in the guide.)"
[ "$FAIL" -eq 0 ]
