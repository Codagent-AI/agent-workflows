## DECIDE-1: Acceptance round 1 — named handover with a partial spec and no prior conversation

- Question — What should an agent write before switching a named define from a fresh session when it cannot see earlier approval messages?
- Requirement — `specs/plugin-packaging/spec.md:16`–18 requires a named handover to switch. `specs/quick-define/spec.md:20`–37 protects recorded and uncertain decisions from the switch step.
- Reading tested — Read both skills in full. The quick skill's `SKILL.md:9`–15 asks the agent to write what was already approved before the resume. The shipped specs response first protects decisions and treats unclear authorship as the person's. [Rendered specs handover](acceptance-commands/round-1/stdio-prompts.txt#L236).
- Alternatives — Write only approvals available from the current context and promptly resume the named change, or infer that the existing partial artifact shows approvals that need another write before resuming.
- Rationale — The skill identifies the named define, but does not explicitly describe the pre-resume write when the approval history is unavailable. The implementation session report flagged the same question. The envelope excludes an agent session, so the branch taken by an actual agent remains open.
- What breaks if wrong — The fresh agent could rewrite a draft or assume approval before seeing the returned protection rule. No rewrite was observed by the stdio probe.
