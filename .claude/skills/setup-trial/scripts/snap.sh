#!/bin/bash
# Print what setup could change in the container, for a before/after diff.
# Usage: snap.sh <container>
docker exec "$1" bash -lc '
for t in git jq cloc node npm openspec acpx archon claude codex; do printf "%s=%s\n" "$t" "$(command -v $t || echo -)"; done
echo "packages=$(dpkg -l | grep -c ^ii)"
ls -1 ~/.local/bin 2>/dev/null | sed "s/^/local-bin:/"
for d in ~/.archon ~/.agent-workflows ~/.claude/skills/archon-cli ~/.agents/skills/archon-cli ~/.codex/plugins; do [ -e "$d" ] && echo "exists:$d"; done
find ~/.archon ~/.agent-workflows -maxdepth 2 2>/dev/null | sort | sed "s/^/file:/"
for f in ~/.archon/config.yaml ~/.agent-workflows/config.yaml; do [ -e "$f" ] && echo "sum:$f $(md5sum < "$f" | cut -c1-12)"; done
claude plugin list 2>/dev/null | grep -E "@agent-workflows" || true
'
