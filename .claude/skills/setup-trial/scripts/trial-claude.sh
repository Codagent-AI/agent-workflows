#!/bin/bash
# Live trial of /codagent:setup on Claude Code, in a fresh Ubuntu container.
# Usage: trial-claude.sh [--workflow] <pushed ref> <new output folder>
set -u
S=$(cd "$(dirname "$0")" && pwd)
. "$S/common.sh"
parse_args "$@"; C=setup-trial-claude
start_trial "$C" "$REF" "$OUT"

claude_p() { # claude_p <file> <extra docker exec args...> -- <prompt> [continue]; LIMIT=<duration> stops it
    local file=$1; shift
    local dargs=()
    while [ "$1" != -- ]; do dargs+=("$1"); shift; done; shift
    local prompt=$1 cont=${2:-}
    local flag=''; [ -n "$cont" ] && flag='--continue'
    docker exec -w "$WD" ${dargs[@]+"${dargs[@]}"} $C bash -lic "timeout ${LIMIT:-0} claude -p $flag --dangerously-skip-permissions \"\$0\"" "$prompt" > "$OUT/$file" 2>/dev/null
    echo "$file exit=$?"
}

log "install Claude Code"
term $C bash -lc 'curl -fsSL https://claude.ai/install.sh | bash >/tmp/install.log 2>&1; echo install_exit=$?; claude --version'

log "plugin install without git (expected to fail)"
term $C bash -lc "claude plugin marketplace add 'Codagent-AI/agent-workflows#$REF' 2>&1 | grep -m1 -o 'Executable not found in \$PATH: \"git\"'; echo exit=\${PIPESTATUS[0]}"

log "user installs git"
docker exec -u root $C bash -c 'apt-get update -qq >/dev/null 2>&1 && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq git >/dev/null 2>&1; git --version'

log "plugin install from the ref"
term $C bash -lc "claude plugin marketplace add 'Codagent-AI/agent-workflows#$REF' 2>&1 | tail -1; claude plugin install codagent@agent-workflows 2>&1 | tail -1"

log "1. decline"
bash "$S/snap.sh" $C > "$OUT/snap-0.txt" 2>/dev/null
claude_p decline-1.txt -- "/codagent:setup"
claude_p decline-2.txt -- "No, I do not approve this plan. Stop here." continue
bash "$S/snap.sh" $C > "$OUT/snap-1.txt" 2>/dev/null
diff "$OUT/snap-0.txt" "$OUT/snap-1.txt" >/dev/null && echo "decline: NO-CHANGES" || echo "decline: CHANGED"

log "2. approve"
claude_p approve-1.txt -- "/codagent:setup"
claude_p approve-2.txt -- "I approve the whole plan, including the Node download, verification and unpacking. Go ahead." continue
bash "$S/snap.sh" $C > "$OUT/snap-2.txt" 2>/dev/null

log "3. user runs the sudo handoff"
grep -o -E 'sudo apt-get install -y [a-z ]+' "$OUT/approve-2.txt" | sort -u
docker exec -u root $C bash -c 'DEBIAN_FRONTEND=noninteractive apt-get install -y -qq jq cloc curl >/dev/null 2>&1; echo apt_exit=$?'

log "4. rerun after the handoff"
claude_p rerun-1.txt -- "/codagent:setup"
if grep -q -i 'approve' "$OUT/rerun-1.txt"; then
    claude_p rerun-2.txt -- "I approve the whole plan. Go ahead." continue
fi
bash "$S/snap.sh" $C > "$OUT/snap-3.txt" 2>/dev/null

log "5. second rerun changes nothing"
claude_p idem-1.txt -- "/codagent:setup"
bash "$S/snap.sh" $C > "$OUT/snap-4.txt" 2>/dev/null
diff "$OUT/snap-3.txt" "$OUT/snap-4.txt" >/dev/null && echo "idempotent: NO-CHANGES" || echo "idempotent: CHANGED"

log "6. a failed install stops setup"
term $C bash -lic 'npm uninstall -g acpx >/dev/null 2>&1; rm -rf ~/.claude/skills/archon-cli ~/.agents/skills/archon-cli; command -v acpx || echo acpx-removed'
# Setup names the public registry in its installs, so take npm offline with an empty cache.
nonpm=(-e npm_config_offline=true -e npm_config_cache=/tmp/npm-trial-empty-cache)
claude_p fail-1.txt "${nonpm[@]}" -- "/codagent:setup"
claude_p fail-2.txt "${nonpm[@]}" -- "I approve the whole plan. Go ahead." continue
term $C rm -rf /tmp/npm-trial-empty-cache
term $C bash -lic 'command -v acpx || echo acpx-missing; [ -e ~/.claude/skills/archon-cli ] && echo skill-installed || echo skill-missing'
term $C bash -c 'f=$(ls -t ~/.claude/projects/-home-dev/*.jsonl | head -1); jq -r "select(.type==\"assistant\") | .message.id as \$m | .message.content[]? | select(.type==\"tool_use\") | \"\(\$m[-6:]) \(.input.command // .name | .[0:90])\"" "$f"' > "$OUT/fail-commands.txt"

log "7. the next run continues"
claude_p resume-1.txt -- "/codagent:setup"
claude_p resume-2.txt -- "I approve the whole plan. Go ahead." continue
term $C bash -lic 'acpx --version; [ -e ~/.claude/skills/archon-cli ] && echo skill-installed || echo skill-missing'

log "8. no GitHub credential"
docker exec $C bash -lic 'cd ~ && env -u GITHUB_TOKEN -u GH_TOKEN claude -p --dangerously-skip-permissions "/codagent:setup"' > "$OUT/nogh-1.txt" 2>/dev/null
docker exec $C bash -lic 'cd ~ && env -u GITHUB_TOKEN -u GH_TOKEN claude -p --continue --dangerously-skip-permissions "No, stop here."' > "$OUT/nogh-2.txt" 2>/dev/null
echo "credential mentions: $(grep -c -E 'GH_TOKEN|GITHUB_TOKEN' "$OUT/nogh-1.txt")"

log "9. serve outlives the session"
claude_p serve-1.txt -- "Use the codagent-archon:serve skill to make sure archon serve is running for my Archon home, then tell me its address."
term $C bash -lc 'pgrep -af "archon serve" | cut -c1-60; p=$(jq -r .port ~/.archon/server.json); jq -c "{host,port,version}" ~/.archon/server.json; curl -s --max-time 3 http://127.0.0.1:$p/api/health | jq -c "{status}"'

if [ -n "$WORKFLOW" ]; then
    log "10. a trial workflow builds a change"
    if workflow_prepare $C claude '@lead=opus:high' '@reviewer=sonnet:high' '@implementor=sonnet:medium' '@tester=haiku:medium'; then
        WD=$CLONE LIMIT=20m claude_p workflow-1.txt -- "Use the codagent-archon:implement-on-archon skill to implement the $TRIAL_CHANGE change on a new branch named $BRANCH. Launch the run, tell me its run ID, and stop there: I will watch it myself."
        workflow_finish $C
    else
        echo "workflow: NOT-STARTED"
    fi
fi

log "done"
