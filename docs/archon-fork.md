---
title: The Archon fork
group: Reference
order: 3
description: What the Codagent-AI fork of Archon changes, which of its changes the pack needs, and where each stands upstream.
---

# The Archon fork

The pack runs on the [Codagent-AI fork of Archon](https://github.com/Codagent-AI/Archon), on its `dev` branch. The fork is upstream Archon's `dev` plus the changes on this page. It takes every upstream change. When upstream gains its own version of a fork change, the fork switches to upstream's code and the change leaves this page.

[Setup](setup.md#install-archon) says how to install the fork.

## Changes the pack needs

- **Codex continues a named session in place.** Each of the implementor's steps continues the conversation the earlier steps left, so it sees what they did. Upstream Archon now does this too: a named resume forks the session from the newest earlier step, in the workflow's graph, that continued it. On Codex a fork starts a new thread, which misses the prompt cache the previous step built. The fork continues the same thread in place instead, when the turn the step starts from is still the thread's latest and no other attempt holds the thread. A retry, a structured-output reask, and every attempt after one that timed out or was cancelled fork the thread, as upstream does. Claude and Pi fork at the start of each attempt, as upstream does. On Claude and Codex, a changed `output_format` schema misses the cache, because the schema is part of the cached prompt, so the pack's steps on one session all return one schema.
  - Fork pull requests: [A named resume continues one moving conversation, in place on Codex](https://github.com/Codagent-AI/Archon/pull/3), rebuilt on upstream's rule in [Merge upstream dev: named resume on upstream's chaining rule, Codex in-place kept](https://github.com/Codagent-AI/Archon/pull/22).
  - Upstream: [A named resume on Codex starts a new thread and misses the prompt cache](https://github.com/coleam00/Archon/issues/6471) is open, with no fix yet. The rest of the original problem, [A chain of named resumes loses the turns of its middle steps](https://github.com/coleam00/Archon/issues/6470), is fixed by [A chain of named resumes continues each middle step's turns](https://github.com/coleam00/Archon/pull/6760).
- **HTML run files as pages.** Upstream Archon shows a run's files only as markdown or plain text. The fork serves an HTML file as a page, in a sandbox: the page can't run in Archon's origin or call Archon's API, and it loads images only from its own run's files. The review page is one of these pages.
  - Fork pull request: [feat: serve HTML run artifacts as sandboxed pages](https://github.com/Codagent-AI/Archon/pull/7).
  - Upstream: nothing matching. The open design issue [reviewable artifacts, with inline comments as structured gate input](https://github.com/coleam00/Archon/issues/3140) is related.
- **Answers from the review page.** The review page sends your feedback or your merge to the run's wait. While the run is paused at a wait that names a page, the fork serves that page with access to the run's attention and answer addresses, and to no others. HTML in the run's files that no wait names gets no such access. A browser keeps the access a page loaded with, so a tab opened during a wait that named it can still answer a later wait of the same run. The pack declares those pages with `wait.pages`. Upstream Archon's wait schema rejects that field at load time. This builds on the previous change.
  - Fork pull request: [Let an attention wait name the pages that may answer it](https://github.com/Codagent-AI/Archon/pull/8).
  - Upstream: nothing matching. The same design issue is related.
- **Blocks continue the caller's session.** `codagent-implement-change` is a short workflow that includes one block per phase, such as the checklist, acceptance and the review package. Each block continues the implementor's session that its caller passes it as a session input. In upstream Archon, `context.resume` in a block can name only the block's own steps. The commands and output schemas the blocks share from the pack's `.shared/` folder run on upstream's code, from [Blocks in a workflow pack can share command prompts and output schemas](https://github.com/coleam00/Archon/pull/6655).
  - Fork pull requests: [Workflow blocks can reuse caller sessions, output schemas, and commands](https://github.com/Codagent-AI/Archon/pull/15), with two fixes from the upstream review in [Block composition: two fixes from the upstream review](https://github.com/Codagent-AI/Archon/pull/18). [Merge upstream dev (v0.18.0 and later)](https://github.com/Codagent-AI/Archon/pull/21) replaced the fork's shared commands and schemas with upstream's.
  - Upstream: proposed in [An included block can continue its caller's agent session](https://github.com/coleam00/Archon/pull/6480), open and waiting on the maintainer's design review.

## Other changes

The pack doesn't need these, but they are in the fork.

- **Cleanup keeps recently finished runs.** Upstream's `archon workflow cleanup` already keeps a run whose start or latest active phase is recent. The fork also keeps a run that finished recently, so a long run isn't deleted just after it ends. [fix: age workflow run cleanup by completed_at](https://github.com/Codagent-AI/Archon/pull/6). Upstream has no issue for it.
- **Rerun a finished step on resume.** `archon workflow resume <run-id> --rerun <node-id>` runs that step, and every step after it, fresh instead of replaying its saved result. It's for an operator who has fixed what a step stopped on. [Rerun a finished node on workflow resume](https://github.com/Codagent-AI/Archon/pull/10). The upstream issue [targeted re-execution](https://github.com/coleam00/Archon/issues/2746) asks for this.
- **Page paths on Windows.** The pages above get forward-slash paths on Windows, so they open there. [fix: name artifact pages with forward slashes on Windows](https://github.com/Codagent-AI/Archon/pull/13).
- **Local-only by default.** With no `HOST` set, `archon serve` listens on 127.0.0.1 instead of every interface, unless Archon's login gates the API. Without the login, anyone on your network could reach the API and answer or approve your runs, review page included. To open the review page from another device, set `HOST=0.0.0.0` (the Docker image already does), and know that Archon's login needs Postgres. Startup logs the address and why. [fix: serve on localhost by default unless the login gates the API](https://github.com/Codagent-AI/Archon/pull/16). Upstream has no issue for it.
- **Waiting on a parent its sub-run resumed.** When a sub-run finishes, the process that ran it continues the paused parent in place. Upstream Archon gives the parent no live owner while it runs there, so `archon workflow wait` on the parent reports `owner_lost` although the parent is still running. The fork publishes the parent's owner before the parent runs. [A parent resumed by its finishing sub-run publishes its live owner](https://github.com/Codagent-AI/Archon/pull/19). On Windows this relies on [On Windows, a run's endpoint already in use reports the run as owned](https://github.com/Codagent-AI/Archon/pull/20), which makes a busy endpoint mean the run is owned, as it already did on Unix. Upstream has no issue for it.

## In progress

- **Script steps on a release binary's own Bun.** A compiled Archon binary runs the pack's bun script steps on the Bun built into it, so bun doesn't have to be on `PATH`. Upstream Archon starts the `bun` it finds on `PATH`, and a pack can't change that: a script step names only its runtime. The pack needs this change for anyone who installs a release binary, because setup doesn't install bun. Running the fork from source, as Setup describes, needs bun anyway.
  - Fork pull request: [feat: run script steps on the binary's own bun](https://github.com/Codagent-AI/Archon/pull/12).
  - Upstream: not proposed yet. Once it merges in the fork, the plan is to open a pull request upstream, since it helps any pack with bun script steps.
