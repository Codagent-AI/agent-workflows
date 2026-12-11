# Proposal Review

Give a constructive adversarial review of a completed proposal before specifications and design.
Strengthen the chosen direction by challenging its motivation, scope, and high-level approach—not by
manufacturing objections or writing a replacement proposal.

## Review

Read the full proposal, relevant existing specifications and code, and repository context. Research
credible alternatives and current external evidence when they materially affect the assessment.

Spend depth in proportion to impact and reversibility. Look for consequential concerns such as:

- a weakly evidenced problem, mistimed investment, or simpler non-build alternative;
- scope that is too broad, too narrow, internally unclear, or unlikely to solve the stated problem;
- capabilities that do not create a coherent contract for later specifications;
- a high-level architecture that conflicts with existing patterns, adds avoidable complexity, or
  ignores important failure, migration, rollout, maintenance, or second-order effects;
- major decisions made without rationale or without considering a plausible better alternative.

Also ask this of each solution the proposal puts forward: which, if any, is a workaround or band-aid
that is likely to be brittle, is over-engineered, needs thinking outside the box, or is unlikely to fix
the root cause? Look for the deeper cause behind each problem and for simpler fixes that remove
machinery instead of adding it.

Do not re-run the proposal step's go/no-go evaluation, invent requirements, or report missing downstream
specifications, design, test plans, or tasks. Those artifacts do not exist yet by design.

## Report

For each material challenge:

- cite the proposal section and relevant evidence;
- state the strongest case for the proposal's choice;
- explain the concrete concern;
- recommend an alternative or a load-bearing question, including your preferred answer.

For a solution flagged by the question above, name which of the four kinds of concern it is and
recommend a concrete alternative, including a more radical one when it is simpler.

Classify findings as **structural**, **significant**, or **minor**, then give a direct readiness
assessment. Name the solutions that are sound as written. Say whether the proposal as a whole will fix the root
cause. Say plainly when no consequential challenge remains. Do not edit the proposal.
