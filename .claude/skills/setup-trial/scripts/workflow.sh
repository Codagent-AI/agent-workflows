#!/bin/bash
# The optional trial workflow, shared by trial-claude.sh and trial-codex.sh: after setup, the
# user's own steps, a run of the pack on a small fixture repository, and its cleanup.
# Source it after common.sh.

TRIAL_REPO=${SETUP_TRIAL_REPO:-pacaplan/archon-live-trial}
TRIAL_CHANGE=add-greeting-config
CLONE=/home/dev/${TRIAL_REPO##*/}
WORKFLOW_HOURS=${SETUP_TRIAL_WORKFLOW_HOURS:-2}

# workflow_prepare <container> <provider> <@role=model:effort>...: bind the roles setup left
# unbound, set up git, install Bun and clone the fixture. Sets BRANCH. Fails without push access.
workflow_prepare() {
    local c=$1
    shift
    BRANCH=$c-$(date -u +%Y%m%d-%H%M%S)
    term -i "$c" bash -lic 'bash -s -- "$@"' _ "$TRIAL_REPO" "$@" < "$S/workflow-prepare.sh"
}

# workflow_finish <container>: wait for the run on the fixture's change to stop, save its record,
# pull request and review page, then close the pull request and delete the branch.
workflow_finish() {
    local c=$1 run wait status message page code pr
    run=$(term "$c" bash -lc "archon workflow runs --item $TRIAL_CHANGE --cwd $CLONE --json" |
        jq -r '.runs // [] | sort_by(.startedAt) | last | .id // empty')
    if [ -z "$run" ]; then
        echo "workflow: NO-RUN"
        workflow_cleanup ""
        return
    fi
    wait=$(term "$c" bash -lc 'find ~/.claude/plugins ~/.codex/plugins -path "*/implement-on-archon/wait-run.sh" 2>/dev/null | head -1')
    echo "run $run on branch $BRANCH; waiting at most $WORKFLOW_HOURS hours"
    term "$c" bash -lic "bash '$wait' $run $CLONE --out /tmp/workflow-run.json --max-hours $WORKFLOW_HOURS"

    term "$c" cat /tmp/workflow-run.json > "$OUT/workflow-run.json"
    term "$c" bash -lc "archon workflow get $run --cwd $CLONE --json --verbose" > "$OUT/workflow-run-verbose.json"
    term "$c" bash -lc "archon workflow artifacts $run --cwd $CLONE" > "$OUT/workflow-artifacts.txt"
    term "$c" bash -lc "archon workflow artifacts $run pull-request.json --cwd $CLONE" > "$OUT/workflow-pull-request.json"
    term "$c" bash -lc "archon workflow artifacts $run review/pages.json --cwd $CLONE" > "$OUT/workflow-pages.json"

    status=$(jq -r '.status // "unknown"' "$OUT/workflow-run.json" 2>/dev/null)
    message=$(jq -r '.metadata.wait.message // ""' "$OUT/workflow-run.json" 2>/dev/null)
    page=$(jq -r 'last | .file // empty' "$OUT/workflow-pages.json" 2>/dev/null)
    if [ "$status" = paused ] && [[ $message == "Review round "* ]] && [ -n "$page" ]; then
        code=$(term "$c" bash -lc "p=\$(jq -r .port ~/.archon/server.json); curl -s --max-time 10 -o /tmp/review-page.html -w '%{http_code}' http://127.0.0.1:\$p/api/artifacts/$run/$page")
        term "$c" cat /tmp/review-page.html > "$OUT/workflow-review-page.html"
        echo "workflow: REVIEW-PAGE ($page, served with HTTP $code)"
    else
        echo "workflow: STOPPED ${status:-unknown}${message:+: $message}"
    fi

    pr=$(jq -r '.url // empty' "$OUT/workflow-pull-request.json" 2>/dev/null)
    [ -z "$pr" ] || gh pr view "$pr" --json url,state,isDraft \
        --jq '"pull request: \(.url) \(.state), \(if .isDraft then "draft" else "ready for review" end)"'
    case $status in pending | running) term "$c" bash -lc "archon workflow cancel $run --cwd $CLONE" ;; esac
    workflow_cleanup "$pr"
}

# workflow_cleanup <pull request url, or empty>: close the trial's pull request and delete its branch.
workflow_cleanup() {
    if [ -n "$1" ] && gh pr close "$1" --comment 'Setup trial finished.' >/dev/null; then
        echo "closed $1"
    fi
    if gh api -X DELETE "repos/$TRIAL_REPO/git/refs/heads/$BRANCH" >/dev/null 2>&1; then
        echo "deleted branch $BRANCH"
    fi
}
