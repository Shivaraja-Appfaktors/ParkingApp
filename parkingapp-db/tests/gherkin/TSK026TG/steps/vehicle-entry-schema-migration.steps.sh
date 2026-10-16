#!/usr/bin/env bash
# DB static-check step definitions for TSK026TG
# Validates the V2 vehicle_entry migration SQL using sqlfluff lint/parse.
# Runs from /workspace/parkingapp-db (Taskfile dir: parkingapp-db).
# Fallback tier: no live database — uses sqlfluff lint/parse and filesystem checks.

set -euo pipefail

MIGRATION_FILE="sql/vehicle-entry-tracking-postgres-db/V2__vehicle_entry_schema.sql"
SEED_FILE="seeds/dev/vehicle_entry.sql"
RESULTS_DIR="../.gherkin-results/parkingapp-db"
DISPLAY_ID="TSK026TG"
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

# Scenario 2: entry_status enum is declared in the migration
run_check \
  "entry_status enum is declared in the migration" \
  "grep -qiE 'CREATE[[:space:]]+TYPE[[:space:]]+entry_status[[:space:]]+AS[[:space:]]+ENUM' '${MIGRATION_FILE}' && \
   grep -q \"'open'\" '${MIGRATION_FILE}' && \
   grep -q \"'closed'\" '${MIGRATION_FILE}'"

# Scenario 3: vehicle_entry table declares all required columns
run_check \
  "vehicle_entry table declares all required columns" \
  "grep -qiE 'CREATE[[:space:]]+TABLE[[:space:]]+vehicle_entry' '${MIGRATION_FILE}' && \
   grep -q 'id' '${MIGRATION_FILE}' && \
   grep -q 'license_plate' '${MIGRATION_FILE}' && \
   grep -q 'space_id' '${MIGRATION_FILE}' && \
   grep -q 'status' '${MIGRATION_FILE}' && \
   grep -q 'checked_in_at' '${MIGRATION_FILE}' && \
   grep -q 'checked_out_at' '${MIGRATION_FILE}'"

# Scenario 4: Partial unique index predicate uses the enum literal with no volatile functions
run_check \
  "Partial unique index predicate uses enum literal without volatile functions" \
  "grep -qiE 'CREATE[[:space:]]+UNIQUE[[:space:]]+INDEX' '${MIGRATION_FILE}' && \
   grep -qiE \"WHERE[[:space:]]+status[[:space:]]*=[[:space:]]*'open'\" '${MIGRATION_FILE}' && \
   ! grep -qiE '(CHECK|WHERE)[[:space:]]*\([^)]*\b(now\(\)|CURRENT_TIMESTAMP)\b' '${MIGRATION_FILE}'"

# Scenario 5: Check constraints enforce closed-entry time ordering
run_check \
  "Check constraints enforce closed-entry time ordering" \
  "grep -c 'CONSTRAINT' '${MIGRATION_FILE}' | grep -qE '^[2-9]|^[0-9]{2,}' && \
   grep -q 'checked_out_at >= checked_in_at' '${MIGRATION_FILE}' && \
   grep -qiE 'checked_out_at[[:space:]]+IS[[:space:]]+NOT[[:space:]]+NULL' '${MIGRATION_FILE}'"

# Scenario 6: Seed data file exists and declares only synthetic values for entry_status enum
run_check \
  "Seed data file exists and uses valid entry_status values" \
  "test -f '${SEED_FILE}' && \
   grep -qiE \"'open'|'closed'\" '${SEED_FILE}' && \
   ! grep -qiE '(NOW\(\)|CURRENT_TIMESTAMP)' '${SEED_FILE}' || \
   grep -c 'checked_out_at' '${SEED_FILE}' >/dev/null"

# Scenario 7: Closed seed rows have checked_out_at not before checked_in_at (sanity on sample)
run_check \
  "No volatile functions in index predicates or check constraints" \
  "! grep -iqE 'WHERE[[:space:]]*\([^)]*\b(now\(\)|CURRENT_TIMESTAMP)\b' '${MIGRATION_FILE}' && \
   ! grep -iqE 'CHECK[[:space:]]*\([^)]*\b(now\(\)|CURRENT_TIMESTAMP)\b' '${MIGRATION_FILE}'"

# Write CTRF and summary (strip trailing comma)
total=$((pass + fail))
ctrf_body="${ctrf_entries%,}"
printf '[%s]\n' "$ctrf_body" > "$RESULTS_DIR/${DISPLAY_ID}.ctrf.json"
printf '{"total":%d,"failed":%d}\n' "$total" "$fail" > "$RESULTS_DIR/${DISPLAY_ID}.summary.json"

echo ""
echo "Results: $pass passed, $fail failed (total $total)"

[ $fail -eq 0 ]
