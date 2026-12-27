#!/bin/bash
# Validate choices against the published round and submit them to its unanswered wait.
set -eu

die() { printf '%s\n' "$*" >&2; exit 1; }
[ "$#" -eq 3 ] || { [ "$#" -eq 4 ] && [ "$4" = --check ]; } ||
  die 'Usage: send-answer.sh <run-id> <launch-checkout> <choices.json> [--check]'

run=$1
cwd=$2
skill_dir=$(cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cat < "$3" > "$tmp/choices.json"

# Slurp to reject empty input and multiple JSON documents before deriving the artifact name.
round=$(jq -ers '
  if length == 1 and (.[0] | type == "object" and
    (.round | type == "number" and . >= 1 and floor == .))
  then .[0].round
  else error("Choices must contain one JSON object with a positive integer round")
  end' < "$tmp/choices.json") || exit 1

archon workflow get "$run" --cwd "$cwd" --json > "$tmp/run.json"
pause=$(jq -er --arg prefix "Review round $round:" '
  select(.status == "paused" and .metadata.wait.answeredAt == null
    and ((.metadata.wait.message // "") | startswith($prefix)))
  | .metadata.wait
  | .pauseId // (
      if .nodeId == null then ""
      elif .owner == "loop_group" then "legacy:" + .nodeId + "." + .bodyWaitId
      else "legacy:" + .nodeId end)
  | strings | select(length > 0)' "$tmp/run.json") ||
  die "Run $run is no longer waiting for an unanswered review round $round."

if ! archon workflow artifacts "$run" "review-page-round-$round.json" --cwd "$cwd" > "$tmp/round.json"; then
  die "Could not read the published data for review round $round."
fi
jq -e --argjson round "$round" '
  .round == $round and (.head | type == "string" and length > 0) and (.merge | type == "boolean")
' "$tmp/round.json" > /dev/null || die "Invalid published data for review round $round."

jq -e --slurpfile page "$tmp/round.json" -f "$skill_dir/review-answer.jq" < "$tmp/choices.json" > "$tmp/answer.json"
if [ "${4:-}" = --check ]; then
  cat "$tmp/answer.json"
else
  jq -n --arg ref "$run:$pause" --slurpfile answer "$tmp/answer.json" \
    '{ref: $ref, text: ($answer[0] | tojson)}' > "$tmp/payload.json"
  archon workflow answer --data-file "$tmp/payload.json" --cwd "$cwd" --json
fi
