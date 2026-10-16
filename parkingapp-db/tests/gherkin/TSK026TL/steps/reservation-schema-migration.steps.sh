#!/usr/bin/env bash
# DB static-check step definitions for TSK026TL
# Validates the V3 reservation schema migration SQL using sqlfluff lint/parse.
# Runs from /workspace/parkingapp-db (Taskfile dir: parkingapp-db).
# Fallback tier: no live database — uses sqlfluff lint/parse and filesystem checks.

set -euo pipefail

MIGRATION_FILE="sql/parking-reservations-postgres-db/V3__reservation_schema.sql"
SEED_FILE="seeds/dev/reservation.sql"
RESULTS_DIR="../.gherkin-results/parkingapp-db"
DISPLAY_ID="TSK026TL"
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

# Scenario 1: Migration SQL file exists and passes sqlfluff lint
run_check \
  "Migration SQL file exists and passes sqlfluff lint" \
  "test -f '${MIGRATION_FILE}' && sqlfluff lint --dialect postgres '${MIGRATION_FILE}'"

# Scenario 2: btree_gist extension and reservation_status enum are declared
run_check \
  "btree_gist extension and reservation_status enum are declared" \
  "grep -qiE 'CREATE[[:space:]]+EXTENSION[[:space:]]+IF[[:space:]]+NOT[[:space:]]+EXISTS[[:space:]]+btree_gist' '${MIGRATION_FILE}' && \
   grep -qiE 'CREATE[[:space:]]+TYPE[[:space:]]+reservation_status[[:space:]]+AS[[:space:]]+ENUM' '${MIGRATION_FILE}' && \
   grep -q \"'active'\" '${MIGRATION_FILE}' && \
   grep -q \"'cancelled'\" '${MIGRATION_FILE}'"

# Scenario 3: Exclusion constraint prevents overlapping active reservations via GIST
run_check \
  "Exclusion constraint uses GIST for non-overlapping active reservations" \
  "grep -qiE 'EXCLUDE[[:space:]]+USING[[:space:]]+gist' '${MIGRATION_FILE}' && \
   grep -q 'parking_space_id' '${MIGRATION_FILE}' && \
   grep -qiE 'tstzrange[[:space:]]*\(' '${MIGRATION_FILE}' && \
   grep -qiE \"WHERE[[:space:]]*\([[:space:]]*status[[:space:]]*=[[:space:]]*'active'\" '${MIGRATION_FILE}'"

# Scenario 4: Window check enforces end_time > start_time with no volatile functions
run_check \
  "Window check enforces end_time > start_time without volatile functions" \
  "grep -qiE 'CHECK[[:space:]]*\([^)]*end_time[[:space:]]*>[[:space:]]*start_time' '${MIGRATION_FILE}' && \
   ! grep -iqE '(CHECK|EXCLUDE)[[:space:]]*\([^)]*\b(now\(\)|CURRENT_TIMESTAMP)\b' '${MIGRATION_FILE}'"

# Scenario 5: Seed file is synthetic and uses valid reservation_status values
run_check \
  "Seed file is synthetic and uses valid reservation_status values" \
  "test -f '${SEED_FILE}' && \
   grep -qiE \"'active'|'cancelled'|'pending'|'completed'\" '${SEED_FILE}' && \
   ! grep -iqE 'NOW\(\)|CURRENT_TIMESTAMP' '${SEED_FILE}'"

# Write CTRF and summary (strip trailing comma)
total=$((pass + fail))
ctrf_body="${ctrf_entries%,}"
printf '[%s]\n' "$ctrf_body" > "$RESULTS_DIR/${DISPLAY_ID}.ctrf.json"
printf '{"total":%d,"failed":%d}\n' "$total" "$fail" > "$RESULTS_DIR/${DISPLAY_ID}.summary.json"

echo ""
echo "Results: $pass passed, $fail failed (total $total)"

[ $fail -eq 0 ]
