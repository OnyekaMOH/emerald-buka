#!/usr/bin/env bash
# Smoke test for B3 (menu, read only). Run it while the server is running:
#   bash server/scripts/menu-smoke-test.sh
# It expects the seeded menu (20 meals, 5 categories). If you changed the menu, run it like this:
#   EXPECTED_MEALS=22 EXPECTED_CATEGORIES=5 bash server/scripts/menu-smoke-test.sh

BASE="${BASE:-http://localhost:4000/api/v1}"
EXPECTED_MEALS="${EXPECTED_MEALS:-20}"
EXPECTED_CATEGORIES="${EXPECTED_CATEGORIES:-5}"
TMP="$(mktemp -d)"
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

# get PATH_AND_QUERY [extra curl args...] -> prints the status; body in $TMP/body, headers in $TMP/headers
get() {
  local path="$1"
  shift
  curl -s -o "$TMP/body" -D "$TMP/headers" -w '%{http_code}' "$BASE$path" "$@"
}

count_in_body() { grep -o "$1" "$TMP/body" | wc -l | tr -d ' '; }
body_has() { grep -qi -- "$1" "$TMP/body"; }

echo "Testing $BASE (no login: the menu is public)"
echo

# --- Categories ---
code=$(get /categories)
check "GET /categories returns 200" 200 "$code"
check "there are $EXPECTED_CATEGORIES categories" "$EXPECTED_CATEGORIES" "$(count_in_body '"slug"')"
FIRST_CATEGORY_ID="$(grep -o '"id":"[^"]*"' "$TMP/body" | head -1 | cut -d'"' -f4)"

# --- Meals, paging ---
code=$(get "/meals?pageSize=50")
check "GET /meals?pageSize=50 returns 200" 200 "$code"
check "all $EXPECTED_MEALS meals are returned" "$EXPECTED_MEALS" "$(count_in_body '"isSpicy"')"
if body_has "\"total\":$EXPECTED_MEALS"; then check "meta says total $EXPECTED_MEALS" ok ok; else check "meta says total $EXPECTED_MEALS" ok "different"; fi

code=$(get "/meals")
check "default paging uses pageSize 20" ok "$(body_has '"pageSize":20' && echo ok || echo different)"

code=$(get "/meals?pageSize=5&page=2")
check "page 2 of 5 returns 200" 200 "$code"
check "page 2 holds 5 meals" 5 "$(count_in_body '"isSpicy"')"
check "meta says page 2" ok "$(body_has '"page":2' && echo ok || echo different)"

code=$(get "/meals?pageSize=51")
check "pageSize 51 is rejected (400)" 400 "$code"
code=$(get "/meals?page=0")
check "page 0 is rejected (400)" 400 "$code"
code=$(get "/meals?spicy=maybe")
check "a bad true/false value is rejected (400)" 400 "$code"

# --- Filters ---
code=$(get "/meals?spicy=true&pageSize=50")
check "spicy filter returns 200" 200 "$code"
check "...only spicy meals come back" 0 "$(count_in_body '"isSpicy":false')"
check "...and there is at least one" ok "$([ "$(count_in_body '"isSpicy":true')" -gt 0 ] && echo ok || echo none)"

code=$(get "/meals?vegetarian=true&pageSize=50")
check "vegetarian filter returns 200" 200 "$code"
check "...only vegetarian meals come back" 0 "$(count_in_body '"isVegetarian":false')"

code=$(get "/meals?q=JOLLOF&pageSize=50")
check "search is case-insensitive (q=JOLLOF)" 200 "$code"
check "...and finds Jollof" ok "$(body_has 'jollof' && echo ok || echo none)"

code=$(get "/meals?q=zzzzzzzz")
check "a search with no match returns 200" 200 "$code"
check "...with an empty list" ok "$(body_has '"data":\[\]' && echo ok || echo different)"

code=$(get "/meals?maxPrice=1")
check "price filter returns 200" 200 "$code"
check "...nothing costs 1 naira or less" ok "$(body_has '"total":0' && echo ok || echo different)"

if [ -n "$FIRST_CATEGORY_ID" ]; then
  code=$(get "/meals?categoryId=$FIRST_CATEGORY_ID&pageSize=50")
  check "category filter returns 200" 200 "$code"
  in_category="$(count_in_body '"isSpicy"')"
  check "...fewer meals than the whole menu, but at least one" ok "$([ "$in_category" -gt 0 ] && [ "$in_category" -lt "$EXPECTED_MEALS" ] && echo ok || echo "$in_category")"
fi

# SQL injection attempt: must be treated as plain text
code=$(get "/meals" --get --data-urlencode "q=' OR 1=1 --")
check "an SQL-injection style search returns 200 (just text)" 200 "$code"
check "...and matches nothing" ok "$(body_has '"total":0' && echo ok || echo different)"

# --- One meal ---
code=$(get "/meals?pageSize=1")
FIRST_SLUG="$(grep -o '"slug":"[^"]*"' "$TMP/body" | head -1 | cut -d'"' -f4)"
code=$(get "/meals/$FIRST_SLUG")
check "GET /meals/<slug> returns 200" 200 "$code"
check "...with its extras (addOns)" ok "$(body_has '"addOns":\[' && echo ok || echo missing)"

code=$(get "/meals/no-such-meal-at-all")
check "an unknown meal returns 404" 404 "$code"
check "...with the MEAL_NOT_FOUND code" ok "$(body_has 'MEAL_NOT_FOUND' && echo ok || echo different)"

code=$(get "/meals/Bad_Slug")
check "a badly shaped address is rejected (400)" 400 "$code"

# --- What must NOT be in the answers ---
code=$(get "/meals?pageSize=50")
leaks=0
for word in archivedAt createdAt updatedAt passwordHash; do
  if body_has "$word"; then leaks=$((leaks + 1)); fi
done
check "no internal fields leak (archivedAt, createdAt, updatedAt)" 0 "$leaks"

# --- Headers and caching ---
if grep -qi '^x-content-type-options: nosniff' "$TMP/headers"; then check "security headers are present (nosniff)" ok ok; else check "security headers are present (nosniff)" ok missing; fi
ETAG="$(grep -i '^etag:' "$TMP/headers" | head -1 | cut -d' ' -f2- | tr -d '\r')"
if [ -n "$ETAG" ]; then
  code=$(get "/meals?pageSize=50" -H "If-None-Match: $ETAG")
  check "asking again with the ETag returns 304 (nothing re-sent)" 304 "$code"
fi

rm -rf "$TMP"
echo
echo "Result: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
