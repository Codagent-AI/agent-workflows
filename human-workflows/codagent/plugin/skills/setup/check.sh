#!/bin/sh
# Read-only inventory. Each line is item<TAB>state<TAB>detail.
set -u

skill=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd) || exit 1
minimum_archon=$(cat "$skill/minimum-archon-version") || exit 1
forge_id=Codagent-AI/Archon/plugins/forge-github
pack_id=Codagent-AI/agent-workflows/factory-workflows/archon
session=${1:-other}
mode=${2:-full}
os=$(uname -s)
architecture=$(uname -m)
archon_home=${ARCHON_HOME:-"$HOME/.archon"}
case $archon_home in '~/'*) archon_home=$HOME/${archon_home#??} ;; esac
if [ "${ARCHON_DOCKER:-}" = true ] || [ "${WORKSPACE_PATH:-}" = /workspace ] ||
    { [ "$HOME" = /root ] && [ -n "${WORKSPACE_PATH:-}" ]; }; then
    archon_home=/.archon
fi

has() { command -v "$1" >/dev/null 2>&1; }
report() { printf '%s\t%s\t%s\n' "$1" "$2" "$3"; }

# Version probes can run before jq or Node is installed. The fallback is for
# individual string fields in the CLI's JSON, not for parsing user config.
json_string() {
    if has jq; then
        jq -er "$2 | strings" 2>/dev/null
    else
        tr '\n' ' ' | sed -n 's|.*"'"$1"'"[[:space:]]*:[[:space:]]*"\([a-zA-Z0-9._+@/-]*\)".*|\1|p'
    fi
}

version_at_least() {
    awk -v actual="$1" -v floor="$2" -v kind="${3:-standard}" 'BEGIN {
        sub(/^v/, "", actual)
        if (actual !~ /^[0-9]+(\.[0-9]+)?(\.[0-9]+)?([-+][a-zA-Z0-9.+-]+)?$/) exit 1
        split(actual, a, /[.+-]/)
        split(floor, b, /[.+-]/)
        if (kind == "binary" && actual !~ /^[0-9]+\.[0-9]+\.[0-9]+\+codagent\.[0-9]+$/) exit 1
        if (kind == "source" && actual !~ /^[0-9]+\.[0-9]+\.[0-9]+$/) exit 1
        for (i = 1; i <= 3; i++) {
            if (a[i] + 0 != b[i] + 0) exit !(a[i] + 0 > b[i] + 0)
        }
        if (kind == "binary") exit !(a[5] + 0 >= b[5] + 0)
        exit (kind == "standard" && actual ~ /^[^+]*-/)
    }'
}

archon_probe() { ARCHON_TELEMETRY_DISABLED=1 archon "$@" </dev/null 2>/dev/null; }

detect_archon() {
    release_target=false
    case "$os/$architecture" in
        Darwin/x86_64 | Darwin/arm64 | Linux/x86_64 | Linux/aarch64 | Linux/arm64) release_target=true ;;
    esac

    archon_state=missing
    archon_build=''
    archon_version=''
    if has archon; then
        archon_info=$(archon_probe version --json) || archon_info=''
        distribution=$(printf '%s' "$archon_info" | json_string distribution .distribution) || distribution=''
        archon_build=$(printf '%s' "$archon_info" | json_string build .build) || archon_build=''
        archon_version=$(printf '%s' "$archon_info" | json_string version .version) || archon_version=''
        if [ "$distribution" != codagent ]; then
            archon_state=incompatible
            archon_detail='stock or unrecognized Archon; leave it in place and resolve the PATH conflict'
        elif [ "$archon_build" = source ]; then
            if version_at_least "$archon_version" "$minimum_archon" source; then
                archon_state=ok
                archon_detail="Codagent source build $archon_version"
            else
                archon_state=incompatible
                archon_detail="source build below $minimum_archon; update your Archon checkout"
            fi
        elif [ "$archon_build" != binary ]; then
            archon_state=incompatible
            archon_detail='unrecognized Codagent build; leave it in place'
        elif version_at_least "$archon_version" "$minimum_archon" binary; then
            archon_state=ok
            archon_detail="Codagent release binary $archon_version"
        else
            archon_state=outdated
        fi
    fi
    case $archon_state in
        missing | outdated)
            if "$release_target"; then
                archon_detail="install the latest Codagent release (minimum $minimum_archon)"
            else
                archon_state=incompatible
                archon_detail="no Codagent release binary for $os/$architecture"
            fi ;;
    esac
    report archon "$archon_state" "$archon_detail"
}

read_plugin_inventory() {
    inventory=''
    inventory_ok=true
    case $archon_state in
        ok | outdated)
            if ! inventory=$(archon_probe plugin list); then
                inventory=''
                inventory_ok=false
                report_inventory_error
            fi ;;
    esac
}

report_inventory_error() (
    # Keep the roles-only fact stream limited to the approved records.
    if [ "$mode" = roles ]; then exec >&2; fi
    report archon-plugins incompatible 'cannot inspect the installed Archon plugins; resolve the plugin list error'
)

# Keep the receipt row even when Archon reports it as unavailable or unreadable.
plugin_receipt() {
    printf '%s\n' "$inventory" | awk -v id="$1" 'tolower($1) == tolower(id) {print $2, $3; exit}'
}

provider_added() {
    [ "$archon_state" = ok ] &&
        { [ "$archon_build" = source ] || [ "$1" = "provider v$archon_version" ]; }
}

claude_auth_status() {
    claude auth status </dev/null 2>/dev/null
}

claude_reports_oauth() {
    [ "$(printf '%s' "$1" | json_string authMethod .authMethod)" = oauth_token ]
}

report_claude_login() (
    settings=${CLAUDE_CONFIG_DIR:-"$HOME/.claude"}/settings.json
    if ! status=$(claude_auth_status); then
        report claude-login needs-signin "claude auth login or configure a token from claude setup-token under env in $settings"
        return
    fi
    if ! claude_reports_oauth "$status"; then
        report claude-login ok 'signed in'
        return
    fi
    # Claude can also report oauth_token for an exported gateway credential.
    if [ "${ANTHROPIC_AUTH_TOKEN:+x}" ] &&
        { ! status=$(unset ANTHROPIC_AUTH_TOKEN; claude_auth_status) || ! claude_reports_oauth "$status"; }; then
        report claude-login ok 'signed in'
        return
    fi
    report claude-login ok 'signed in with a token'

    placement=''
    if [ "${CLAUDE_CODE_OAUTH_TOKEN+x}" ]; then
        if ! status=$(unset ANTHROPIC_AUTH_TOKEN CLAUDE_CODE_OAUTH_TOKEN; claude_auth_status); then
            placement="put the token under env in $settings"
        elif ! claude_reports_oauth "$status"; then
            report claude-crosscheck-login ok 'signed in'
            return
        fi
    fi

    opt_in=''
    if [ "${ACPX_CLAUDE_INCLUDE_USER_SETTINGS:-}" != 1 ]; then
        settings_fix="add \"ACPX_CLAUDE_INCLUDE_USER_SETTINGS\": \"1\" under env in $settings"
        codex_fix='export ACPX_CLAUDE_INCLUDE_USER_SETTINGS=1 in the shell that starts Codex'
        case $session in
            claude) opt_in=$settings_fix ;;
            codex) opt_in=$codex_fix ;;
            *) opt_in="on Claude Code, $settings_fix; on Codex, $codex_fix" ;;
        esac
    fi
    if [ -n "$placement$opt_in" ]; then
        separator=''
        [ -z "$placement" ] || [ -z "$opt_in" ] || separator='; '
        report claude-crosscheck-login needs-signin "$placement$separator$opt_in; then start a new session"
    else
        report claude-crosscheck-login ok 'signed in'
    fi
)

report_providers() (
    # Preserve every existing maintained provider, including Pi and providers whose
    # CLI is absent. A new onboarding install selects Claude and Codex from PATH.
    for provider in claude codex pi; do
        installed=$(plugin_receipt "Codagent-AI/Archon/plugins/provider-$provider")
        upstream=$(plugin_receipt "coleam00/Archon/plugins/provider-$provider")
        if [ -z "$installed$upstream" ]; then
            [ "$provider" != pi ] && has "$provider" || continue
        fi
        if "$inventory_ok" || [ "$archon_build" = source ]; then
            if provider_added "$installed"; then
                report "provider-$provider" ok 'available'
            else
                provider_state=missing
                [ -z "$installed$upstream" ] || provider_state=outdated
                report "provider-$provider" "$provider_state" "archon provider add $provider"
            fi
        fi
        [ "$mode" != roles ] && [ "$provider" != pi ] || continue
        case $provider in
            claude) login='claude auth login' ;;
            codex) login='codex login' ;;
        esac
        if ! has "$provider"; then
            report "$provider-login" missing "$provider CLI is not on PATH; install it or put it on PATH, then run $login"
        elif [ "$provider" = claude ]; then
            report_claude_login
        elif codex login status </dev/null >/dev/null 2>&1; then
            report "$provider-login" ok 'signed in'
        else
            report "$provider-login" needs-signin "$login"
        fi
    done
)

# Return 124 only when the watchdog stopped the command.
bounded() (
    limit=$1
    shift
    scratch=$(mktemp -d) || return 1
    trap 'rm -f "$scratch/output" "$scratch/timed-out"; rmdir "$scratch"' 0
    "$@" </dev/null >"$scratch/output" 2>/dev/null &
    pid=$!
    (
        i=0
        while [ "$i" -lt "$limit" ] && kill -0 "$pid" 2>/dev/null; do
            sleep 1
            i=$((i + 1))
        done
        if kill -0 "$pid" 2>/dev/null; then
            : >"$scratch/timed-out"
            kill -TERM "$pid" 2>/dev/null
            sleep 2
            kill -KILL "$pid" 2>/dev/null
        fi
    ) >/dev/null 2>&1 &
    watcher=$!
    wait "$pid" 2>/dev/null
    status=$?
    kill "$watcher" 2>/dev/null
    wait "$watcher" 2>/dev/null
    if [ -f "$scratch/timed-out" ]; then return 124; fi
    [ "$status" -eq 0 ] || return 1
    cat "$scratch/output"
)

parse_aliases() {
    if has jq; then
        jq -sr '
            def field: type == "string" and length > 0 and all(explode[]; . >= 32 and . != 127);
            def binding: . == null or
                ((.provider | field) and (.model | field) and (.effort == null or (.effort | field)));
            if length != 1 or (.[0].aliases | type) != "array" then error("expected aliases") else
                .[0].aliases[] |
                if (.name | field) and has("effective") and (.effective | binding) then
                    select(.effective != null) |
                    [.name, (if .user != null then "user" else "install" end),
                        .effective.provider, .effective.model, (.effective.effort // "-")] | join("\t")
                else error("invalid alias") end
            end'
    else
        node -e '
            const { aliases } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
            const field = value => typeof value === "string" && value.length > 0 && !/[\x00-\x1f\x7f]/.test(value);
            if (!Array.isArray(aliases)) process.exit(1);
            for (const { name, user, effective } of aliases) {
                if (!field(name)) process.exit(1);
                if (effective === null) continue;
                const { provider, model, effort } = effective;
                if (!field(provider) || !field(model) || (effort != null && !field(effort))) process.exit(1);
                console.log([name, user != null ? "user" : "install", provider, model, effort ?? "-"].join("\t"));
            }'
    fi
}

report_roles() (
    roles='@implementor @reviewer @tester @lead'
    if [ "$archon_state" = incompatible ]; then
        report role-bindings incompatible "$archon_detail"
        return
    fi
    if [ "$mode" != roles ] && [ ! -e "$archon_home/config.yaml" ] && [ ! -L "$archon_home/config.yaml" ]; then
        for role in $roles; do report "role-$role" missing unbound; done
        return
    fi
    if [ "$archon_state" != ok ] || { ! has jq && ! has node; }; then
        for role in $roles; do report "role-$role" missing unchecked; done
        return
    fi

    stderr=$(mktemp "${TMPDIR:-/tmp}/codagent-alias-stderr.XXXXXX") || { report role-bindings incompatible 'cannot capture alias listing errors'; return; }
    trap 'rm -f "$stderr"' 0
    if ! listing=$(ARCHON_TELEMETRY_DISABLED=1 archon ai alias list --json </dev/null 2>"$stderr"); then
        cause=$(awk 'sub(/^([[:space:]]*✗)?[[:space:]]*Failed to list aliases: /, "") { print; exit }' "$stderr" |
            LC_ALL=C tr -d '[:cntrl:]')
        report role-bindings incompatible "archon ai alias list --json failed${cause:+: $cause}"
        return
    fi
    if grep -Fq '(could not read your per-user prefs' "$stderr"; then
        report role-bindings incompatible 'Archon could not read your per-user preferences'
        return
    fi
    if ! bindings=$(printf '%s\n' "$listing" | parse_aliases 2>/dev/null); then
        report role-bindings incompatible 'cannot parse archon ai alias list --json output'
        return
    fi
    for role in $roles; do
        binding=$(printf '%s\n' "$bindings" | awk -F '\t' -v role="$role" '$1 == role { print $2, $3, $4, $5; exit }')
        if [ -z "$binding" ]; then
            report "role-$role" missing unbound
            continue
        fi
        provider=$(printf '%s\n' "$binding" | awk '{print $2}')
        case $provider in
            claude | codex | pi)
                if "$inventory_ok" && ! provider_added "$(plugin_receipt "Codagent-AI/Archon/plugins/provider-$provider")"; then
                    report "role-$role" incompatible "bound $binding; provider not added: archon provider add $provider"
                    continue
                fi ;;
        esac
        report "role-$role" ok "bound $binding"
    done
)

parse_codex_models() {
    if has jq; then
        jq -sr '
            if length != 1 or (.[0].models | type) != "array" then error("expected models") else
                [.[0].models[] | select(.visibility == "list" and (.slug | type) == "string") |
                    .slug as $slug |
                    $slug | capture("^gpt-(?<version>[0-9]+(?:\\.[0-9]+)*)-(?<line>[a-zA-Z0-9][a-zA-Z0-9-]*)\\z") |
                    {line, slug: $slug, version: (.version | split(".") | map(tonumber))}] |
                group_by(.line)[] | max_by(.version) | [.line, .slug] | join("\t")
            end'
    else
        node -e '
            const { models } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
            if (!Array.isArray(models)) process.exit(1);
            const newest = new Map();
            function compare(a, b) {
                for (let i = 0; i < Math.min(a.length, b.length); i++) {
                    if (a[i] !== b[i]) return a[i] - b[i];
                }
                return a.length - b.length;
            }
            for (const { slug, visibility } of models) {
                if (visibility !== "list" || typeof slug !== "string") continue;
                const match = /^gpt-([0-9]+(?:\.[0-9]+)*)-([a-zA-Z0-9][a-zA-Z0-9-]*)$/.exec(slug);
                if (!match || match[0] !== slug) continue;
                const [, version, line] = match;
                const parts = version.split(".").map(Number);
                if (!newest.has(line) || compare(parts, newest.get(line).parts) >= 0) {
                    newest.set(line, { slug, parts });
                }
            }
            for (const line of [...newest.keys()].sort()) console.log(line + "\t" + newest.get(line).slug);'
    fi
}

report_codex_models() (
    has codex || return 0
    if ! has jq && ! has node; then
        report codex-models missing unchecked
    elif catalog=$(bounded 30 codex debug models --bundled); then
        if models=$(printf '%s\n' "$catalog" | parse_codex_models 2>/dev/null); then
            printf '%s\n' "$models" | awk -F '\t' 'NF == 2 { printf "codex-model-%s\tok\t%s\n", $1, $2 }'
        else
            report codex-models incompatible 'cannot parse codex debug models --bundled output'
        fi
    elif [ "$?" -eq 124 ]; then
        report codex-models incompatible 'codex debug models --bundled timed out'
    else
        report codex-models incompatible 'codex debug models --bundled failed'
    fi
)

report_binding_facts() {
    report_roles
    report_codex_models
    if has pi; then report pi-cli ok 'on PATH'; fi
}

if [ "$mode" = roles ]; then
    detect_archon
    read_plugin_inventory
    report_providers
    report_binding_facts
    exit
fi

# A Linux system package operation requires root. Homebrew runs as the user.
privilege=''
[ "$(id -u)" = 0 ] || privilege='sudo '
node_version=$(node --version 2>/dev/null) || node_version=''
npm_package=''
if [ "$os" = Darwin ] && has brew; then
    manager=brew
    package_command='brew install'
    node_package=node
    # Query formula metadata without invoking Homebrew's cache or auto-update.
    node_candidate=''
    if ! version_at_least "$node_version" 22; then
        node_candidate=$(curl -fsS --max-time 5 https://formulae.brew.sh/api/formula/node.json 2>/dev/null |
            json_string stable .versions.stable) || node_candidate=''
    fi
elif has apt-get && has apt-cache; then
    manager=apt
    package_command="${privilege}apt-get install -y"
    node_package=nodejs
    apt_candidate=$(apt-cache policy nodejs 2>/dev/null | awk '/Candidate:/ {print $2; exit}')
    node_candidate=${apt_candidate#*:}
    if ! apt-cache show "nodejs=$apt_candidate" 2>/dev/null | grep -Eq '^Provides:.*[ ,]npm([ ,(:]|$)'; then
        npm_package=npm
    fi
elif has pacman; then
    manager=pacman
    package_command="${privilege}pacman -S --needed --noconfirm"
    node_package=nodejs
    npm_package=npm
    node_candidate=$(pacman -Si nodejs 2>/dev/null | awk '$1 == "Version" {sub(/^[0-9]+:/, "", $3); print $3; exit}')
elif has apk; then
    manager=apk
    package_command="${privilege}apk add"
    node_package=nodejs
    npm_package=npm
    node_candidate=$(apk policy nodejs 2>/dev/null | awk 'NR == 2 {sub(/:$/, "", $1); print $1}')
elif has dnf; then
    manager=dnf
    package_command="${privilege}dnf install -y"
    node_package=nodejs
    npm_package=npm
    node_candidate=$(dnf -q -C list --available nodejs 2>/dev/null | awk '$1 ~ /^nodejs\./ {sub(/^[0-9]+:/, "", $2); print $2; exit}')
else
    manager=''
    package_command=''
    node_package=nodejs
    node_candidate=''
fi

install_detail() {
    case $package_command in
        sudo\ *) printf 'manual (requires sudo): %s %s' "$package_command" "$1" ;;
        '') printf 'manual (no supported package manager): install %s for %s' "$1" "$os" ;;
        *) printf '%s %s' "$package_command" "$1" ;;
    esac
}

system_tool() {
    if has "$1"; then
        report "$1" ok 'on PATH'
    else
        report "$1" missing "$(install_detail "$1")"
    fi
}

version_state() {
    if ! has "$1"; then
        printf missing
    elif version_at_least "$2" "$3"; then
        printf ok
    else
        printf outdated
    fi
}

writable_destination() {
    destination=$1
    [ -n "$destination" ] || return 1
    while [ ! -e "$destination" ]; do
        destination=$(dirname -- "$destination") || return 1
    done
    [ -w "$destination" ]
}

bin_on_path() (
    target=${1%/}
    physical_target=$(CDPATH='' cd -P -- "$target" 2>/dev/null && pwd -P) || physical_target=''
    path_left=${PATH-}:
    while [ -n "$path_left" ]; do
        entry=${path_left%%:*}
        path_left=${path_left#*:}
        [ "${entry%/}" != "$target" ] || return 0
        if [ -n "$physical_target" ]; then
            physical_entry=$(CDPATH='' cd -P -- "${entry:-.}" 2>/dev/null && pwd -P) || continue
            [ "$physical_entry" != "$physical_target" ] || return 0
        fi
    done
    return 1
)

npm_install_command() (
    npm_package=$1
    # Name the public registry, since a default registry set to a company
    # mirror can hang off its VPN.
    command="npm install -g --registry=https://registry.npmjs.org/ $npm_package@latest"
    if ! has npm || ! prefix=$(npm prefix -g 2>/dev/null) || [ -z "$prefix" ]; then
        printf '%s (select and check the npm prefix when npm is available)' "$command"
        return
    fi

    if bin_on_path "$prefix/bin"; then
        modules=$(npm root -g 2>/dev/null) || modules=''
        if [ -n "$modules" ] && writable_destination "$prefix/bin" &&
            writable_destination "$modules/$npm_package"; then
            printf '%s' "$command"
        else
            printf 'manual (global npm location needs write access): sudo %s' "$command"
        fi
        return
    fi

    user_prefix=$HOME/.local
    user_modules=$(npm_config_prefix="$user_prefix" npm root -g 2>/dev/null) || user_modules=''
    if [ -z "$user_modules" ] || ! writable_destination "$user_prefix/bin" ||
        ! writable_destination "$user_modules/$npm_package"; then
        printf 'manual: configure a writable npm prefix with its bin directory on PATH before running %s' "$command"
    elif bin_on_path "$user_prefix/bin"; then
        printf 'npm_config_prefix="$HOME/.local" %s' "$command"
    else
        printf 'manual: add export PATH="$HOME/.local/bin:$PATH" to your shell startup file (use the equivalent for your shell), then run npm_config_prefix="$HOME/.local" %s; start the coding CLI from a new terminal before rerunning setup' "$command"
    fi
)

npm_tool() {
    tool=$1
    package=$2
    floor=$3
    detected=$("$tool" --version 2>/dev/null) || detected=''
    state=$(version_state "$tool" "$detected" "$floor")
    if [ "$state" = ok ]; then
        report "$tool" ok "$detected"
        return
    fi
    command=$(npm_install_command "$package")
    report "$tool" "$state" "$command (requires $floor or later)"
}

report package-manager ok "${manager:-none detected}"
for tool in git jq cloc; do system_tool "$tool"; done
if has curl; then
    report curl ok 'on PATH'
elif [ -x /usr/bin/curl ]; then
    report curl missing 'manual: export PATH="$PATH:/usr/bin"'
elif [ "$manager" = brew ]; then
    report curl missing 'manual: brew install curl && export PATH="$(brew --prefix curl)/bin:$PATH"'
else
    curl_install=$(install_detail curl)
    case $curl_install in manual*) ;; *) curl_install="manual: $curl_install" ;; esac
    report curl missing "$curl_install"
fi
node_state=$(version_state node "$node_version" 22)
node_candidate_ok=false
if version_at_least "$(printf '%s' "$node_candidate" | sed 's/[^0-9.].*$//')" 22; then
    node_candidate_ok=true
fi
if [ "$node_state" = ok ]; then
    report node ok "$node_version"
elif "$node_candidate_ok"; then
    report node "$node_state" "$(install_detail "$node_package") (requires Node 22 or later)"
else
    report node "$node_state" 'manual: no Node 22+ candidate; install an official Node 22+ build on PATH'
fi
if [ "$node_state" = ok ] && has npm && npm --version >/dev/null 2>&1; then
    report npm ok 'available'
elif [ -n "$npm_package" ] && { [ "$node_state" = ok ] || "$node_candidate_ok"; }; then
    report npm missing "$(install_detail "$npm_package") (requires Node 22 or later)"
elif [ "$node_state" != ok ] && "$node_candidate_ok"; then
    report npm missing 'included in the planned Node package'
else
    report npm missing 'manual: put the npm supplied with a compatible Node installation on PATH'
fi
npm_tool openspec @fission-ai/openspec 1.17.0
npm_tool acpx acpx 0.23.0

detect_archon
tag=$(sed -n 's/^[[:space:]]*"version":[[:space:]]*"\([0-9.]*\)".*/v\1/p' "$skill/../../.claude-plugin/plugin.json")
read_plugin_inventory

plugin_action() {
    if [ -n "$1" ]; then printf update; else printf add; fi
}

for cli in claude codex agy; do
    has "$cli" && report "reviewer-$cli" ok 'CLI on PATH'
done

report_providers
report_binding_facts

forge_receipt=$(plugin_receipt "$forge_id")
forge_action=$(plugin_action "$forge_receipt")
forge_state=missing
if [ -n "$forge_receipt" ] || [ -n "$(plugin_receipt coleam00/Archon/plugins/forge-github)" ]; then
    forge_state=outdated
fi
if [ "$archon_state" = ok ]; then
    metadata=$(archon_probe forge metadata --data '{"host":"github.com"}') || metadata=''
    forge_version=$(printf '%s' "$metadata" | json_string version .result.value.version) || forge_version=''
    if [ "$archon_build" = source ]; then
        if version_at_least "$forge_version" 0.15.0; then
            report forge-github ok "source plugin $forge_version"
        else
            report forge-github incompatible 'source GitHub forge needs version 0.15 or later; update the Archon checkout'
        fi
    elif [ "$forge_receipt" = "forge v$archon_version" ] && version_at_least "$forge_version" 0.15.0; then
        report forge-github ok "$forge_version (v$archon_version)"
    else
        report forge-github "$forge_state" "archon plugin $forge_action $forge_id@v$archon_version"
    fi
else
    report forge-github "$forge_state" "archon plugin $forge_action $forge_id@v<running-archon-version>"
fi

pack_receipt=$(plugin_receipt "$pack_id")
if [ "$pack_receipt" = "workflow-pack $tag" ] && [ -n "$tag" ]; then
    report codagent-pack ok "$tag"
else
    pack_state=missing
    [ -z "$pack_receipt" ] || pack_state=outdated
    report codagent-pack "$pack_state" "archon plugin $(plugin_action "$pack_receipt") $pack_id@$tag"
fi

if [ ! -f "$HOME/.claude/skills/archon-cli/SKILL.md" ] || [ ! -f "$HOME/.agents/skills/archon-cli/SKILL.md" ]; then
    report archon-cli missing 'archon skill add "$HOME"'
elif [ -f "$HOME/.agent-workflows/archon-cli-refresh-pending" ]; then
    report archon-cli outdated 'archon skill add "$HOME" (refresh pending after an Archon install or upgrade)'
else
    report archon-cli ok 'installed at user scope'
fi

# Never print the variables or read a credential file. The vendor CLIs own
# their login probes and all of their output is discarded.
if [ -n "${GH_TOKEN:-}" ] || [ -n "${GITHUB_TOKEN:-}" ] ||
    { has gh && gh auth status --hostname github.com </dev/null >/dev/null 2>&1; } ||
    { [ "$archon_state" = ok ] && archon_probe forge check --data '{"host":"github.com","operations":[]}' >/dev/null; }; then
    report github-credential ok 'credential present'
else
    report github-credential needs-signin 'set GH_TOKEN or GITHUB_TOKEN, or use gh auth login --hostname github.com if installed'
fi

probe_origin_push() (
    # Preserve Git's SSH command and wrapper precedence. BatchMode is only
    # for the default SSH executable, since a wrapper may use other options.
    if [ -z "${GIT_SSH_COMMAND+x}${GIT_SSH+x}" ] && ! git config --get core.sshCommand >/dev/null; then
        export GIT_SSH_COMMAND='ssh -o BatchMode=yes'
    fi
    GIT_TERMINAL_PROMPT=0 GIT_ASKPASS=/usr/bin/false SSH_ASKPASS_REQUIRE=never \
        git push --dry-run --no-verify origin "$1"
)

if has git && git rev-parse --is-inside-work-tree 2>/dev/null | grep -qx true; then
    # Contact receive-pack without depending on a local commit, branch, or
    # fast-forward. The deletion refspec is only ever used in a dry run.
    push_probe=:refs/heads/codagent-setup-access-check
    if ! git remote get-url origin >/dev/null 2>&1; then
        report git-push needs-signin 'configure origin with git remote add origin <repository-url>, then check push access'
    elif probe_origin_push "$push_probe" </dev/null >/dev/null 2>&1; then
        report git-push ok 'origin accepted a dry-run push'
    else
        report git-push needs-signin "configure write access to origin and check with git push --dry-run --no-verify origin $push_probe"
    fi
fi

# A healthy server from the previous release remains pending until it is
# restarted by the user. Keep the comparison home-specific on subsequent runs.
if [ "$archon_build" = binary ] && has jq && has curl && [ -r "$archon_home/server.json" ] && [ -r "$archon_home/store-id" ]; then
    server_version=$(jq -er '.version | strings' "$archon_home/server.json" 2>/dev/null) || server_version=''
    server_port=$(jq -er '.port | select(type == "number" and floor == . and . >= 1 and . <= 65535)' "$archon_home/server.json" 2>/dev/null) || server_port=''
    server_host=$(jq -er '.host | strings | select(test("^[a-zA-Z0-9.:_-]+$"))' "$archon_home/server.json" 2>/dev/null) || server_host=''
    case $server_host in
        0.0.0.0 | ::) server_host=localhost ;;
        *:*) server_host="[$server_host]" ;;
    esac
    store_id=$(cat "$archon_home/store-id")
    if [ -n "$server_version" ] && [ -n "$server_port" ] && [ -n "$server_host" ] && [ -n "$store_id" ] &&
        curl -fsS --noproxy '*' --max-time 2 "http://$server_host:$server_port/api/health" 2>/dev/null |
            jq -e --arg id "$store_id" '.status == "ok" and .storeId == $id' >/dev/null 2>&1; then
        if [ "$server_version" = "$archon_version" ]; then
            report server-restart ok 'server on the running Archon release'
        else
            report server-restart outdated 'restart the running server manually through the serve skill'
        fi
    fi
fi

# The config is a non-credential YAML file. The skill inspects and edits the
# crosscheck list only, using the reviewer CLI inventory above.
if [ -f "$HOME/.agent-workflows/config.yaml" ]; then
    report reviewer-config ok 'config exists; check its crosscheck list'
else
    report reviewer-config missing 'no user crosscheck config'
fi

codex_plugin_ids() {
    # Without --available the list contains installed registrations only.
    if has jq; then
        jq -ser 'select(length == 1) | .[0].installed | arrays |
            select(all(.[]; (.pluginId | type) == "string")) | map(.pluginId) | join("\n")'
    elif has node; then
        node -e '
            const { installed } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
            if (!Array.isArray(installed) || !installed.every(entry => typeof entry?.pluginId === "string")) {
                process.exit(1);
            }
            console.log(installed.map(entry => entry.pluginId).join("\n"));
        '
    else
        return 1
    fi
}

# `codex plugin add` installs each plugin under <cache>/<marketplace>/<plugin>.
codex_cached_ids() {
    for dir in "${CODEX_HOME:-"$HOME/.codex"}"/plugins/cache/*/*/; do
        set -- "$dir"/*/
        [ -d "$1" ] || continue
        dir=${dir%/}
        marketplace=${dir%/*}
        printf '%s@%s\n' "${dir##*/}" "${marketplace##*/}"
    done
}

# The retired Agent Skills plugin. Its marketplace was named agent-skills only
# until 2026-03-31 and codagent after, so most installs are codagent@codagent.
retired_ids='codagent@codagent codagent@agent-skills'

if has codex; then
    codex_inventory=registered
    # The list also reads remote marketplaces, which can take well over 20
    # seconds on a first run or a slow network.
    if codex_plugins=$(bounded 60 codex plugin list --json); then
        codex_ids=$(printf '%s\n' "$codex_plugins" | codex_plugin_ids 2>/dev/null) || codex_inventory=failed
    elif [ "$?" -eq 124 ]; then
        codex_inventory=cache
        codex_ids=$(codex_cached_ids)
    else
        codex_inventory=failed
    fi
    if [ "$codex_inventory" = failed ]; then
        report codex-plugins incompatible 'cannot verify registrations; check codex plugin list --json and make jq or Node available'
    else
        installed_detail='installed on Codex'
        cached_absence=''
        cached_retirement=''
        if [ "$codex_inventory" = cache ]; then
            installed_detail='copy found in plugin cache; registration unverified'
            cached_absence='not found in plugin cache; registration unverified; '
            cached_retirement='cached retired plugin; confirm registration before running '
            # Outside Codex the list only looks for the retired plugin, and
            # the cache is enough to find it.
            if [ "$session" = codex ]; then
                report codex-plugins incompatible 'plugin list timed out; recheck codex plugin list --json in a new Codex session'
            fi
        fi
        if [ "$session" = codex ]; then
            for plugin in define-openspec-change codagent-archon; do
                if printf '%s\n' "$codex_ids" | grep -Fxq "$plugin@agent-workflows"; then
                    report "$plugin" ok "$installed_detail"
                else
                    report "$plugin" missing "${cached_absence}codex plugin add $plugin@agent-workflows"
                fi
            done
        fi
        for retired in $retired_ids; do
            if printf '%s\n' "$codex_ids" | grep -Fxq "$retired"; then
                report retired-codagent-codex incompatible "${cached_retirement}codex plugin remove $retired"
            fi
        done
    fi
fi

if has claude; then
    claude_plugins=$(claude plugin list --json </dev/null 2>/dev/null) || claude_plugins=''
    for retired in $retired_ids; do
        if printf '%s\n' "$claude_plugins" | grep -Fq "\"$retired\""; then
            report retired-codagent-claude incompatible "claude plugin uninstall $retired"
        fi
    done
fi
