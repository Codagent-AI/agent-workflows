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

- **Named resume.** The implementor's steps continue one session in place, so each step sees the earlier steps and reads the provider's prompt cache. Upstream Archon forks the session on a named resume. In workflows upstream can load, each resumed step sees less and costs more.
  - Fork pull request: [A named resume continues one moving conversation, in place on Codex](https://github.com/Codagent-AI/Archon/pull/3).
  - Upstream: two open issues report the problem, [A chain of named resumes loses the turns of its middle steps](https://github.com/coleam00/Archon/issues/6470) and [A named resume on Codex starts a new thread and misses the prompt cache](https://github.com/coleam00/Archon/issues/6471). No fix yet.
- **HTML run files as pages.** Upstream Archon shows a run's files only as markdown or plain text. The fork serves an HTML file as a page, in a sandbox: the page can't run in Archon's origin or call Archon's API, and it loads images only from its own run's files. The review page is one of these pages.
  - Fork pull request: [feat: serve HTML run artifacts as sandboxed pages](https://github.com/Codagent-AI/Archon/pull/7).
  - Upstream: nothing matching. The open design issue [reviewable artifacts, with inline comments as structured gate input](https://github.com/coleam00/Archon/issues/3140) is related.
- **Answers from the review page.** The review page sends your feedback or your merge to the run's wait. The fork lets only the pages the wait names reach the wait's attention and answer addresses, so no other HTML in the run's files can answer or merge. The pack declares those pages with `wait.pages`. Upstream Archon's wait schema rejects that field at load time. This builds on the previous change.
  - Fork pull request: [Let an attention wait name the pages that may answer it](https://github.com/Codagent-AI/Archon/pull/8).
  - Upstream: nothing matching. The same design issue is related.

## Other changes

The pack doesn't need these, but they are in the fork.

- **Cleanup keeps recently finished runs.** Upstream's `archon workflow cleanup` already keeps a run whose start or latest active phase is recent. The fork also keeps a run that finished recently, so a long run isn't deleted just after it ends. [fix: age workflow run cleanup by completed_at](https://github.com/Codagent-AI/Archon/pull/6). Upstream has no issue for it.
- **Rerun a finished step on resume.** `archon workflow resume <run-id> --rerun <node-id>` runs that step, and every step after it, fresh instead of replaying its saved result. It's for an operator who has fixed what a step stopped on. [Rerun a finished node on workflow resume](https://github.com/Codagent-AI/Archon/pull/10). The upstream issue [targeted re-execution](https://github.com/coleam00/Archon/issues/2746) asks for this.
- **Page paths on Windows.** The pages above get forward-slash paths on Windows, so they open there. [fix: name artifact pages with forward slashes on Windows](https://github.com/Codagent-AI/Archon/pull/13).

## In progress

- **Script steps on a release binary's own Bun.** A compiled Archon binary runs the pack's bun script steps on the Bun built into it, so bun doesn't have to be on `PATH`. Running the fork from source, as Setup describes, needs bun anyway. [feat: run script steps on the binary's own bun](https://github.com/Codagent-AI/Archon/pull/12), a draft.
- **Reusable workflow blocks.** A pack author writes a shared step once: a command file, an output schema named instead of copied, and an included block that continues the caller's agent session. A coming rewrite of the pack's workflows uses it. [Workflow blocks can reuse caller sessions, output schemas, and commands](https://github.com/Codagent-AI/Archon/pull/15), a draft.
