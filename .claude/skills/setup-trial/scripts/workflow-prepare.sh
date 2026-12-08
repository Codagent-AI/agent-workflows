#!/bin/bash
# The steps a person takes after setup and before a first run. workflow.sh pipes this into the
# container's shell, so nothing of the trial is left on the machine under test.
# Usage: workflow-prepare.sh <owner/repo> <provider> <@role=model:effort>...
set -u -o pipefail
exec 2>&1
repo=$1 provider=$2
shift 2
clone=~/${repo##*/}

echo "bind each role setup left unbound"
bound=$(archon ai alias list --json | jq -r '.aliases[] | select(.effective != null) | .name') || exit 1
for spec in "$@"; do
    role=${spec%%=*} binding=${spec#*=}
    if grep -qxF -- "$role" <<<"$bound"; then
        echo "kept $role"
    else
        archon ai alias set "$role" "$provider" "${binding%%:*}" --effort "${binding#*:}" || exit 1
    fi
done

if [ "$provider" = claude ]; then
    # The container's Claude login is CLAUDE_CODE_OAUTH_TOKEN, which Claude Code keeps from the
    # commands it runs, so Archon started from Claude sees no login. A user signed in this way
    # gives Archon the token in ~/.archon/.env, where it reads install credentials.
    echo "give Archon the Claude login, then restart the server so it reads it"
    (umask 077 && touch ~/.archon/.env) || exit 1
    grep -q '^CLAUDE_CODE_OAUTH_TOKEN=' ~/.archon/.env ||
        printf 'CLAUDE_CODE_OAUTH_TOKEN=%s\n' "$CLAUDE_CODE_OAUTH_TOKEN" >> ~/.archon/.env
    serve=$(find ~/.claude/plugins/cache -path '*/codagent-archon/*/skills/serve/serve.sh' | head -1)
    pid=$(jq -r '.pid // empty' ~/.archon/server.json 2>/dev/null)
    sh "$serve" stop >/dev/null
    # stop returns before the server exits, and a start before then finds the port taken.
    for _ in $(seq 30); do [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null || break; sleep 1; done
    sh "$serve" start >/dev/null || exit 1
    env -u CLAUDE_CODE_OAUTH_TOKEN archon doctor 2>&1 | grep -F 'Assistant login: claude: usable' || exit 1
fi

echo "give git an identity, and a push credential that reads the token from the environment"
git config --global user.name 'Setup Trial'
git config --global user.email 'setup-trial@users.noreply.github.com'
git config --global credential.https://github.com.helper \
    '!f() { test "$1" = get && echo username=x-access-token && echo "password=${GH_TOKEN:-$GITHUB_TOKEN}"; }; f'

echo "install the repository's toolchain, Bun"
# Into the user's own prefix when npm's is not writable, as setup does for openspec and acpx.
[ -w "$(npm prefix -g)" ] || export npm_config_prefix=$HOME/.local
npm install -g bun >/dev/null || exit 1
echo "bun $(bun --version)"

echo "clone $repo"
git clone -q "https://github.com/$repo.git" "$clone" || exit 1
# The same probe setup runs in a repository.
if ! git -C "$clone" push --dry-run --no-verify origin :refs/heads/codagent-setup-access-check </dev/null >/dev/null 2>&1; then
    echo "the token cannot push to $repo"
    exit 1
fi
echo "push access ok"
