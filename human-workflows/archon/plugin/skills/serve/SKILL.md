---
name: serve
description: Check, reuse, or start the Archon server for this Archon home. Stop it only on an explicit user request and confirmation.
---

# Serve the Archon review page

Use `serve.sh` next to this file. Run commands with the same Archon home as the workflow, respecting `ARCHON_HOME` when set. Use the address printed by the script. The default action is to ensure a server is running. For a request that only asks whether it is running, use `status`.

1. Run `sh <this skill's folder>/serve.sh status`. When the server is healthy for this home, report its address and reuse it, including one started by another session. If the script says the address belongs to another home or the listener is unrelated, say so without using or stopping it.
2. When asked to ensure a server and no healthy matching server exists, run `sh <this skill's folder>/serve.sh start`. Pass `--port <port>` to status or start when the user names a port. If another home or an unrelated listener holds that port, report it and leave it running. The script starts a detached process, waits for its health, and prints the address on success. The server stays running when the session ends. When starting fails, give the script's reason and next step once. Do not retry or guess an address. If the agent environment cannot keep a detached process alive, tell the user to run `archon serve` from a terminal.
3. Stop only if the user explicitly asks. Check status first, passing `--port <port>` if the user named one. If the reported server uses a different port, report both ports and leave it running. If no server is found for this home, say so and do nothing. If the status check cannot verify a recorded server, report that failure and leave it alone. Run `archon workflow status --all` for this home and name any active or paused runs. If the status read fails, report that and leave the server running. Ask for confirmation after listing the runs, or say there are none before asking. On confirmation, run `sh <this skill's folder>/serve.sh stop` with the same `--port <port>` option used for status, if any, and report its result. A decline or no answer leaves the server running. If the home or server changes before confirmation is acted on, check it and list its runs again.
