# agent-workflows

## 0.0.4

### Patch Changes

- [#94](https://github.com/Codagent-AI/agent-workflows/pull/94) Setup shows its plan as one table that says what each item is, why Codagent needs it and how it is installed, and leaves out what needs no action. It installs npm tools from the public npm registry, so a company registry behind a VPN no longer hangs them, and a slow Codex plugin list no longer holds up setup from Claude Code.

## 0.0.3

### Minor Changes

- [#91](https://github.com/Codagent-AI/agent-workflows/pull/91) New `codagent` plugin for Claude Code and Codex: its `setup` skill checks the machine, shows one plan for approval, installs and configures what Codagent needs (Node, OpenSpec, acpx, the Codagent Archon release 0.18.0+codagent.1 or later, the pack, the companion plugins and the crosscheck reviewer), and reports whether you are ready. `codagent-archon` adds a `serve` skill that checks, reuses or starts the Archon server for review pages.

### Patch Changes

- [#75](https://github.com/Codagent-AI/agent-workflows/pull/75) The docs mark the review page as experimental and give the Archon commands that answer a review wait from the CLI.

## 0.0.2

### Minor Changes

- [#80](https://github.com/Codagent-AI/agent-workflows/pull/80) The Codagent pack is an Archon plugin now: install it from the release tag with `archon plugin add Codagent-AI/agent-workflows/factory-workflows/archon@v0.0.2`.

### Patch Changes

- [#81](https://github.com/Codagent-AI/agent-workflows/pull/81) Acceptance and finalization reports list skipped CI jobs under their own Skipped Checks heading, not under Passing Checks.
- [#84](https://github.com/Codagent-AI/agent-workflows/pull/84) The fork page says why the pack needs the fork's embedded Bun and that the change is planned upstream.
- [#86](https://github.com/Codagent-AI/agent-workflows/pull/86) The fork page lists the embedded Bun and the fork's own releases as merged fork changes.

## 0.0.1

### Minor Changes

- First release. One version covers the whole repository.
- `define-openspec-change`, a Claude Code and Codex plugin that defines an OpenSpec change step by step in your own session: proposal, specs, design, test plan, and approach review, with a cross-vendor review. It ships a bundled MCP server that runs on Node.js 22 or later.
- `codagent-archon`, a Claude Code and Codex plugin that implements an approved OpenSpec change with the Codagent pack on Archon and follows the run to the end.
- The Codagent pack of factory workflows for the Archon engine. Install it from the release's git tag.
- The repository root is a plugin marketplace for Claude Code and Codex.
