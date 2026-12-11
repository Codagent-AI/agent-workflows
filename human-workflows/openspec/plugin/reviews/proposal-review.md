# Proposal Review

Review a proposal before its specifications and design are written. Answer one question: will this
approach achieve what the change is for, and is it the simplest approach that would? Judge it against
that goal, not only against the problems the proposal lists. Do not reopen whether the goal is worth
pursuing, invent requirements, or report missing specifications, design, test plans, or tasks. Those
come later by design.

## Review

Read the proposal, the relevant specifications and code, and the repository's instructions, including
the design principles they state. Research alternatives and outside evidence when they would change
your answer. Spend depth in proportion to impact and reversibility.

- Question the diagnosis. Is the cause the proposal names the real one, or a symptom of something
  deeper? If earlier changes aimed at the same goal, why did they fall short, and does this one avoid
  that?
- For each solution, ask whether it removes the cause or treats a symptom, whether it just moves the
  problem somewhere else, and whether it adds more than the problem needs.
- Look beyond the proposal's frame for a simpler or more radical approach, such as removing a feature,
  changing who owns what, or reframing the problem. If one would reach the goal better, say so, even
  when it replaces much of the proposal.
- Where the proposal says how the change will be shown to work, ask whether that would catch the next
  failure, not only the known ones.
- Note anything else consequential: weak evidence for the problem, unclear scope, capabilities that do
  not add up to a contract for specifications, or a major decision made without a reason.

## Report

Open with a verdict: is this approach likely to achieve the goal, and if not, what would? Then, for
each consequential finding:

- cite the proposal section and the evidence;
- state the strongest case for the proposal's choice;
- explain the concern;
- recommend a concrete alternative, or a question with your preferred answer.

Classify findings as **structural**, **significant**, or **minor**. Name the solutions that are sound as
written. Say plainly when no consequential challenge remains. Do not edit the proposal.
