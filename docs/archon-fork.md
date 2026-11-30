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

- **Named resume.** Each of the implementor's steps continues the conversation the earlier steps left, so it sees what they did. On Codex a step continues the same thread in place while its starting turn is still the thread's latest, so it reads the prompt cache the previous step built. Any other attempt from the same point, such as a retry or one running at the same time, forks the thread instead. Claude and Pi fork at the start of each attempt. On Claude and Codex, a changed `output_format` schema misses the cache, because the schema is part of the cached prompt. Upstream Archon forks the named session itself on every resume. In workflows upstream can load, each resumed step sees less, and on Codex it starts a new thread and misses the cache.
  - Fork pull request: [A named resume continues one moving conversation, in place on Codex](https://github.com/Codagent-AI/Archon/pull/3).
  - Upstream: two open issues report the problem, [A chain of named resumes loses the turns of its middle steps](https://github.com/coleam00/Archon/issues/6470) and [A named resume on Codex starts a new thread and misses the prompt cache](https://github.com/coleam00/Archon/issues/6471). No fix yet.
- **HTML run files as pages.** Upstream Archon shows a run's files only as markdown or plain text. The fork serves an HTML file as a page, in a sandbox: the page can't run in Archon's origin or call Archon's API, and it loads images only from its own run's files. The review page is one of these pages.
  - Fork pull request: [feat: serve HTML run artifacts as sandboxed pages](https://github.com/Codagent-AI/Archon/pull/7).
  - Upstream: nothing matching. The open design issue [reviewable artifacts, with inline comments as structured gate input](https://github.com/coleam00/Archon/issues/3140) is related.
- **Answers from the review page.** The review page sends your feedback or your merge to the run's wait. While the run is paused at a wait that names a page, the fork serves that page with access to the run's attention and answer addresses, and to no others. HTML in the run's files that no wait names gets no such access. A browser keeps the access a page loaded with, so a tab opened during a wait that named it can still answer a later wait of the same run. The pack declares those pages with `wait.pages`. Upstream Archon's wait schema rejects that field at load time. This builds on the previous change.
  - Fork pull request: [Let an attention wait name the pages that may answer it](https://github.com/Codagent-AI/Archon/pull/8).
  - Upstream: nothing matching. The same design issue is related.
- **Reusable workflow blocks.** `codagent-implement-change` is a short workflow that includes one block per phase, such as the checklist, acceptance and the review package. A block continues the implementor's session that its caller passes it, names a shared output schema instead of copying it, and finds commands and scripts that several blocks share in the pack's `.shared/` folder.
  - Fork pull request: [Workflow blocks can reuse caller sessions, output schemas, and commands](https://github.com/Codagent-AI/Archon/pull/15).
  - Upstream: proposed as three pull requests, one per part, each of which applies to upstream on its own: [Blocks in a workflow pack can share command prompts](https://github.com/coleam00/Archon/pull/6478), [A packaged workflow can name a shared output schema](https://github.com/coleam00/Archon/pull/6479) and [An included block can continue its caller's agent session](https://github.com/coleam00/Archon/pull/6480). None is merged yet.
- **Resuming an answered review round.** Each answer on the review page lets the pack's review loop run one more round. If that round failed or was stopped and you resumed the run, upstream Archon didn't run the round again: the loop ended on the previous round's results, and the steps after it went on with them. The fork runs the round again.
  - Fork pull request: [A resumed loop_group re-runs an answered round that failed](https://github.com/Codagent-AI/Archon/pull/17).
  - Upstream: reported in [A resumed loop_group skips an answered round that failed and keeps the previous round's output](https://github.com/coleam00/Archon/issues/6481), with the same fix proposed in [A resumed loop_group re-runs an answered round that failed](https://github.com/coleam00/Archon/pull/6482). Not merged yet.

## Other changes

The pack doesn't need these, but they are in the fork.

- **Cleanup keeps recently finished runs.** Upstream's `archon workflow cleanup` already keeps a run whose start or latest active phase is recent. The fork also keeps a run that finished recently, so a long run isn't deleted just after it ends. [fix: age workflow run cleanup by completed_at](https://github.com/Codagent-AI/Archon/pull/6). Upstream has no issue for it.
- **Rerun a finished step on resume.** `archon workflow resume <run-id> --rerun <node-id>` runs that step, and every step after it, fresh instead of replaying its saved result. It's for an operator who has fixed what a step stopped on. [Rerun a finished node on workflow resume](https://github.com/Codagent-AI/Archon/pull/10). The upstream issue [targeted re-execution](https://github.com/coleam00/Archon/issues/2746) asks for this.
- **Page paths on Windows.** The pages above get forward-slash paths on Windows, so they open there. [fix: name artifact pages with forward slashes on Windows](https://github.com/Codagent-AI/Archon/pull/13).
- **Local-only by default.** With no `HOST` set, `archon serve` listens on 127.0.0.1 instead of every interface, unless Archon's login gates the API. Without the login, anyone on your network could reach the API and answer or approve your runs, review page included. To open the review page from another device, set `HOST=0.0.0.0` (the Docker image already does), and know that Archon's login needs Postgres. Startup logs the address and why. [fix: serve on localhost by default unless the login gates the API](https://github.com/Codagent-AI/Archon/pull/16). Upstream has no issue for it.

## In progress

- **Waiting on a parent its sub-run resumed.** When a sub-run finishes, the process that ran it continues the paused parent in place. Upstream Archon gives the parent no live owner while it runs there, so `archon workflow wait` on the parent reports `owner_lost` although the parent is still running. The fork publishes the parent's owner before the parent runs. [A parent resumed by its finishing sub-run publishes its live owner](https://github.com/Codagent-AI/Archon/pull/19), open. Upstream has no issue for it yet.
- **Script steps on a release binary's own Bun.** A compiled Archon binary runs the pack's bun script steps on the Bun built into it, so bun doesn't have to be on `PATH`. Running the fork from source, as Setup describes, needs bun anyway. [feat: run script steps on the binary's own bun](https://github.com/Codagent-AI/Archon/pull/12), a draft.
