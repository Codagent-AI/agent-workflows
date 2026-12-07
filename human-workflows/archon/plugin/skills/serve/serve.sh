#!/bin/sh
# Usage: serve.sh {status|start|stop} [--port PORT]
set -u

home=${ARCHON_HOME:-"$HOME/.archon"}
case $home in '~/'*) home=$HOME/${home#??} ;; esac
if [ "${ARCHON_DOCKER:-}" = true ] || [ "${WORKSPACE_PATH:-}" = /workspace ] ||
    { [ "$HOME" = /root ] && [ -n "${WORKSPACE_PATH:-}" ]; }; then
    home=/.archon
fi
case $home in /*) ;; *) home=$PWD/$home ;; esac
record=$home/server.json
log=$home/codagent-serve.log

command -v jq >/dev/null 2>&1 || { printf 'jq is required. Run codagent:setup.\n' >&2; exit 2; }
command -v curl >/dev/null 2>&1 || { printf 'Install curl or put it on PATH to check the Archon server.\n' >&2; exit 2; }

record_status() {
    if [ ! -f "$record" ]; then
        printf 'No server recorded for %s.\n' "$home"
        return 1
    fi
    store_id=$(cat "$home/store-id" 2>/dev/null) || store_id=''
    if [ -z "$store_id" ] || ! fields=$(jq -er '
        select(.host | type == "string" and test("^[a-zA-Z0-9.:_-]+$"))
        | select(.port | type == "number" and floor == . and . >= 1 and . <= 65535)
        | select(.pid | type == "number" and floor == . and . > 1)
        | [.host, .port, .pid, (.storeId // "-")] | @tsv
    ' "$record" 2>/dev/null); then
        printf 'No usable discovery record for %s.\n' "$home"
        return 1
    fi
    IFS="$(printf '\t')" read -r host port pid record_store <<EOF_RECORD
$fields
EOF_RECORD
    case $host in
        0.0.0.0 | ::) host=localhost ;;
        *:*) host="[$host]" ;;
    esac
    address=http://$host:$port
    if ! health=$(curl -fsS --noproxy '*' --max-time "${1:-2}" "$address/api/health" 2>/dev/null); then
        printf 'No Archon health response at %s for %s.\n' "$address" "$home"
        return 1
    fi
    health_store=$(printf '%s' "$health" | jq -er 'select(.status == "ok") | .storeId | strings' 2>/dev/null) || health_store=''
    if [ -z "$health_store" ]; then
        printf 'The listener at %s did not identify an Archon store.\n' "$address"
        return 1
    fi
    if [ "$health_store" != "$store_id" ] || [ "$record_store" != "$store_id" ]; then
        printf 'The server at %s serves another Archon home.\n' "$address"
        return 1
    fi
    printf '%s\n' "$address"
}

target_port() {
    case $# in
        0) requested_port=${PORT:-${ARCHON_DEV_SERVER_PORT:-3090}} ;;
        2) [ "$1" = --port ] || usage; requested_port=$2 ;;
        *) usage ;;
    esac
    case $requested_port in '' | *[!0-9]*) usage ;; esac
    [ "$requested_port" -ge 1 ] && [ "$requested_port" -le 65535 ] || usage
}

# A listener for another home cannot have a discovery record in this one.
# curl's peer address distinguishes a connected TCP listener from no listener,
# even if it returns an HTTP error or never completes the HTTP handshake.
status() {
    if discovery=$(record_status); then printf '%s\n' "$discovery"; return 0; fi
    probe_host=${HOST:-127.0.0.1}
    case $probe_host in
        0.0.0.0) probe_host=127.0.0.1 ;;
        ::) probe_host='[::1]' ;;
        *:*) probe_host="[$probe_host]" ;;
    esac
    probe_address=http://$probe_host:$requested_port
    health_complete=false
    if response=$(curl -fsS --noproxy '*' --max-time 2 -w '\n%{remote_ip}' "$probe_address/api/health" 2>/dev/null); then
        health_complete=true
    fi
    newline='
'
    if [ -z "${response##*"$newline"}" ]; then
        printf '%s\n' "$discovery"
        return 1
    fi
    peer_store=''
    if "$health_complete"; then
        peer_store=$(printf '%s' "${response%"$newline"*}" | jq -er 'select(.status == "ok") | .storeId | strings' 2>/dev/null) || peer_store=''
    fi
    home_store=$(cat "$home/store-id" 2>/dev/null) || home_store=''
    if [ -z "$peer_store" ]; then
        printf 'A listener at %s did not identify an Archon store. Free the port or specify another port.\n' "$probe_address"
    elif [ "$peer_store" != "$home_store" ]; then
        printf 'The server at %s serves another Archon home. Specify another port.\n' "$probe_address"
    else
        printf '%s\n' "$probe_address"
        return 0
    fi
    return 3
}

start() {
    if initial=$(status); then
        printf '%s\n' "$initial"
        return 0
    else
        probe_exit=$?
    fi
    printf '%s\n' "$initial" >&2
    [ "$probe_exit" -ne 3 ] || return 1
    archon=$(command -v archon) || { printf 'Archon is missing. Run codagent:setup.\n' >&2; return 1; }
    umask 077
    mkdir -p "$home" || return 1
    lock=$home/.codagent-serve-start
    if ! mkdir "$lock" 2>/dev/null; then
        printf 'A serve start holds %s. Check status or clear the lock if that start has ended.\n' "$lock" >&2
        return 1
    fi
    trap 'rmdir "$lock"' 0
    trap 'exit 1' HUP INT TERM
    # A previous concurrent start may have completed before we got the lock.
    if initial=$(status); then
        printf '%s\n' "$initial"
        return 0
    elif [ "$?" -eq 3 ]; then
        printf '%s\n' "$initial" >&2
        return 1
    fi

    # A home-level server uses Archon's regular default port regardless of
    # the repository or worktree that asked for it.
    cd "$home" || return 1
    export ARCHON_HOME="$home"

    version=$(ARCHON_TELEMETRY_DISABLED=1 "$archon" version --json </dev/null 2>/dev/null) || version=''
    build=$(printf '%s' "$version" | jq -er '.build | strings' 2>/dev/null) || build=''
    if [ "$build" != source ] && ! "$archon" serve --download-only </dev/null >>"$log" 2>&1; then
        printf 'Archon server download failed. See %s and try archon serve --download-only.\n' "$log" >&2
        return 1
    fi

    if command -v setsid >/dev/null 2>&1; then
        setsid "$archon" serve "$@" </dev/null >>"$log" 2>&1 &
    elif command -v perl >/dev/null 2>&1; then
        perl -MPOSIX -e 'POSIX::setsid() >= 0 or die "setsid: $!"; exec { $ARGV[0] } @ARGV or die "exec: $!"' \
            "$archon" serve "$@" </dev/null >>"$log" 2>&1 &
    else
        printf 'Cannot detach Archon. Start archon serve from a terminal.\n' >&2
        return 1
    fi

    deadline=$(($(date +%s) + 60))
    while remaining=$((deadline - $(date +%s))) && [ "$remaining" -gt 0 ]; do
        [ "$remaining" -le 2 ] || remaining=2
        if record_status "$remaining" >/dev/null; then printf '%s\n' "$address"; return 0; fi
        [ "$(date +%s)" -lt "$deadline" ] && sleep 1
    done
    printf 'Archon did not become healthy. See %s, or try archon serve from a terminal.\n' "$log" >&2
    return 1
}

is_serve_process() {
    executable=$(ps -p "$pid" -o comm=) || return 1
    command_line=$(ps -ww -p "$pid" -o command=) || return 1
    case ${executable##*/} in
        archon | archon-server-* | bun) ;;
        *) return 1 ;;
    esac
    case $command_line in
        archon\ serve | archon\ serve\ * | */archon\ serve | */archon\ serve\ *) return 0 ;;
        */archon-server-*\ --cli-version\ * | */packages/server/src/bin.ts\ --cli-version\ *)
            # The real fork records its listening child. Require its parent
            # to be the release CLI or the Bun source wrapper running serve.
            parent=$(ps -p "$pid" -o ppid= | tr -d '[:space:]')
            [ -n "$parent" ] || return 1
            launcher=$(ps -ww -p "$parent" -o command=) || return 1
            case $launcher in
                archon\ serve | archon\ serve\ * | */archon\ serve | */archon\ serve\ * | \
                    */packages/cli/src/cli.ts\ serve | */packages/cli/src/cli.ts\ serve\ *) return 0 ;;
            esac ;;
    esac
    return 1
}

stop() {
    target_port "$@"
    if [ ! -e "$record" ]; then
        status >/dev/null
        if [ "$?" -ne 1 ]; then
            printf 'A listener answered for the requested port. Cannot verify the Archon process for %s without its discovery record.\n' "$home" >&2
            return 1
        fi
        printf 'No running server found for %s.\n' "$home"
        return 0
    fi
    if ! record_status >/dev/null; then
        printf 'Cannot verify the Archon server for %s. No stop signal sent.\n' "$home" >&2
        return 1
    fi
    if [ "$#" -ne 0 ] && [ "$port" -ne "$requested_port" ]; then
        printf 'The server for %s listens on port %s, but you requested port %s. No stop signal sent.\n' \
            "$home" "$port" "$requested_port" >&2
        return 1
    fi
    if ! is_serve_process || ! jq -e --argjson pid "$pid" --arg id "$store_id" --argjson port "$port" \
        '.pid == $pid and .storeId == $id and .port == $port' "$record" >/dev/null 2>&1; then
        printf 'Could not verify the recorded Archon serve process for %s.\n' "$home" >&2
        return 1
    fi
    kill -TERM "$pid" || return 1
    printf 'Sent a stop signal to Archon at %s.\n' "$address"
}

usage() {
    printf 'Usage: %s {status|start|stop} [--port PORT]\n' "$0" >&2
    exit 64
}

case ${1:-} in
    status) shift; target_port "$@"; status ;;
    start) shift; target_port "$@"; start "$@" ;;
    stop) shift; stop "$@" ;;
    *) usage ;;
esac
