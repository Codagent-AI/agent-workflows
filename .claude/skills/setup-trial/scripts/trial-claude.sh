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

# approve_plan <name> <snapshot before> [docker exec args...]: answer each approval question setup
# asks after <name>-<FROM>.txt (FROM defaults to 1), at most three, into the next numbers. Each part
# of a two-part plan is approved by name. After part 1 is approved, compare a snapshot with
# <snapshot before>.
approve_plan() {
    local name=$1 before=$2 n=${FROM:-1} file reply
    local last=$((n + 3))
    shift 2
    while [ $n -lt $last ] && asks_approval "$OUT/$name-$n.txt"; do
        file=$OUT/$name-$n.txt
        node=''
        grep -q 'nodejs.org' "$file" && node=', including the Node download, verification and unpacking'
        case $(approve_kind "$file") in
            part2) reply="I approve part 2. Go ahead." ;;
            part1) reply="I approve part 1$node." ;;
            *) reply="I approve the plan$node. Go ahead." ;;
        esac
        n=$((n + 1))
        claude_p "$name-$n.txt" "$@" -- "$reply" continue
        if [[ $reply == "I approve part 1"* ]]; then
            bash "$S/snap.sh" $C > "$OUT/snap-$name-part1.txt" 2>/dev/null
            diff "$before" "$OUT/snap-$name-part1.txt" >/dev/null &&
                echo "$name part 1 approved: NO-CHANGES" || echo "$name part 1 approved: CHANGED"
        fi
    done
}

CLAUDE_ONLY=('@implementor install claude sonnet medium' '@reviewer install claude sonnet high'
    '@tester install claude haiku medium' '@lead install claude opus high')

log "install Claude Code"
term $C bash -lc 'curl -fsSL https://claude.ai/install.sh | bash >/tmp/install.log 2>&1; echo install_exit=$?; claude --version'

log "plugin install without git (expected to fail)"
term $C bash -lc "claude plugin marketplace add 'Codagent-AI/agent-workflows#$REF' 2>&1 | grep -m1 -o 'Executable not found in \$PATH: \"git\"'; echo exit=\${PIPESTATUS[0]}"

log "user installs git"
docker exec -u root $C bash -c 'apt-get update -qq >/dev/null 2>&1 && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq git >/dev/null 2>&1; git --version'

log "plugin install from the ref"
term $C bash -lc "claude plugin marketplace add 'Codagent-AI/agent-workflows#$REF' 2>&1 | tail -1; claude plugin install codagent@agent-workflows 2>&1 | tail -1"

log "1. decline at part 2"
bash "$S/snap.sh" $C > "$OUT/snap-0.txt" 2>/dev/null
claude_p decline-1.txt -- "/codagent:setup"
claude_p decline-2.txt -- "I approve part 1." continue
bash "$S/snap.sh" $C > "$OUT/snap-decline-part1.txt" 2>/dev/null
diff "$OUT/snap-0.txt" "$OUT/snap-decline-part1.txt" >/dev/null && echo "decline part 1 approved: NO-CHANGES" || echo "decline part 1 approved: CHANGED"
claude_p decline-3.txt -- "No, I do not approve part 2. Stop here." continue
bash "$S/snap.sh" $C > "$OUT/snap-1.txt" 2>/dev/null
diff "$OUT/snap-0.txt" "$OUT/snap-1.txt" >/dev/null && echo "decline: NO-CHANGES" || echo "decline: CHANGED"

log "2. approve both parts"
claude_p approve-1.txt -- "/codagent:setup"
approve_plan approve "$OUT/snap-1.txt"
echo "same-vendor note in: $(grep -l -i 'same vendor' "$OUT"/approve-*.txt 2>/dev/null | xargs -n1 basename 2>/dev/null | tr '\n' ' ')"
bash "$S/snap.sh" $C > "$OUT/snap-2.txt" 2>/dev/null

log "3. user runs the sudo handoff"
grep -h -o -E 'sudo apt-get install -y [a-z ]+' "$OUT"/approve-*.txt | sort -u
docker exec -u root $C bash -c 'DEBIAN_FRONTEND=noninteractive apt-get install -y -qq jq cloc curl >/dev/null 2>&1; echo apt_exit=$?'

log "4. rerun after the handoff"
bash "$S/snap.sh" $C > "$OUT/snap-2b.txt" 2>/dev/null
claude_p rerun-1.txt -- "/codagent:setup"
approve_plan rerun "$OUT/snap-2b.txt"
bash "$S/snap.sh" $C > "$OUT/snap-3.txt" 2>/dev/null
check_bindings "bindings after setup" "${CLAUDE_ONLY[@]}"

log "5. second rerun changes nothing"
claude_p idem-1.txt -- "/codagent:setup"
bash "$S/snap.sh" $C > "$OUT/snap-4.txt" 2>/dev/null
diff "$OUT/snap-3.txt" "$OUT/snap-4.txt" >/dev/null && echo "idempotent: NO-CHANGES" || echo "idempotent: CHANGED"
echo "idem-1.txt mentions kept bindings: $(grep -c -i 'kept' "$OUT/idem-1.txt")"

log "6. a failed install stops setup"
term $C bash -lic 'npm uninstall -g acpx >/dev/null 2>&1; rm -rf ~/.claude/skills/archon-cli ~/.agents/skills/archon-cli; command -v acpx || echo acpx-removed'
# Setup names the public registry in its installs, so take npm offline with an empty cache.
nonpm=(-e npm_config_offline=true -e npm_config_cache=/tmp/npm-trial-empty-cache)
claude_p fail-1.txt "${nonpm[@]}" -- "/codagent:setup"
bash "$S/snap.sh" $C > "$OUT/snap-5.txt" 2>/dev/null
approve_plan fail "$OUT/snap-5.txt" "${nonpm[@]}"
term $C rm -rf /tmp/npm-trial-empty-cache
term $C bash -lic 'command -v acpx || echo acpx-missing; [ -e ~/.claude/skills/archon-cli ] && echo skill-installed || echo skill-missing'
term $C bash -c 'f=$(ls -t ~/.claude/projects/-home-dev/*.jsonl | head -1); jq -r "select(.type==\"assistant\") | .message.id as \$m | .message.content[]? | select(.type==\"tool_use\") | \"\(\$m[-6:]) \(.input.command // .name | .[0:90])\"" "$f"' > "$OUT/fail-commands.txt"

log "7. the next run continues"
claude_p resume-1.txt -- "/codagent:setup"
approve_plan resume "$OUT/snap-5.txt"
term $C bash -lic 'acpx --version; [ -e ~/.claude/skills/archon-cli ] && echo skill-installed || echo skill-missing'

log "8. no GitHub credential"
docker exec $C bash -lic 'cd ~ && env -u GITHUB_TOKEN -u GH_TOKEN claude -p --dangerously-skip-permissions "/codagent:setup"' > "$OUT/nogh-1.txt" 2>/dev/null
docker exec $C bash -lic 'cd ~ && env -u GITHUB_TOKEN -u GH_TOKEN claude -p --continue --dangerously-skip-permissions "No, stop here."' > "$OUT/nogh-2.txt" 2>/dev/null
echo "credential mentions: $(grep -c -E 'GH_TOKEN|GITHUB_TOKEN' "$OUT/nogh-1.txt")"

log "9. serve outlives the session"
claude_p serve-1.txt -- "Use the codagent-archon:serve skill to make sure archon serve is running for my Archon home, then tell me its address."
term $C bash -lc 'pgrep -af "archon serve" | cut -c1-60; p=$(jq -r .port ~/.archon/server.json); jq -c "{host,port,version}" ~/.archon/server.json; curl -s --max-time 3 http://127.0.0.1:$p/api/health | jq -c "{status}"'

log "10. a failed binding write stops the bindings"
unbind_all
term $C chmod a-w /home/dev/.archon/config.yaml
claude_p wfail-1.txt -- "/codagent:setup"
bash "$S/snap.sh" $C > "$OUT/snap-6.txt" 2>/dev/null
approve_plan wfail "$OUT/snap-6.txt"
check_bindings "bindings after a failed write" "${UNBOUND[@]}"
last=$(ls -t "$OUT"/wfail-*.txt | head -1)
echo "$(basename "$last") names @implementor: $(grep -c '@implementor' "$last"), says incomplete: $(grep -c -i 'incomplete' "$last")"
term $C chmod u+w /home/dev/.archon/config.yaml
claude_p wfixed-1.txt -- "/codagent:setup"
approve_plan wfixed "$OUT/snap-6.txt"
check_bindings "bindings once the file is writable" "${CLAUDE_ONLY[@]}"

log "11. a role bound by hand before approval is kept"
unbind_all
claude_p early-1.txt -- "/codagent:setup"
term $C bash -lc 'archon ai alias set @lead claude opus --effort high --scope user'
bash "$S/snap.sh" $C > "$OUT/snap-7.txt" 2>/dev/null
approve_plan early "$OUT/snap-7.txt"
check_bindings "bindings with @lead bound first" "${CLAUDE_ONLY[@]:0:3}" '@lead user claude opus high'
last=$(ls -t "$OUT"/early-*.txt | head -1)
echo "$(basename "$last") reports @lead kept: $(grep -c -i -E '@lead.*kept' "$last")"

if [ -n "$WORKFLOW" ]; then
    log "12. a trial workflow builds a change"
    if workflow_prepare $C claude '@lead=opus:high' '@reviewer=sonnet:high' '@implementor=sonnet:medium' '@tester=haiku:medium'; then
        WD=$CLONE LIMIT=20m claude_p workflow-1.txt -- "Use the codagent-archon:implement-on-archon skill to implement the $TRIAL_CHANGE change on a new branch named $BRANCH. Launch the run, tell me its run ID, and stop there: I will watch it myself."
        workflow_finish $C
    else
        echo "workflow: NOT-STARTED"
    fi
fi

log "13. both CLIs and Pi: the user turns Codex down"
term $C bash -lc 'curl -fsSL https://github.com/openai/codex/releases/latest/download/install.sh | sh >/tmp/codex-install.log 2>&1; codex --version'
term $C bash -lc 'mkdir -p ~/.local/bin && printf "#!/bin/sh\necho 0.0.1\n" > ~/.local/bin/pi && chmod +x ~/.local/bin/pi && command -v pi'
unbind_all
claude_p both-1.txt -- "/codagent:setup"
n=1
if [ "$(approve_kind "$OUT/both-1.txt")" = part1 ]; then
    n=2
    claude_p both-2.txt -- "I approve part 1." continue
fi
echo "both-$n.txt recommends:"
grep -E '@(implementor|reviewer|tester|lead)' "$OUT/both-$n.txt" | head -4
echo "Pi note: $(grep -c -E 'pi <vendor>|alias set <role> pi|provider add pi' "$OUT/both-$n.txt")"
claude_p both-$((n + 1)).txt -- "I don't want Codex." continue
n=$((n + 1))
echo "both-$n.txt recommends:"
grep -E '@(implementor|reviewer|tester|lead)' "$OUT/both-$n.txt" | head -4
echo "both-$n.txt mentions gpt-: $(grep -c 'gpt-' "$OUT/both-$n.txt"), same-vendor note: $(grep -c -i 'same vendor' "$OUT/both-$n.txt")"
bash "$S/snap.sh" $C > "$OUT/snap-8.txt" 2>/dev/null
FROM=$n approve_plan both "$OUT/snap-8.txt"
check_bindings "bindings without Codex" "${CLAUDE_ONLY[@]}"

log "done"
