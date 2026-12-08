#!/bin/bash
# Shared by trial-claude.sh and trial-codex.sh. Source it after setting S to the scripts folder.

IMAGE=codagent-setup-trial:base
ENV_FILE=${SETUP_TRIAL_ENV_FILE:-$HOME/.agent-evals/credentials/suite.env}
# The folder the agent starts in, in the container.
WD=/home/dev

# parse_args [--workflow] <ref> <out dir>: set WORKFLOW (1 with --workflow), REF and OUT.
parse_args() {
    WORKFLOW=''
    if [ "${1:-}" = --workflow ]; then
        WORKFLOW=1
        shift
    fi
    REF=${1:-}
    OUT=${2:-}
}

# start_trial <container> <ref> <out dir>: check the inputs, build the image if missing,
# start a fresh container, and copy everything printed from here on to <out dir>/trial.log.
start_trial() {
    local c=$1 ref=$2 out=$3
    if [ -z "$ref" ] || [ -z "$out" ]; then
        echo "usage: $(basename "$0") [--workflow] <pushed ref of Codagent-AI/agent-workflows> <new output folder>" >&2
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
    mkdir -p "$out"
    exec > >(tee "$out/trial.log") 2>&1
    if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
        echo "building $IMAGE"
        docker build -q -t "$IMAGE" "$S" >/dev/null || exit 1
    fi
    docker rm -f "$c" >/dev/null 2>&1
    docker run -d --name "$c" --env-file "$ENV_FILE" "$IMAGE" >/dev/null || exit 1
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

. "$S/workflow.sh"
