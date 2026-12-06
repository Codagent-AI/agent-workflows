## Coverage Strategy

Specifications remain the source of unit-test requirements. This plan records only additional integration and end-to-end obligations, the acceptance testing envelope, and exceptional human-only obligations.

The change is for the human-workflows plugins: the new `codagent` plugin in `human-workflows/codagent/plugin`, the `codagent-archon` plugin in `human-workflows/archon/plugin`, and the finish step of the define plugin in `human-workflows/openspec/`. Tests cover code only. The skills, the docs and the manifests' text are static content, and no test reads them. The shell scripts `check.sh`, `serve.sh` and the change to `wait-run.sh` get no unit tests, as `wait-run.sh` has none, and the repository adds no new suite for them. The acceptance pass covers them.

## Integration Tests

### INTEG-1: define finish without `gh`
- Covers: the three modified requirements in `define-finish` (a pull request after the push, an unknown default branch, a failed pull request), including the no-`gh` and asked-from-the-remote scenarios.
- Boundary: the finish step against real git, a bare remote, and the fixture's fake `gh` and `openspec`.
- Setup: the fixture in `human-workflows/openspec/server/test/helpers.ts`, with the missing-`gh` path built so that no `/usr/bin/gh` can leak in on a CI runner, with a remote and a feature branch; one case with `gh` missing, one with `gh` present and `pr create` failing, one with no `origin/HEAD` recorded locally and no `gh`.
- Action: drive a define to the end and call `next_step`.
- Assertions: with `gh` missing the branch is pushed, no `gh` call is logged, the result gives the branch and its base and says to open the pull request, and it is not an error; with `gh` failing the result reports the failure once and the push stays; with no recorded default branch and no `gh` the default branch is read from the remote and the define goes on, and when that fails nothing is pushed.
- Execution: `human-workflows/openspec/server/test/finish.test.ts`, run by `npm run check` in `human-workflows/openspec/server`, which also checks that the committed bundle matches a fresh build.

## End-to-End Tests

No new automated end-to-end test is warranted. A real setup needs the fork's pre-built Archon, the pack install change, package installs on a machine and a live agent. That is too costly and slow for a test that runs on every change, and the dependencies do not exist yet. The acceptance pass covers it with a paid run in a fresh container.

## Acceptance Testing Envelope

- Environments and sandboxes: this checkout and its worktrees; a throwaway `HOME` for running `check.sh` with stub tools first on `PATH`, to produce each state; the real `archon` run by `serve.sh` on a non-default port (such as 3199) with a throwaway Archon home, to cover `serve`: start, reuse, a server for another home, the session that started it ending, and `stop`; a throwaway Claude Code config for installing `codagent` from this checkout as a marketplace, to confirm both dependencies arrive; and a fresh `ubuntu:22.04` container with none of the dependencies installed, where the pass installs Claude Code and the plugins from the README commands, then runs `/codagent:setup` through the real agent with headless calls: the first call to get the plan, a second call in the same session to approve it. Run one container at a time, because the machine has 16 GB of memory and Docker's VM has about 8 GB.
- Credentials and secrets: none are copied into the container. The user signs in to Claude Code inside the container once (HUMAN-1), and that login stays in the container. The pass never reads or prints a credential file or token.
- Authorized effects: live agent usage in the container, which is paid; real package installs inside the container; starting and stopping `archon serve` on the test port. Cleanup is required: remove the container, its image and its volumes, and stop the test server.
- Off limits: the user's own `~/.archon`, `~/.claude`, `~/.codex` and `~/.agent-workflows`; the server on port 3090 and any other session's processes; Chrome and candidate-server processes another session started; any other container, image or volume; installing anything on the user's machine outside the container.
- Permitted substitutes: a stub `archon` in the container, answering only `version` (with the marker), `provider add`, `plugin add`, `skill add` and `telemetry status`, for the steps that depend on the fork's pre-built release, its version marker and the pack install change, none of which exist yet; everything else installs for real. A run with the stub is provisional and is expected to report incomplete, with the sign-ins listed. A second run on the same container must change nothing, and a run with one install made to fail must stop there and continue on the next run. A stock package manager mirror may stand in when the network blocks a package. When the dependencies land, the same test runs again with no stub.
- Known risk areas: package manager coverage and installs that need `sudo`; a detached server not surviving a Codex sandbox, which the pass checks on both CLIs by ending the session that started it; Node 22 on a package manager that offers an older Node, such as `ubuntu:22.04`; the clash between the two plugins' `setup` skill names on Codex; the check that tells the fork from a stock Archon, which depends on a marker that does not exist yet; and the first start of `archon serve`, which downloads the server first.

## Human-Only Testing

### HUMAN-1: sign in to Claude Code inside the test container
- Reason: the login is the user's personal credential, and the pass does not copy credential files or hold a token.
- Prerequisites: the pass has built the container with Claude Code installed and every other dependency missing.
- Instructions: attach to the container with `docker exec -it <container> bash`, run `claude`, finish the sign-in, then exit.
- Required decision or observation: tell the pass the sign-in is done, so it can drive the paid run.

### HUMAN-2: first run on a clean macOS account, with Claude Code and with Codex
- A subset of the release tracker's clean-machine run-through (Claude Code on macOS, Codex on macOS, and Linux, each from define to an accepted pull request). The full run belongs to release testing. This change's own acceptance is the provisional pass with the stub `archon`, and HUMAN-2 stays open until the dependencies land.
- Reason: an agent cannot create a fresh macOS account, and the test needs the user's own logins.
- Prerequisites: the acceptance pass has passed in the container, and the fork's pre-built release, its version marker, the pack install change and the release process have landed.
- Instructions: on a fresh account, follow the README's install commands, run `setup`, approve the plan, finish the sign-ins it lists, then define a small change and run it to the review page. Do it once with Claude Code and once with Codex.
- Required decision or observation: whether `setup` reported ready, whether the review page's Send button continued the run, and anything that confused you. It does not replace the tracker's full run-through.

## Coverage Map

| Requirement or journey | INTEG | E2E | HUMAN |
| --- | --- | --- | --- |
| A pull request is opened after the push, with or without `gh` | INTEG-1 | — | — |
| An unknown default branch is not pushed, and is asked from the remote | INTEG-1 | — | — |
| A failed pull request is reported once | INTEG-1 | — | — |
| A new user's setup, from install to ready | — | — | HUMAN-1, HUMAN-2 |
| Setup stops at the first failure, declines cleanly and re-runs with no change | — | — | Acceptance pass |
| `serve` reuses, starts, survives its session and stops only its own home's server | — | — | Acceptance pass |
| An answer nothing continues warns once | — | — | Acceptance pass |
