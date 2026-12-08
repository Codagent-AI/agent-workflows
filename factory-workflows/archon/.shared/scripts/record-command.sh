#!/bin/sh

fail() {
  printf '%s\n' "record-command: $*" >&2
  exit 1
}

[ "$#" -eq 3 ] || fail 'supply exactly one evidence name'
worktree=$1
round=$2
name=$3
(
  LC_ALL=C
  case $name in
    ''|[.-]*|*[!a-zA-Z0-9._-]*|*.txt|*.record) exit 1 ;;
  esac
) || fail 'invalid evidence name'

output=$round/$name.txt
record=$round/$name.record
lock=$round/.$name.capture
mkdir -p "$round" || exit 1
mkdir "$lock" || fail 'evidence name is already in use'
trap 'rm -f "$lock/record"; rmdir "$lock"' 0
trap 'exit 1' HUP INT TERM
if [ -e "$output" ] || [ -L "$output" ] || [ -e "$record" ] || [ -L "$record" ]; then
  fail 'evidence name is already in use'
fi

# The sentinel protects trailing newlines from command substitution.
command=$(cat && printf '.') || exit 1
command=${command%.}
[ -n "$command" ] || fail 'supply a command on standard input'
revision=$(git -C "$worktree" rev-parse HEAD) || exit 1
runner=sh
if command -v bash >/dev/null 2>&1; then
  runner=bash
fi

# Send only the command status back through the substitution. tee streams the
# combined output to the file and to the recorder's original stdout.
exec 3>&1
status=$(
  {
    {
      "$runner" -c "$command" </dev/null 2>&1 3>&- 4>&-
      printf '%s\n' "$?" >&4
    } | tee "$output" >&3
  } 4>&1
) || fail 'could not save command output'

# An invalid Git directory keeps the hash independent of the caller's repo,
# including repos using SHA-256. The input is always hashed without filters.
checksum=$(GIT_DIR=/dev/null git hash-object --no-filters --stdin <"$output") || exit 1
(
  LC_ALL=C
  printf '%s\n%s\n%s\n%s\n%s' "$status" "$revision" "$checksum" "${#command}" "$command"
) >"$lock/record" || exit 1
mv "$lock/record" "$record" || exit 1
exit "$status"
