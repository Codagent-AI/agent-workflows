#!/bin/bash
# Live trial of $codagent:setup on Codex, in a fresh Ubuntu container.
# Usage: trial-codex.sh [--workflow] <pushed ref> <new output folder>
set -u
S=$(cd "$(dirname "$0")" && pwd)
. "$S/common.sh"
parse_args "$@"; C=setup-trial-codex
start_trial "$C" "$REF" "$OUT"

codex_x() { # codex_x <file> <prompt> [resume]; LIMIT=<duration> stops it
    local file=$1 prompt=$2 sub='exec'
    [ -n "${3:-}" ] && sub='exec resume --last'
    docker exec -w "$WD" $C bash -lic "timeout ${LIMIT:-0} codex $sub --dangerously-bypass-approvals-and-sandbox --skip-git-repo-check \"\$0\"" "$prompt" > "$OUT/$file" 2>"$OUT/${file%.txt}.err"
    echo "$file exit=$?"
}

# approve_plan <name> <number>: answer each approval question setup asks after <name>-<number>.txt,
# at most three, into the next numbers. Each part of a two-part plan is approved by name.
approve_plan() {
    local name=$1 n=$2 reply
    local last=$((n + 3))
    while [ $n -lt $last ] && asks_approval "$OUT/$name-$n.txt"; do
        case $(approve_kind "$OUT/$name-$n.txt") in
            part2) reply='I approve part 2, including the reviewer entries. Go ahead.' ;;
            part1) reply='I approve part 1.' ;;
            *) reply='I approve the plan. Go ahead.' ;;
        esac
        n=$((n + 1))
        codex_x "$name-$n.txt" "$reply" resume
    done
}

log "install Codex and hand over its login"
term $C bash -lc 'curl -fsSL https://github.com/openai/codex/releases/latest/download/install.sh | sh >/tmp/codex-install.log 2>&1; echo install_exit=$?'
term $C bash -lc 'codex --version'
python3 "$S/codex-login.py" | docker exec -i $C sh -c 'umask 077; mkdir -p ~/.codex && cat > ~/.codex/auth.json'
term $C bash -lc 'codex login status 2>&1 | head -1'

log "plugin install without git (expected to fail)"
term $C bash -lc "codex plugin marketplace add Codagent-AI/agent-workflows@$REF 2>&1 | grep -m1 -o 'failed to run git clone'; echo exit=\${PIPESTATUS[0]}"

log "user installs git"
docker exec -u root $C bash -c 'apt-get update -qq >/dev/null 2>&1 && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq git >/dev/null 2>&1; git --version'

log "plugin install from the ref"
term $C bash -lc "codex plugin marketplace add Codagent-AI/agent-workflows@$REF 2>&1 | head -1; codex plugin add codagent@agent-workflows 2>&1 | head -1"

log "1. plan and approve"
bash "$S/snap.sh" $C > "$OUT/snap-0.txt" 2>/dev/null
codex_x plan-1.txt '$codagent:setup'
approve_plan plan 1
bash "$S/snap.sh" $C > "$OUT/snap-1.txt" 2>/dev/null
term $C bash -lc 'codex plugin list 2>&1 | grep -E "^(codagent|define|codagent-archon)" | cut -c1-60'

log "2. user runs the sudo handoff"
grep -h -o -E 'sudo apt-get install -y [a-z ]+' "$OUT"/plan-*.txt | sort -u
docker exec -u root $C bash -c 'DEBIAN_FRONTEND=noninteractive apt-get install -y -qq jq cloc >/dev/null 2>&1; echo apt_exit=$?'
if ! term $C bash -lic 'command -v node' >/dev/null; then
    echo "user runs the Node handoff (official build, its bin folder on PATH in ~/.profile, as the plan gives it)"
    term $C bash -lc 'set -e; case $(uname -m) in aarch64|arm64) A=arm64 ;; *) A=x64 ;; esac
        cd "$(mktemp -d)"; curl -fsSLO https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt
        F=$(grep -o "node-v22[^ ]*-linux-$A.tar.gz" SHASUMS256.txt | head -1); curl -fsSLO "https://nodejs.org/dist/latest-v22.x/$F"
        grep " $F\$" SHASUMS256.txt | sha256sum -c - >/dev/null; mkdir -p ~/.local/opt; tar -xzf "$F" -C ~/.local/opt
        printf "export PATH=\"\$HOME/.local/opt/%s/bin:\$PATH\"\n" "${F%.tar.gz}" >> ~/.profile'
    term $C bash -lc 'node --version'
fi

log "3. new sessions until setup reports ready"
for round in 1 2 3; do
    codex_x ready-$round-1.txt '$codagent:setup'
    asks_approval "$OUT/ready-$round-1.txt" || break
    approve_plan ready-$round 1
done
bash "$S/snap.sh" $C > "$OUT/snap-2.txt" 2>/dev/null
NEWEST=$(term $C bash -lc 'codex debug models --bundled' | jq -r '[.. | objects | select(.visibility? == "list") | .slug // empty] | map(select(test("^gpt-[0-9.]+-[a-z]+$"))) | group_by(sub("^gpt-[0-9.]+-"; "")) | map(max_by(sub("^gpt-"; "") | sub("-[a-z]+$"; "") | split(".") | map(tonumber))) | join(" ")')
echo "newest listed per line: $NEWEST"
# newest <line>: the newest listed model of that line, its dots escaped for check_bindings, or
# MISSING, which matches no binding.
newest() {
    local m
    m=$(tr ' ' '\n' <<<"$NEWEST" | grep -x -E "gpt-[0-9.]+-$1")
    m=${m:-MISSING}
    echo "${m//./\\.}"
}
check_bindings "bindings after setup" "@implementor install codex $(newest sol) medium" \
    "@reviewer install codex $(newest sol) high" "@tester install codex $(newest luna) medium" \
    "@lead install codex $(newest astra) high"

log "4. second run changes nothing"
codex_x idem-1.txt '$codagent:setup'
bash "$S/snap.sh" $C > "$OUT/snap-3.txt" 2>/dev/null
diff "$OUT/snap-2.txt" "$OUT/snap-3.txt" >/dev/null && echo "idempotent: NO-CHANGES" || echo "idempotent: CHANGED"

log "5. serve outlives the session"
codex_x serve-1.txt 'Use the codagent-archon:serve skill to make sure archon serve is running for my Archon home, then tell me its address.'
term $C bash -lc 'pgrep -af "archon serve" | cut -c1-60; p=$(jq -r .port ~/.archon/server.json); jq -c "{host,port,version}" ~/.archon/server.json; curl -s --max-time 3 http://127.0.0.1:$p/api/health | jq -c "{status}"'

if [ -n "$WORKFLOW" ]; then
    log "6. a trial workflow builds a change"
    if workflow_prepare $C codex '@lead=gpt-6.2-astra:high' '@reviewer=gpt-6.2-sol:high' '@implementor=gpt-6.2-sol:medium' '@tester=gpt-6-luna:medium'; then
        WD=$CLONE LIMIT=20m codex_x workflow-1.txt "Use the codagent-archon:implement-on-archon skill to implement the $TRIAL_CHANGE change on a new branch named $BRANCH starting from main. Launch the run, tell me its run ID, and stop there: I will watch it myself."
        workflow_finish $C
    else
        echo "workflow: NOT-STARTED"
    fi
fi

log "done"
