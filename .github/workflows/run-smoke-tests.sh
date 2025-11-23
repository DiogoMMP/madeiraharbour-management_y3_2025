#!/usr/bin/env bash
# Simple smoke test runner - customize to match your project's test plan.
# Usage: ./scripts/run-smoke-tests.sh http://localhost:5000/health
set -euo pipefail

URL="${1:-http://localhost:5000/health}"
OUT="./test-results/smoke-results.txt"
mkdir -p "$(dirname "$OUT")"

echo "Running smoke tests against: $URL" > "$OUT"
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$URL" || true)
echo "HTTP status: $HTTP_STATUS" >> "$OUT"

if [ "$HTTP_STATUS" -ge 200 ] && [ "$HTTP_STATUS" -lt 400 ]; then
  echo "SMOKE_TEST: PASS" >> "$OUT"
  exit 0
else
  echo "SMOKE_TEST: FAIL" >> "$OUT"
  exit 2
fi
