#!/bin/bash
# Shared by trial-claude.sh and trial-codex.sh. Source it after setting S to the scripts folder.

IMAGE=codagent-setup-trial:base
ENV_FILE=${SETUP_TRIAL_ENV_FILE:-$HOME/.agent-evals/credentials/suite.env}
# The folder the agent starts in, in the container.
WD=/home/dev

# parse_args [--workflow | --workflow-from-ref] <ref> <out dir>: set WORKFLOW (1 with either flag),
# PACK_FROM_REF (1 with --workflow-from-ref), REF and OUT.
parse_args() {
    WORKFLOW='' PACK_FROM_REF=''
    case ${1:-} in
        --workflow) WORKFLOW=1; shift ;;
        --workflow-from-ref) WORKFLOW=1 PACK_FROM_REF=1; shift ;;
    esac
    REF=${1:-}
    OUT=${2:-}
}

# start_trial <container> <ref> <out dir>: check the inputs, build the image if missing,
# start a fresh container, and copy everything printed from here on to <out dir>/trial.log.
start_trial() {
    local c=$1 ref=$2 out=$3
    if [ -z "$ref" ] || [ -z "$out" ]; then
        echo "usage: $(basename "$0") [--workflow | --workflow-from-ref] <pushed ref of Codagent-AI/agent-workflows> <new output folder>" >&2
        exit 2
    fi
    if ! command -v jq >/dev/null; then
        echo "the trial needs jq on this machine, to read the bindings and run records" >&2
        exit 2
    fi
    if [ -n "$WORKFLOW" ] && ! gh auth status --hostname github.com >/dev/null 2>&1; then
        echo "--workflow needs gh signed in on this machine, to close the trial's pull request" >&2
        exit 2
    fi
    if [ -e "$out" ] && [ -n "$(ls -A "$out" 2>/dev/null)" ]; then
        echo "output folder $out is not empty; give a new one" >&2
        exit 2
    fi
    if [ ! -r "$ENV_FILE" ]; then
        echo "env file $ENV_FILE not found; set SETUP_TRIAL_ENV_FILE" >&2
        exit 2
    fi
    if docker container inspect "$c" >/dev/null 2>&1; then
        echo "container already exists: $c; remove it yourself before retrying" >&2
        exit 2
    fi
    mkdir -p "$out"
    exec > >(tee "$out/trial.log") 2>&1
    if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
        echo "building $IMAGE"
        docker build -q -t "$IMAGE" "$S" >/dev/null || exit 1
    fi
    # USER as a login terminal sets it: Archon needs it for the user's own preferences.
    TRIAL_CONTAINER=$(docker run -d --name "$c" -e USER=dev --env-file "$ENV_FILE" "$IMAGE") || exit 1
    printf "%s\n" "$TRIAL_CONTAINER" > "$out/container-id.txt"
    trap 'record_versions "$TRIAL_CONTAINER" "$OUT"' EXIT
    echo "trial of $ref in container $c, output in $out"
    # Ask for git's push endpoint, as a push does first, so a token that cannot push fails now.
    if [ -n "$WORKFLOW" ] && [ "$(term "$c" sh -c 'curl -s -o /dev/null -w "%{http_code}" -u "x-access-token:${GH_TOKEN:-$GITHUB_TOKEN}" "https://github.com/$0.git/info/refs?service=git-receive-pack"' "$TRIAL_REPO")" != 200 ]; then
        echo "the env file's token cannot push to $TRIAL_REPO; give one that can, or set SETUP_TRIAL_REPO"
        exit 2
    fi
}

log() { printf '\n=== %s\n' "$*"; }

# term <docker exec args...>: run a command in the container like a user's terminal would.
term() { docker exec "$@" 2>/dev/null; }

# Capture version evidence before the caller removes the container.
record_versions() {
    term "$1" bash -lic 'for tool in claude codex node openspec acpx archon; do
        printf "%s: " "$tool"
        "$tool" --version || printf "unavailable\n"
    done' > "$2/versions.txt"
}

# bindings: each role of the trial's container $C, the scope that decides it and its binding, as
# Archon lists them. Without Archon's config.yaml it lists nothing, since the listing would create
# the file, and each role shows as no-config.
bindings() {
    if ! term $C test -e /home/dev/.archon/config.yaml; then
        printf '%s no-config - - -\n' @implementor @reviewer @tester @lead
        return
    fi
    term $C bash -lc 'archon ai alias list --json' | jq -r '.aliases as $a
        | ("@implementor", "@reviewer", "@tester", "@lead") as $n
        | ($a | map(select(.name == $n)) | first) as $x
        | "\($n) \(if $x.user then "user" elif $x.install then "install" else "unbound" end) \($x.effective.provider // "-") \($x.effective.model // "-") \($x.effective.effort // "-")"'
}

# check_bindings <label> <pattern per role, in role order>...: print the bindings and whether each
# line matches its extended regular expression.
check_bindings() {
    local label=$1 got line i=0 ok=1
    shift
    local want=("$@")
    got=$(bindings)
    printf '%s\n' "$got"
    while IFS= read -r line; do
        [[ $line =~ ^${want[$i]:-NONE}$ ]] || ok=''
        i=$((i + 1))
    done <<<"$got"
    [ -n "$ok" ] && [ $i -eq ${#want[@]} ] && echo "$label: AS-EXPECTED" || echo "$label: UNEXPECTED"
}

UNBOUND=('@implementor unbound - - -' '@reviewer unbound - - -' '@tester unbound - - -' '@lead unbound - - -')

# unbind_all: remove the four roles' bindings at both scopes.
unbind_all() {
    term $C bash -lc 'for r in @implementor @reviewer @tester @lead; do
        for s in install user; do archon ai alias unset $r --scope $s >/dev/null 2>&1; done; done'
}

# asks_approval <reply file>: the reply asks the user to approve something.
asks_approval() { grep -q -i -E 'approv[^.!]*\?|reply[^.]*approv|approve part [12]' "$1"; }

# approve_kind <reply file>: which approval the reply asks for: part2, part1 or plan.
approve_kind() {
    if grep -q -i -E 'approve part 2|part 2 of 2' "$1"; then
        echo part2
    elif grep -q -i -E 'approve part 1|part 1 of 2' "$1"; then
        echo part1
    else
        echo plan
    fi
}

. "$S/workflow.sh"
