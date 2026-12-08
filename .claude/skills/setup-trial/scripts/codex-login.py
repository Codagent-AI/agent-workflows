"""Write this machine's Codex login to stdout as an auth.json with no refresh token,
the way the Fly eval launcher hands it over. Never run this to a terminal; pipe it
into the container. The launcher lives in an agent-evals checkout: AGENT_EVALS_DIR,
default ~/codagent/agent-evals.
"""
import datetime
import os
import sys

if sys.stdout.isatty():
    sys.exit("refusing to write a login to a terminal")

evals = os.environ.get("AGENT_EVALS_DIR") or os.path.expanduser("~/codagent/agent-evals")
launcher = os.path.join(evals, "evals/agent-runner/archon-fly/launcher")
if not os.path.isdir(launcher):
    sys.exit(f"no Fly launcher at {launcher}; set AGENT_EVALS_DIR")
sys.path.insert(0, launcher)
from fly_eval.codex_login import MINIMUM_LIFETIME_SECONDS, delivered_login  # noqa: E402

login = delivered_login(MINIMUM_LIFETIME_SECONDS)
sys.stdout.buffer.write(login.login_file(datetime.datetime.now(datetime.UTC)))
