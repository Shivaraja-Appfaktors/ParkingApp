#!/usr/bin/env bash
# db static-check step definitions for TSK026TB
# Runs from /workspace/parkingapp-db (Taskfile dir: parkingapp-db).
# Fallback tier: no live database — uses sqlfluff lint/parse and filesystem checks.

RESULTS_DIR="../.gherkin-results/parkingapp-db"
DISPLAY_ID="TSK026TB"
mkdir -p "$RESULTS_DIR"

pass=0
fail=0
ctrf_entries=""

run_check() {
  local name="$1"
  local t_start
  t_start=$(date +%s%3N)
  local rc=0
  shift
  bash -c "$*" >/dev/null 2>&1 || rc=$?
  local t_end
  t_end=$(date +%s%3N)
  local dur=$((t_end - t_start))
  local safe_name
  safe_name=$(printf '%s' "$name" | sed 's/"/\\"/g')
  if [ $rc -eq 0 ]; then
    pass=$((pass + 1))
    echo "✅ $name"
    ctrf_entries="${ctrf_entries}{\"name\":\"${safe_name}\",\"status\":\"passed\",\"duration\":${dur}},"
  else
    fail=$((fail + 1))
    echo "❌ $name"
    ctrf_entries="${ctrf_entries}{\"name\":\"${safe_name}\",\"status\":\"failed\",\"duration\":${dur}},"
  fi
}

# Scenario 1: V1 baseline migration SQL passes sqlfluff lint
run_check \
  "V1 baseline migration SQL passes sqlfluff lint" \
  "sqlfluff lint --dialect postgres sql/parking-space-management-postgres-db/V1__baseline.sql"

# Scenario 2: All three bounded-context module subfolders exist under sql/
run_check \
  "Module subfolders exist under sql/" \
  "test -d sql/parking-space-management-postgres-db && \
   test -d sql/vehicle-entry-tracking-postgres-db && \
   test -d sql/parking-reservations-postgres-db"

# Scenario 3: Dockerfile uses a pinned flyway/flyway:10.x.y image and copies sql/
run_check \
  "Dockerfile uses a pinned flyway 10.x image" \
  "grep -qE '^FROM flyway/flyway:10\.[0-9]+\.[0-9]+' Dockerfile && \
   grep -q 'COPY sql/ /flyway/sql/' Dockerfile"

# Scenario 4: No volatile functions (NOW, CURRENT_TIMESTAMP) in constraint/index definitions
run_check \
  "No volatile functions in constraint or index definitions" \
  "! grep -qiE '(CHECK|WHERE)[[:space:]]*\([^)]*\b(now\(\)|CURRENT_TIMESTAMP)\b' \
       sql/parking-space-management-postgres-db/V1__baseline.sql"

# Write CTRF and summary (strip trailing comma)
total=$((pass + fail))
ctrf_body="${ctrf_entries%,}"
printf '[%s]\n' "$ctrf_body" > "$RESULTS_DIR/${DISPLAY_ID}.ctrf.json"
printf '{"total":%d,"failed":%d}\n' "$total" "$fail" > "$RESULTS_DIR/${DISPLAY_ID}.summary.json"

echo ""
echo "Results: $pass passed, $fail failed (total $total)"

[ $fail -eq 0 ]
