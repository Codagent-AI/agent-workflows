# Proposal

## Why

A user can ask for a crosscheck of work in a repository other than the one the session is in. Today the `crosscheck` tool cannot do that: reviewers always run in the session's repository. Its description also says to use it "only when a review step or the crosscheck skill asks", and the `crosscheck` skill cannot be started by the model. An agent asked to review a change in another repository therefore read the tool as off-limits and called acpx by hand, and got the agy invocation wrong.

## What Changes

This change is for the define plugin, `human-workflows/openspec/`.

- **The `crosscheck` tool takes an optional `folder`.** Reviewers run in the git root of that folder, or in the folder itself outside a repository. The folder is absolute or relative to the session's folder. It must exist and be a folder, and the session's CLI must trust it. Without `folder`, nothing changes.
- **The trust check covers the folder the reviewers run in**, not the session's folder.
- **`folder` and `change_name` cannot be used together.** A define belongs to the session's project, so a review of another folder is never recorded in it.
- **The tool description** says to use the tool when the user asks for a crosscheck or an independent review, or when a review step asks.
- **The `crosscheck` skill** can be started by the model, and mentions `folder`.
- **`docs/crosschecks.md`** says how to review another folder.

## Capabilities

### Modified Capabilities
- `crosscheck-review`: reviewers can run in a folder the call names, and the trust check applies to that folder.
