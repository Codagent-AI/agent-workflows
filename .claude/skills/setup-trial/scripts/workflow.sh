#!/bin/bash
# The optional trial workflow, shared by trial-claude.sh and trial-codex.sh: after setup, the
# user's own steps, a run of the pack on a small fixture repository, and its cleanup.
# Source it after common.sh.

TRIAL_REPO=${SETUP_TRIAL_REPO:-pacaplan/archon-live-trial}
TRIAL_CHANGE=add-greeting-config
CLONE=/home/dev/${TRIAL_REPO##*/}
# With --workflow-from-ref the workflow runs this checkout of the ref. Setup installs the pack from
# the release tag that matches VERSION, so an installed pack never has a branch's own changes.
PACK_CHECKOUT=/home/dev/agent-workflows
WORKFLOW_HOURS=${SETUP_TRIAL_WORKFLOW_HOURS:-2}
# merge: answer the first review page with merge, wait for the run to end, and revert the merge on
# the fixture's main. review-page: stop at the first review page and close the pull request.
WORKFLOW_END=${SETUP_TRIAL_WORKFLOW_END:-merge}
# The pause a run waits at, as wait-run.sh reads it, including Archon's fallback for an old wait.
OCCURRENCE='.metadata.wait | .pauseId // (
  if .nodeId == null then ""
  elif .owner == "loop_group" then "legacy:" + .nodeId + "." + .bodyWaitId
  else "legacy:" + .nodeId end
)'

# workflow_prepare <container> <provider> <@role=model:effort>...: bind the roles setup left
# unbound, set up git, install Bun and clone the fixture. Sets BRANCH. Fails without push access.
workflow_prepare() {
    local c=$1
    shift
    BRANCH=$c-$(date -u +%Y%m%d-%H%M%S)
    term -i "$c" bash -lic 'bash -s -- "$@"' _ "$TRIAL_REPO" "$@" < "$S/workflow-prepare.sh" || return 1
    [ -z "$PACK_FROM_REF" ] || workflow_clone_pack "$c"
}

# workflow_clone_pack <container>: check out the ref under test for the run to use as its pack.
workflow_clone_pack() {
    docker exec "$1" git clone -q --depth 1 --branch "$REF" https://github.com/Codagent-AI/agent-workflows.git "$PACK_CHECKOUT" 2>&1 || return 1
    echo "pack: checkout of $REF at $(term "$1" git -C "$PACK_CHECKOUT" rev-parse HEAD)"
}

# workflow_prompt: what the user asks the agent for, naming the pack checkout when there is one.
workflow_prompt() {
    echo "Use the codagent-archon:implement-on-archon skill to implement the $TRIAL_CHANGE change on a new branch named $BRANCH starting from main.${PACK_FROM_REF:+ Use the pack checkout at $PACK_CHECKOUT.} Launch the run, tell me its run ID, and stop there: I will watch it myself."
}

# workflow_wait <container> <run> <file> [wait-run.sh options]: wait with the installed skill's
# wait-run.sh until the run ends or waits for an answer, and save its record to <out dir>/<file>.
# Fails with the wait's exit status, and leaves no record when the wait never read the run.
workflow_wait() {
    local c=$1 run=$2 file=$3 wait rc
    shift 3
    wait=$(term "$c" bash -lc 'find ~/.claude/plugins ~/.codex/plugins -path "*/implement-on-archon/wait-run.sh" 2>/dev/null | head -1')
    term "$c" bash -lic "bash '$wait' $run $CLONE --out /tmp/$file --max-hours $WORKFLOW_HOURS $*"
    rc=$?
    term "$c" cat "/tmp/$file" > "$OUT/$file" || { rm -f "$OUT/$file"; return 1; }
    return $rc
}

# workflow_finish <container>: wait for the run on the fixture's change to stop, save its record,
# pull request and review page, take it through a merge unless WORKFLOW_END says otherwise, then
# stop the run if it has not ended, close the pull request if it is still open and delete the branch.
workflow_finish() {
    local c=$1 run status message page code pr acceptance answered=''
    run=$(term "$c" bash -lc "archon workflow runs --item $TRIAL_CHANGE --cwd $CLONE --json" |
        jq -r '.runs // [] | sort_by(.startedAt) | last | .id // empty')
    if [ -z "$run" ]; then
        echo "workflow: NO-RUN"
        workflow_cleanup ""
        return
    fi
    echo "run $run on branch $BRANCH; waiting at most $WORKFLOW_HOURS hours"
    workflow_wait "$c" "$run" workflow-run.json

    term "$c" bash -lc "archon workflow get $run --cwd $CLONE --json --verbose" > "$OUT/workflow-run-verbose.json"
    term "$c" bash -lc "archon workflow artifacts $run --cwd $CLONE" > "$OUT/workflow-artifacts.txt"
    term "$c" bash -lc "archon workflow artifacts $run pull-request.json --cwd $CLONE" > "$OUT/workflow-pull-request.json"
    term "$c" bash -lc "archon workflow artifacts $run review/pages.json --cwd $CLONE" > "$OUT/workflow-pages.json"

    acceptance=$(term "$c" bash -lc "archon workflow artifacts $run acceptance-preparation-status.txt --cwd $CLONE") || acceptance=''
    printf '%s\n' "${acceptance:-UNAVAILABLE}" > "$OUT/workflow-acceptance.txt"
    echo "workflow acceptance: ${acceptance:-UNAVAILABLE}"

    status=$(jq -r '.status // "unknown"' "$OUT/workflow-run.json" 2>/dev/null)
    message=$(jq -r '.metadata.wait.message // ""' "$OUT/workflow-run.json" 2>/dev/null)
    page=$(jq -r 'last | .file // empty' "$OUT/workflow-pages.json" 2>/dev/null)
    pr=$(jq -r '.url // empty' "$OUT/workflow-pull-request.json" 2>/dev/null)
    if [ "$status" = paused ] && [[ $message == "Review round "* ]] && [ -n "$page" ]; then
        code=$(term "$c" bash -lc "p=\$(jq -r .port ~/.archon/server.json); curl -s --max-time 10 -o /tmp/review-page.html -w '%{http_code}' http://127.0.0.1:\$p/api/artifacts/$run/$page")
        term "$c" cat /tmp/review-page.html > "$OUT/workflow-review-page.html"
        echo "workflow: REVIEW-PAGE ($page, served with HTTP $code)"
        workflow_pr_state "$pr"
        if [ -n "$PACK_FROM_REF" ] && ! jq -e --arg root "$PACK_CHECKOUT/factory-workflows/archon" \
            '.metadata.workflow_source.definitions | .from == "source" and .root == $root' \
            "$OUT/workflow-run-verbose.json" >/dev/null 2>&1; then
            echo "workflow: FAILED, run did not verify the pack checkout as its source; merge answer withheld"
        elif [ -z "$acceptance" ]; then
            echo "workflow: FAILED, acceptance status could not be read; merge answer withheld"
        elif [ "$acceptance" != ACCEPTANCE_COMPLETE ]; then
            echo "workflow: FAILED, acceptance did not pass; merge answer withheld"
        elif [ "$WORKFLOW_END" = merge ] && [ -n "$pr" ]; then
            workflow_merge "$c" "$run" "$pr" && answered=1
        fi
    else
        echo "workflow: STOPPED ${status:-unknown}${message:+: $message}"
        workflow_pr_state "$pr"
    fi

    if workflow_stop "$c" "$run" "$answered"; then
        workflow_cleanup "$pr"
    else
        echo "cleanup: SKIPPED, run $run could still act on the pull request, which stays open"
    fi
}

# workflow_run_status <container> <run>: the run's status as Archon reads it now, or nothing.
workflow_run_status() {
    term "$1" bash -lc "archon workflow get $2 --cwd $CLONE --json" | jq -r '.status // empty' 2>/dev/null
}

# workflow_stop <container> <run> <answered, or empty>: cancel the run unless it has ended, so nothing
# acts on the pull request the cleanup closes. A run paused with no answer sent stays paused. Fails
# when the run has not stopped after the cancel.
workflow_stop() {
    local c=$1 run=$2 answered=$3 status
    # Read the run now: a saved record can be stale, or missing when a wait never read the run.
    status=$(workflow_run_status "$c" "$run")
    case $status in
        completed | failed | cancelled) return 0 ;;
        paused) [ -n "$answered" ] || return 0 ;;
    esac
    echo "cancelling run $run (${status:-status unknown})"
    term "$c" bash -lc "archon workflow cancel --run $run --cwd $CLONE"
    # cancel stops the run's owning process before it returns, so the run has ended by now.
    status=$(workflow_run_status "$c" "$run")
    case $status in completed | failed | cancelled) return 0 ;; esac
    echo "cancel: FAILED, run $run is ${status:-unreadable}"
    return 1
}

# Wait up to an hour for this pause to receive the answer or give way to the next run state.
workflow_wait_for_answer() {
    local c=$1 run=$2 pause=$3 record deadline
    deadline=$(($(date +%s) + 3600))
    while [ "$(date +%s)" -lt "$deadline" ]; do
        if record=$(term "$c" bash -lc "archon workflow get $run --cwd $CLONE --json") &&
            jq -e --arg pause "$pause" "
                ($OCCURRENCE) as \$current
                | .status != null and (\$current != \$pause or .metadata.wait.answeredAt != null)
            " <<< "$record" >/dev/null; then
            printf '%s\n' "$record" > "$OUT/workflow-run-answered.json"
            echo "answer recorded or pause advanced"
            return 0
        fi
        sleep 60
    done
    echo "timed out waiting for pause $pause to take the answer"
    return 1
}

# workflow_merge <container> <run> <pull request url>: if nothing else is using the fixture, answer
# the review page with merge, wait for the run to end, and revert the merge on the fixture's main.
# Fails when it sends no answer.
workflow_merge() {
    local c=$1 run=$2 pr=$3 others runs before pause status outcome state commit
    others=$(gh pr list -R "$TRIAL_REPO" --state open --json url --jq "map(select(.url != \"$pr\")) | length")
    runs=$(term "$c" bash -lc "archon workflow runs --cwd $CLONE --json --limit 100" | jq --arg run "$run" \
        '[.runs[]? | select(.id != $run and .parent_run_id != $run and (.status | IN("pending", "running", "paused")))] | length')
    if [ "$others" != 0 ] || [ "$runs" != 0 ]; then
        echo "merge: SKIPPED, the fixture is in use (${others:-unknown} other open pull requests, ${runs:-unknown} other open runs)"
        return 1
    fi
    before=$(gh api "repos/$TRIAL_REPO/commits/main" --jq .sha) || return 1
    pause=$(jq -r "$OCCURRENCE" "$OUT/workflow-run.json")
    echo "answering merge at pause $pause; the fixture's main is at $before"
    # Detached in the container, so the run never depends on this script's process.
    term "$c" bash -lc "setsid nohup archon workflow answer --ref $run:$pause --text merge --cwd $CLONE >/tmp/workflow-answer.log 2>&1 </dev/null &"
    # Wait for the answer to arrive before using the ordinary wait.
    if workflow_wait_for_answer "$c" "$run" "$pause" > "$OUT/workflow-answer-wait.txt"; then
        workflow_wait "$c" "$run" workflow-run-final.json
    else
        echo "merge: NOT-ANSWERED, the run did not take the merge answer"
    fi
    term "$c" cat /tmp/workflow-answer.log > "$OUT/workflow-answer.log"
    term "$c" bash -lc "archon workflow get $run --cwd $CLONE --json --verbose" > "$OUT/workflow-run-final-verbose.json"

    status=$(jq -r '.status // empty' "$OUT/workflow-run-final-verbose.json" 2>/dev/null)
    outcome=$(jq -r '.completed_outcome // .outcome // "none"' "$OUT/workflow-run-final-verbose.json" 2>/dev/null)
    state=$(gh pr view "$pr" --json state --jq .state)
    case $status in
        completed | failed | cancelled) echo "workflow: ENDED $status ($outcome), pull request $state" ;;
        *) echo "workflow: NOT-ENDED ${status:-unknown}, pull request $state" ;;
    esac
    if [ "$state" = MERGED ]; then
        commit=$(gh pr view "$pr" --json mergeCommit --jq .mergeCommit.oid)
        workflow_restore "$c" "$before" "$commit"
    fi
    return 0
}

# workflow_restore <container> <main before the merge> <merge commit>: revert the trial's merge on
# the fixture's main with an ordinary push, then check that main's content is back where it was.
workflow_restore() {
    local c=$1 before=$2 commit=$3 diff
    if ! docker exec "$c" bash -lc "rm -rf /tmp/fixture-restore && git clone -q https://github.com/$TRIAL_REPO.git /tmp/fixture-restore && cd /tmp/fixture-restore && git revert --no-edit -m 1 $commit >/dev/null && git push -q origin HEAD:main" 2>&1; then
        echo "fixture: NOT-RESTORED, the revert of $commit was not pushed, so main still has the trial's change"
        return
    fi
    # git diff --stat succeeds with or without differences, so a failure means no comparison was made.
    if ! diff=$(term "$c" bash -lc "cd /tmp/fixture-restore && git fetch -q origin && git diff --stat $before origin/main"); then
        echo "fixture: UNVERIFIED, main could not be compared with $before"
        return
    fi
    echo "git diff $before origin/main: ${diff:-empty}"
    if [ -z "$diff" ]; then echo "fixture: RESTORED"; else echo "fixture: DIFFERS from $before"; fi
}

# workflow_pr_state <pull request url, or empty>: print the pull request's state.
workflow_pr_state() {
    [ -z "$1" ] || gh pr view "$1" --json url,state,isDraft \
        --jq '"pull request: \(.url) \(.state), \(if .isDraft then "draft" else "ready for review" end)"'
}

# workflow_cleanup <pull request url, or empty>: close the trial's pull request if it is still open,
# and delete its branch.
workflow_cleanup() {
    if [ -n "$1" ] && [ "$(gh pr view "$1" --json state --jq .state 2>/dev/null)" = OPEN ] &&
        gh pr close "$1" --comment 'Setup trial finished.' >/dev/null; then
        echo "closed $1"
    fi
    if gh api -X DELETE "repos/$TRIAL_REPO/git/refs/heads/$BRANCH" >/dev/null 2>&1; then
        echo "deleted branch $BRANCH"
    fi
}
