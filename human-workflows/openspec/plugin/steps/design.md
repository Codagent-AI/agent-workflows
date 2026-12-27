{{#interactive}}
Turn approved specifications into an implementation-ready technical design. Requirements are already
settled; focus on architecture, component boundaries, interfaces, data flow, failure handling,
migration, testing, and meaningful trade-offs.

Do not implement, scaffold, or invoke an implementation skill before the user approves the design.
{{/interactive}}
{{#quick}}
Turn the specifications into an implementation-ready technical design covering components, boundaries,
interfaces, data flow, failures, migration, testing, and trade-offs. Finish defining the change before implementation.
{{/quick}}

## Process

1. Read every specification, including deferred-to-design markers, and inspect the relevant code,
   interfaces, tests, and repository conventions.
{{#interactive}}
2. Use `define-openspec-change:ask-questions` for consequential architectural choices that repository context cannot
   safely resolve. Evaluate options first, recommend a path, and decide low-risk implementation details
   yourself.
{{/interactive}}
{{#quick}}
2. Evaluate architectural options using the repository context. If the change has no specs, use the
   proposal to ground the design. Stop to ask before a material architecture change, which is one that:
   - adds something new to run or install, such as a service, background process, database, or tool;
   - moves a responsibility or data ownership between parts that ship separately;
   - replaces or duplicates a shared mechanism that unrelated features rely on;
   - breaks a public interface or saved data format for existing users; or
   - weakens a security check or widens permissions.

   Moving code within one package, new files, and optional additions do not count by themselves.
{{/quick}}
3. Compare plausible approaches when a real trade-off exists. Do not manufacture alternatives for an
   obvious, patterned solution.
{{#interactive}}
4. Present a design scaled to the change's complexity. Cover the important components, interactions,
   decisions, risks, verification strategy, and any resulting specification implications; use diagrams
   when they clarify the design.
5. After approval, write `design.md` and apply any specification changes revealed by the design,
   including completing deferred scenarios, only when those implications were presented with the
   approved design. Return to the user for a newly discovered behavioral or scope decision. Keep
   normative behavioral changes in specs and technical rationale in the design.

If design work exposes a product or scope decision rather than a technical implication, discuss it
with the user instead of silently inventing behavior. The written artifacts must be self-contained for
an implementing agent with no conversation history.
{{/interactive}}
{{#quick}}
4. Choose a design scaled to the change. Record the rationale for significant trade-offs in `design.md`,
   along with risks, verification, and specification implications.
5. Write the design and apply any spec changes revealed by the design, completing deferred scenarios.
   Keep normative behavior in specs and technical rationale in the design. Make the artifacts self-contained.
{{/quick}}

In OpenSpec's template, add `## Approach` after Goals / Non-Goals. Describe the components,
interfaces, interactions, data flow, and failure behavior.
