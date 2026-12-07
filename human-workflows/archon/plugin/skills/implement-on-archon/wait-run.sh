#!/bin/bash
# Waits on one Archon run in the background without model time.
#
# Usage: wait-run.sh <run-id> <launch-checkout> [--out FILE] [--max-hours N]
#        [--stall-minutes N] [--answer --pause ID] [--continuation-since EPOCH] [--quiet-continuation]
# Exit 0 with STOPPED or ANSWERED, 1 after repeated read errors, 2 at the time limit.

set -u

run_id=${1:?run id}
cwd=${2:?launch checkout}
shift 2
out=""
max_hours=24
# Give Archon's two stall messages time to reach the agent.
stall_minutes=65
answer_mode=false
pause=""
quiet_continuation=false
continuation_since=0
while [ $# -gt 0 ]; do
  case $1 in
    --out) out=$2; shift 2 ;;
    --max-hours) max_hours=$2; shift 2 ;;
    --stall-minutes) stall_minutes=$2; shift 2 ;;
    --answer) answer_mode=true; shift ;;
    --pause) pause=$2; shift 2 ;;
    --continuation-since)
      case ${2:-} in '' | *[!0-9]*) echo '--continuation-since needs a Unix timestamp' >&2; exit 64 ;; esac
      continuation_since=$((10#$2)); shift 2 ;;
    --quiet-continuation) quiet_continuation=true; shift ;;
    *) echo "unknown option: $1" >&2; exit 64 ;;
  esac
done
if "$answer_mode" && [ -z "$pause" ]; then
  echo '--answer needs --pause ID' >&2
  exit 64
fi

archon=$(command -v archon) || { echo "archon not found on PATH" >&2; exit 1; }
jq=$(command -v jq) || { echo "jq not found on PATH" >&2; exit 1; }
[ -n "$out" ] || out=${TMPDIR:-/tmp}/archon-run-$run_id.json
wait_out=${out%.json}-wait.json

tmp=$(mktemp -d) || exit 1
trap 'rm -rf "$tmp"' EXIT
log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }

failures=0
fail_once() {
  failures=$((failures + 1))
  log "$1 ($failures in a row): $(tail -n 3 "$2" | tr '\n' ' ')"
  if [ "$failures" -ge 3 ]; then
    log "STOPPED wait-failed: run $run_id could not be read three times in a row"
    exit 1
  fi
  sleep 60
}

# Match Archon's occurrence ID, including its fallback for an old attention wait.
occurrence='.metadata.wait | .pauseId // (
  if .nodeId == null then ""
  elif .owner == "loop_group" then "legacy:" + .nodeId + "." + .bodyWaitId
  else "legacy:" + .nodeId end
)'

finish() {
  log "$*"
  "$jq" -r --arg occurrence "$("$jq" -r "$occurrence" "$out")" '"run: \(.id)",
          "workflow: \(.workflow_name // "unknown")",
          "status: \(.status // "unknown")",
          "outcome: \(.completed_outcome // .outcome // "none")",
          "reason: \(.reason // "")",
          "artifacts: \(.terminal_record.artifacts.root // "unknown")",
          "pause: \($occurrence)",
          "wait message: \(.metadata.wait.message // "" | tojson)"' "$out"
  if [ -f "$tmp/wait.json" ]; then
    "$jq" -r 'select(.attention != null) | "attention: \(.attention | tojson)"' "$wait_out"
    echo "last wait result: $wait_out"
  fi
  echo "run record: $out"
  exit 0
}

read_run() {
  if ! "$archon" workflow get "$run_id" --cwd "$cwd" --json >"$tmp/get.json" 2>"$tmp/get.err" ||
    ! status=$("$jq" -er '.status | strings' "$tmp/get.json" 2>>"$tmp/get.err"); then
    fail_once "get failed" "$tmp/get.err"
    return 1
  fi
  cp "$tmp/get.json" "$out"
}

answer_kind() {
  if ! "$archon" workflow runs --item-of "$run_id" --json >"$tmp/item.json" 2>"$tmp/item.err"; then
    if "$jq" -e '.error == "not_found"' "$tmp/item.json" >/dev/null 2>&1; then
      echo unknown
      return
    fi
    return 1
  fi
  "$jq" -r --arg run "$run_id" --arg pause "$pause" '
    [.answers[] | select(.kind == "attention" and .runId == $run and .occurrence == $pause)]
    | sort_by(.at) | last | .answer.text
    | if . == null then "unknown"
      else
        . as $text | ((try (fromjson | objects | .action) catch null) // "") as $action
        | if $action == "merge" or ($text | gsub("^\\s+|\\s+$"; "") | ascii_downcase) == "merge" then "merge"
          elif $action == "feedback" then "feedback"
          else "note" end
      end' "$tmp/item.json" 2>>"$tmp/item.err"
}

poll_answer() {
  current=$("$jq" -r "$occurrence" "$out")
  case $status in
    paused)
      if ! "$jq" -e --arg current "$current" --arg pause "$pause" '
        ($current != "" and $current != $pause) or
        ($current == $pause and .metadata.wait.answeredAt != null)' "$out" >/dev/null; then
        failures=0
        sleep 60
        return
      fi ;;
    pending | running | completed | failed | cancelled) ;;
    *) finish "STOPPED unknown status '$status'" ;;
  esac
  if ! answer=$(answer_kind); then
    fail_once "item answer read failed" "$tmp/item.err"
    return
  fi
  if [ "$answer" = unknown ] && [[ "$status" = failed || "$status" = cancelled ]]; then
    finish "STOPPED $status"
  fi
  finish "ANSWERED $answer"
}

answered_at() {
  "$jq" -r 'if .status == "paused" then .metadata.wait.answeredAt // empty else empty end' "$out"
}

wait_for_continuation() {
  answered_seconds=$("$jq" -nr --arg at "$1" '$at | sub("\\.[0-9]+Z$"; "Z") | fromdateiso8601')
  if [ -n "$answered_seconds" ] && [ "$continuation_since" -gt "$answered_seconds" ]; then
    answered_seconds=$continuation_since
  fi
  if ! "$quiet_continuation" && [ -n "$answered_seconds" ] && [ "$(date +%s)" -ge "$((answered_seconds + 600))" ]; then
    finish "STOPPED not-continued"
  fi
  failures=0
  sleep 60
}

poll_run() {
  answered=$(answered_at)
  if [ -n "$answered" ]; then
    wait_for_continuation "$answered"
    return
  fi

  "$archon" workflow wait "$run_id" --cwd "$cwd" --json --timeout "$window" >"$tmp/wait.json" 2>"$tmp/wait.err"
  rc=$?
  if [ "$rc" -ne 0 ] && [ "$rc" -ne 3 ]; then
    fail_once "wait failed (exit $rc)" "$tmp/wait.err"
    return
  fi
  cp "$tmp/wait.json" "$wait_out"
  read_run || return
  failures=0
  answered=$(answered_at)
  if [ -n "$answered" ]; then
    wait_for_continuation "$answered"
    return
  fi
  result=$("$jq" -r '.result // ""' "$wait_out")
  kind=$("$jq" -r '.attention.kind // ""' "$wait_out")
  case $status in
    completed | failed | cancelled)
      finish "STOPPED $status" ;;
    pending | running)
      [ "$result" = owner_lost ] && finish "STOPPED owner_lost: the run's process is gone but its status is still $status"
      if [ "$kind" = stalled_tool_calls ]; then
        stalled_ms=$("$jq" '[.attention.calls[]?.stalledForMs // 0] | max // 0' "$wait_out")
        if [ "$stalled_ms" -ge $((stall_minutes * 60000)) ]; then
          finish "STOPPED stalled: a tool call has been silent for $((stalled_ms / 60000)) minutes"
        fi
      fi
      # Active attention can make workflow wait return immediately.
      [ "$rc" -eq 0 ] && sleep 60
      ;;
    paused)
      if [ "$kind" = usage_limit ]; then
        sleep 300
      else
        finish "STOPPED paused${kind:+ ($kind)}: the run is waiting for an answer"
      fi
      ;;
    *)
      finish "STOPPED unknown status '$status'" ;;
  esac
}

deadline=$(($(date +%s) + max_hours * 3600))
log "watching run $run_id from $cwd"
while :; do
  window=$((deadline - $(date +%s)))
  if [ "$window" -le 0 ]; then
    log "TIMEOUT run $run_id is still live after ${max_hours}h"
    exit 2
  fi
  # A pause can be answered between get and wait. Bound that wait so the
  # continuation notice can still arrive on time.
  [ "$window" -gt 60 ] && window=60
  read_run || continue
  if "$answer_mode"; then
    poll_answer
  else
    poll_run
  fi
done
