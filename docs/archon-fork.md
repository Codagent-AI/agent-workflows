---
title: The Archon fork
group: Reference
order: 3
description: What the Codagent-AI fork of Archon changes, which of its changes the pack needs, and where each stands upstream.
---

# The Archon fork

The pack runs on the [Codagent-AI fork of Archon](https://github.com/Codagent-AI/Archon), on its `dev` branch. The fork is upstream Archon's `dev` plus the changes on this page. It takes every upstream change. When upstream gains its own version of a fork change, the fork switches to upstream's code and the change leaves this page.

[Setup](setup.md#install-archon) explains installing the fork release binary and running the fork from source.

## Changes the pack needs

- **Codex continues a named session in place.** Each of the implementor's steps continues the conversation the earlier steps left, so it sees what they did. Upstream Archon now does this too: a named resume forks the session from the newest earlier step, in the workflow's graph, that continued it. On Codex a fork starts a new thread, which misses the prompt cache the previous step built. The fork continues the same thread in place instead, when the turn the step starts from is still the thread's latest and no other attempt holds the thread. A retry, a structured-output reask, and every attempt after one that timed out or was cancelled fork the thread, as upstream does. Claude and Pi fork at the start of each attempt, as upstream does. On Claude and Codex, a changed `output_format` schema misses the cache, because the schema is part of the cached prompt, so the pack's steps on one session all return one schema.
  - Fork pull requests: [A named resume continues one moving conversation, in place on Codex](https://github.com/Codagent-AI/Archon/pull/3), rebuilt on upstream's rule in [Merge upstream dev: named resume on upstream's chaining rule, Codex in-place kept](https://github.com/Codagent-AI/Archon/pull/22). [Merge upstream dev (bdfa00f1b) into the fork](https://github.com/Codagent-AI/Archon/pull/31) also records the step's checkpoint with its session, so it survives upstream's resume after a failure.
  - Upstream: [A named resume on Codex starts a new thread and misses the prompt cache](https://github.com/coleam00/Archon/issues/6471) is open, with no fix yet. The rest of the original problem, [A chain of named resumes loses the turns of its middle steps](https://github.com/coleam00/Archon/issues/6470), is fixed by [A chain of named resumes continues each middle step's turns](https://github.com/coleam00/Archon/pull/6760).
- **HTML run files as pages.** Upstream Archon shows a run's files only as markdown or plain text. The fork serves an HTML file as a page, in a sandbox: the page can't run in Archon's origin or call Archon's API, and it loads images only from its own run's files. The review page is one of these pages.
  - Fork pull request: [feat: serve HTML run artifacts as sandboxed pages](https://github.com/Codagent-AI/Archon/pull/7).
  - Upstream: nothing matching. The open design issue [reviewable artifacts, with inline comments as structured gate input](https://github.com/coleam00/Archon/issues/3140) is related.
- **Answers from the review page.** The review page sends your feedback or your merge to the run's wait. While the run is paused at a wait that names a page, the fork serves that page with access to the run's attention and answer addresses, and to no others. HTML in the run's files that no wait names gets no such access. A browser keeps the access a page loaded with, so a tab opened during a wait that named it can still answer a later wait of the same run. The pack declares those pages with `wait.pages`. Upstream Archon's wait schema rejects that field at load time. This builds on the previous change.
  - Fork pull request: [Let an attention wait name the pages that may answer it](https://github.com/Codagent-AI/Archon/pull/8).
  - Upstream: nothing matching. The same design issue is related.
- **Script steps on a release binary's own Bun.** A compiled Archon binary runs the pack's bun script steps on the Bun built into it, so bun doesn't have to be on `PATH`. Upstream Archon starts the `bun` it finds on `PATH`, and a pack can't change that: a script step names only its runtime. The pack needs this change for anyone who installs a release binary, because setup doesn't install bun. Running the fork from source, as Setup describes, needs bun anyway.
  - Fork pull request: [feat: run script steps on the binary's own bun](https://github.com/Codagent-AI/Archon/pull/12).
  - Upstream: proposed in [A compiled binary runs bun script steps on its own Bun](https://github.com/coleam00/Archon/pull/7391), for the issue [A release binary needs Bun on PATH to run bun script steps](https://github.com/coleam00/Archon/issues/7390). The maintainer agreed with the approach and started a full review. All the changes from the first round of review are in, and it waits for another look.

## Other changes

The pack doesn't need these, but they are in the fork.

- **Rerun a finished step on resume.** `archon workflow resume --run <run-id> --rerun <node-id>` runs that step, and every step after it, fresh instead of replaying its saved result. Repeat `--rerun` to name more than one step. Only the CLI does this: the web UI's resume doesn't. It's for an operator who has fixed what a step stopped on. [Rerun a finished node on workflow resume](https://github.com/Codagent-AI/Archon/pull/10), carried onto upstream's resume command in [Merge upstream dev (after v0.19.0) into the fork](https://github.com/Codagent-AI/Archon/pull/28). The upstream issue [targeted re-execution](https://github.com/coleam00/Archon/issues/2746) asks for this, and has a comment describing the fork's version.
- **Page paths on Windows.** The pages above get forward-slash paths on Windows, so they open there. [fix: name artifact pages with forward slashes on Windows](https://github.com/Codagent-AI/Archon/pull/13).
- **The fork's own releases.** Fork releases are tagged `v<upstream version>+codagent.<N>`, with macOS and Linux binaries and an install script. The fork's Archon downloads its server, web UI, providers and first-party plugins from the fork's releases, and checks the fork for updates. `archon version --json` reports the `codagent` distribution and whether it is a release binary or a source build, so a tool can tell the fork from upstream Archon. The fork ships no analytics key, so it sends no usage events by default. [Prepare the first Codagent Archon fork release](https://github.com/Codagent-AI/Archon/pull/23) and [Release workflow for Codagent fork tags](https://github.com/Codagent-AI/Archon/pull/24). This is the fork's own, not for upstream.
