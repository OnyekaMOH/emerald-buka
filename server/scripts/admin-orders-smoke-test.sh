#!/usr/bin/env bash
# Smoke test for B6 (the restaurant side of orders and the loyalty points).
# Run it while the server is running, from the project root:
#   bash server/scripts/admin-orders-smoke-test.sh
#
# It creates ONE throwaway meal, ONE throwaway customer and five orders, and walks them through the
# statuses as the admin. The admin email and password are read from server/.env (ADMIN_SEED_EMAIL and
# ADMIN_SEED_PASSWORD) and are never printed. The cleanup SQL is in the guide.
# Run it ONCE per 15 minutes (it signs in several times and places five orders).
#
# Written for the old bash 3.2 on macOS: every JSON body is built into a variable first, never
# written with escaped quotes inside $( ).

BASE="${BASE:-http://localhost:4000/api/v1}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TMP="$(mktemp -d)"
ADMIN_JAR="$TMP/admin.txt"
CUST_JAR="$TMP/customer.txt"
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

# api JAR METHOD PATH [BODY]  -> prints the HTTP status; the answer is saved in $TMP/body
api() {
  local jar="$1" method="$2" path="$3" body="${4:-}"
  if [ -n "$jar" ] && [ -n "$body" ]; then
    curl -s -o "$TMP/body" -w '%{http_code}' -X "$method" "$BASE$path" -H "$JSON" -H "$CSRF" -b "$jar" -c "$jar" --data-binary "$body"
  elif [ -n "$jar" ]; then
    curl -s -o "$TMP/body" -w '%{http_code}' -X "$method" "$BASE$path" -H "$CSRF" -b "$jar" -c "$jar"
  else
    curl -s -o "$TMP/body" -w '%{http_code}' -X "$method" "$BASE$path" -H "$CSRF"
  fi
}
first_id() { grep -o '"id":"[^"]*"' "$TMP/body" | head -1 | cut -d'"' -f4; }
number_in_body() { grep -o "\"$1\":[0-9]*" "$TMP/body" | head -1 | cut -d: -f2; }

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

# order_body FULFILLMENT REFERENCE -> a customer's order for 2 of the throwaway meal
order_body() {
  local extra=''
  if [ "$1" = "DELIVERY" ]; then extra=',"deliveryAddress":"12 Smoke Street, Test Area"'; fi
  printf '{"fulfillment":"%s","items":[{"mealId":"%s","quantity":2,"addOnIds":[]}],"contactPhone":"08012345678","paymentReference":"%s"%s}' "$1" "$MEAL_ID" "$2" "$extra"
}
# status_body STATUS and cancel_body REASON
status_body() { printf '{"status":"%s"}' "$1"; }
cancel_body() { printf '{"reason":"%s"}' "$1"; }

# my_points -> the customer's loyalty points right now (read from /auth/me)
my_points() {
  api "$CUST_JAR" GET /auth/me > /dev/null
  grep -o '"loyaltyPoints":[0-9]*' "$TMP/body" | head -1 | cut -d: -f2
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

REG_BODY=$(printf '{"name":"B6 Customer","email":"smokeB6%s@example.com","phone":"08012345678","password":"%s"}' "$N" "$PASSWORD")
code=$(api "$CUST_JAR" POST /auth/register "$REG_BODY")
check "a throwaway customer registers (201)" 201 "$code"

code=$(api "$ADMIN_JAR" GET /admin/meals)
CATEGORY_ID=$(grep -o '"categoryId":"[^"]*"' "$TMP/body" | head -1 | cut -d'"' -f4)
if [ -z "$CATEGORY_ID" ]; then echo "FAIL  could not read a category id; the test stops here"; rm -rf "$TMP"; exit 1; fi
MEAL_BODY=$(printf '{"categoryId":"%s","name":"Smoke Admin Orders %s","description":"A throwaway meal made by the admin orders test.","price":1000,"imageUrl":"","isSpicy":false,"isVegetarian":true,"isAvailable":true}' "$CATEGORY_ID" "$N")
code=$(api "$ADMIN_JAR" POST /admin/meals "$MEAL_BODY")
check "the admin creates a throwaway meal priced 1000 (201)" 201 "$code"
MEAL_ID=$(first_id)
if [ -z "$MEAL_ID" ]; then echo "FAIL  could not read the new meal id; the test stops here"; rm -rf "$TMP"; exit 1; fi

# Five orders of 2 x 1000 = subtotal 2000, so every completed order earns 10 points (2000 / 200)
BODY=$(order_body PICKUP "DEMO-B6A$N")
code=$(api "$CUST_JAR" POST /orders "$BODY")
check "order A (pickup) placed (201)" 201 "$code"
NO_A=$(number_in_body orderNumber)
BODY=$(order_body DELIVERY "DEMO-B6B$N")
code=$(api "$CUST_JAR" POST /orders "$BODY")
check "order B (delivery) placed (201)" 201 "$code"
NO_B=$(number_in_body orderNumber)
BODY=$(order_body PICKUP "DEMO-B6C$N")
code=$(api "$CUST_JAR" POST /orders "$BODY")
check "order C (pickup, to be cancelled) placed (201)" 201 "$code"
NO_C=$(number_in_body orderNumber)
BODY=$(order_body PICKUP "DEMO-B6D$N")
code=$(api "$CUST_JAR" POST /orders "$BODY")
check "order D (pickup, cancel too late) placed (201)" 201 "$code"
NO_D=$(number_in_body orderNumber)
BODY=$(order_body PICKUP "DEMO-B6E$N")
code=$(api "$CUST_JAR" POST /orders "$BODY")
check "order E (pickup, double click at the end) placed (201)" 201 "$code"
NO_E=$(number_in_body orderNumber)
check "the customer has no points yet" 0 "$(my_points)"

# ---------- Who may use the admin orders ----------
echo
echo "== Who may use the admin order endpoints"
check "a visitor listing admin orders is 401" 401 "$(api "" GET /admin/orders)"
check "a customer listing admin orders is 403" 403 "$(api "$CUST_JAR" GET /admin/orders)"
BODY=$(status_body PREPARING)
check "a customer changing a status is 403" 403 "$(api "$CUST_JAR" PATCH "/admin/orders/$NO_A/status" "$BODY")"
BODY=$(cancel_body "I want to cancel my own order")
check "a customer cancelling is 403" 403 "$(api "$CUST_JAR" POST "/admin/orders/$NO_A/cancel" "$BODY")"
BODY=$(status_body PREPARING)
code=$(curl -s -o "$TMP/body" -w '%{http_code}' -X PATCH "$BASE/admin/orders/$NO_A/status" -H "$JSON" -b "$ADMIN_JAR" --data-binary "$BODY")
check "an admin request without the CSRF header is 403" 403 "$code"

# ---------- Listing ----------
echo
echo "== Listing orders"
code=$(api "$ADMIN_JAR" GET "/admin/orders?pageSize=50")
check "the admin lists orders (200)" 200 "$code"
contains "the customer's name is shown" '"name":"B6 Customer"'
contains "the customer's phone is shown" '"phone":"08012345678"'
lacks "the customer's email is NOT shown" '"email"'
lacks "no customer id or password data is shown" '"userId"'
lacks "who changed a status is not shown" 'changedById'
check "pageSize 51 is refused (400)" 400 "$(api "$ADMIN_JAR" GET "/admin/orders?pageSize=51")"
check "an unknown status filter is refused (400)" 400 "$(api "$ADMIN_JAR" GET "/admin/orders?status=SHIPPED")"
code=$(api "$ADMIN_JAR" GET "/admin/orders?status=RECEIVED&pageSize=50")
check "filtering by status works (200)" 200 "$code"
contains "...and shows a RECEIVED order" '"status":"RECEIVED"'
lacks "...and no COMPLETED order" '"status":"COMPLETED"'
code=$(api "$ADMIN_JAR" GET "/admin/orders?fulfillment=DELIVERY&pageSize=50")
check "filtering by delivery works (200)" 200 "$code"
lacks "...and no pickup order" '"fulfillment":"PICKUP"'
code=$(api "$ADMIN_JAR" GET "/admin/orders/$NO_A")
check "the admin opens one order (200)" 200 "$code"
contains "...with the customer" '"customer":{'
check "an order number that does not exist is 404" 404 "$(api "$ADMIN_JAR" GET /admin/orders/999999999)"
check "a badly shaped order number is 400" 400 "$(api "$ADMIN_JAR" GET /admin/orders/abc)"

# ---------- A pickup order, step by step ----------
echo
echo "== Pickup order A: only the allowed steps"
BODY=$(status_body COMPLETED)
code=$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_A/status" "$BODY")
check "RECEIVED straight to COMPLETED is refused (409)" 409 "$code"
contains "...with the INVALID_STATUS_CHANGE code" "INVALID_STATUS_CHANGE"
BODY=$(status_body READY_FOR_PICKUP)
check "RECEIVED straight to READY_FOR_PICKUP is refused (409)" 409 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_A/status" "$BODY")"
BODY=$(status_body SHIPPED)
check "an unknown status is refused (400)" 400 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_A/status" "$BODY")"
BODY=$(status_body CANCELLED)
check "CANCELLED through the status endpoint is refused (400)" 400 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_A/status" "$BODY")"
BODY='{"status":"PREPARING","total":1}'
check "an extra field in the body is refused (400)" 400 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_A/status" "$BODY")"
check "an empty body is refused (400)" 400 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_A/status" '{}')"

BODY=$(status_body PREPARING)
code=$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_A/status" "$BODY")
check "RECEIVED to PREPARING works (200)" 200 "$code"
contains "...and the order now says PREPARING" '"status":"PREPARING"'
BODY=$(status_body OUT_FOR_DELIVERY)
check "a PICKUP order cannot go out for delivery (409)" 409 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_A/status" "$BODY")"
BODY=$(status_body READY_FOR_PICKUP)
check "PREPARING to READY_FOR_PICKUP works (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_A/status" "$BODY")"
check "no points yet: they come only at COMPLETED" 0 "$(my_points)"
BODY=$(status_body COMPLETED)
code=$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_A/status" "$BODY")
check "READY_FOR_PICKUP to COMPLETED works (200)" 200 "$code"
contains "...the order says COMPLETED" '"status":"COMPLETED"'
contains "...with its 10 points recorded" '"pointsEarned":10'
contains "...and the history shows the last step" '"fromStatus":"READY_FOR_PICKUP"'
check "the customer now has 10 points" 10 "$(my_points)"
BODY=$(status_body PREPARING)
check "a COMPLETED order cannot move again (409)" 409 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_A/status" "$BODY")"
BODY=$(cancel_body "Trying to cancel a finished order")
check "a COMPLETED order cannot be cancelled (409)" 409 "$(api "$ADMIN_JAR" POST "/admin/orders/$NO_A/cancel" "$BODY")"
check "still 10 points (nothing was credited twice)" 10 "$(my_points)"
code=$(api "$CUST_JAR" GET "/orders/$NO_A")
check "the customer sees the new status on their own order (200)" 200 "$code"
contains "...COMPLETED" '"status":"COMPLETED"'

# ---------- A delivery order ----------
echo
echo "== Delivery order B"
BODY=$(status_body PREPARING)
check "B: RECEIVED to PREPARING (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_B/status" "$BODY")"
BODY=$(status_body READY_FOR_PICKUP)
check "B: a DELIVERY order cannot be 'ready for pickup' (409)" 409 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_B/status" "$BODY")"
BODY=$(status_body OUT_FOR_DELIVERY)
check "B: PREPARING to OUT_FOR_DELIVERY (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_B/status" "$BODY")"
BODY=$(status_body COMPLETED)
check "B: OUT_FOR_DELIVERY to COMPLETED (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_B/status" "$BODY")"
check "the customer has 20 points: the 2000 delivery fee earned nothing" 20 "$(my_points)"

# ---------- Cancelling ----------
echo
echo "== Cancelling order C"
check "cancelling without a body is refused (400)" 400 "$(api "$ADMIN_JAR" POST "/admin/orders/$NO_C/cancel" '{}')"
BODY=$(cancel_body "no")
check "a reason that is too short is refused (400)" 400 "$(api "$ADMIN_JAR" POST "/admin/orders/$NO_C/cancel" "$BODY")"
BODY='{"reason":"Customer asked us to cancel","status":"COMPLETED"}'
check "an extra field is refused (400)" 400 "$(api "$ADMIN_JAR" POST "/admin/orders/$NO_C/cancel" "$BODY")"
BODY=$(cancel_body "Customer asked us to cancel")
code=$(api "$ADMIN_JAR" POST "/admin/orders/$NO_C/cancel" "$BODY")
check "cancelling a RECEIVED order works (200)" 200 "$code"
contains "...it says CANCELLED" '"status":"CANCELLED"'
contains "...and keeps the reason" '"cancelReason":"Customer asked us to cancel"'
contains "...and earns nothing" '"pointsEarned":0'
check "cancelling it again is refused (409)" 409 "$(api "$ADMIN_JAR" POST "/admin/orders/$NO_C/cancel" "$BODY")"
BODY=$(status_body PREPARING)
check "a CANCELLED order cannot move on (409)" 409 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_C/status" "$BODY")"
check "a cancelled order gave no points (still 20)" 20 "$(my_points)"

echo
echo "== Order D: too late to cancel"
BODY=$(status_body PREPARING)
check "D: RECEIVED to PREPARING (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_D/status" "$BODY")"
BODY=$(cancel_body "Changed our mind about this order")
code=$(api "$ADMIN_JAR" POST "/admin/orders/$NO_D/cancel" "$BODY")
check "D: cancelling after it started is refused (409)" 409 "$code"
contains "...saying it is only possible while Received" "only be cancelled while it is still Received"

# ---------- The double click ----------
echo
echo "== Order E: two COMPLETED clicks at the very same moment"
BODY=$(status_body PREPARING)
check "E: to PREPARING (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_E/status" "$BODY")"
BODY=$(status_body READY_FOR_PICKUP)
check "E: to READY_FOR_PICKUP (200)" 200 "$(api "$ADMIN_JAR" PATCH "/admin/orders/$NO_E/status" "$BODY")"
RACE_BODY=$(status_body COMPLETED)
curl -s -o /dev/null -w '%{http_code}\n' -X PATCH "$BASE/admin/orders/$NO_E/status" -H "$JSON" -H "$CSRF" -b "$ADMIN_JAR" --data-binary "$RACE_BODY" > "$TMP/race1" &
curl -s -o /dev/null -w '%{http_code}\n' -X PATCH "$BASE/admin/orders/$NO_E/status" -H "$JSON" -H "$CSRF" -b "$ADMIN_JAR" --data-binary "$RACE_BODY" > "$TMP/race2" &
wait
RESULT=$(printf '%s\n%s\n' "$(cat "$TMP/race1")" "$(cat "$TMP/race2")" | sort | tr '\n' ' ')
check "exactly one of the two clicks wins (200) and the other is refused (409)" "200 409 " "$RESULT"
check "the points were credited ONCE: 30, not 40" 30 "$(my_points)"

# ---------- Tidy ----------
echo
VIS_BODY='{"isHidden":true}'
code=$(api "$ADMIN_JAR" PATCH "/admin/meals/$MEAL_ID/visibility" "$VIS_BODY")
check "tidy: hide the throwaway meal (200)" 200 "$code"

rm -rf "$TMP"
echo
echo "Result: $PASS passed, $FAIL failed"
echo "(The throwaway customer smokeB6${N}@example.com, its five orders and the hidden meal remain; see the cleanup SQL in the guide.)"
[ "$FAIL" -eq 0 ]
