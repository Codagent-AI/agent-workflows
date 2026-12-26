# Factory Problems

The factory is the pack's workflows, commands and scripts, and the Archon engine that runs them.
A review bot, CI service, forge, model provider and the repository's own instructions are outside
the factory. Exclude events caused by those outside parties from Factory items, even when those
events have a listed cost. Report qualifying mistakes the factory itself made in response.

Use the run's records to identify what happened and what it cost by the time the page is written.
Report a factory mistake when at least one of these remains true:

- It lost an agent's work or left a needed check undone.
- It put something false on the review page, in the pull request or in a committed record.
- It gave the person an extra decision.
- It spent a whole acceptance or review round, implementation pass or finalize cycle that could
  not have helped when it started.
- It changed something outside the run against the plan, or no step explains the outside change.

A slip put right with none of these costs left, a step keeping to the pack's limits and a field
mended by placement do not qualify. A Factory item standing in for an open dispute or failed
acceptance solely about the run can appear without a cost. A run-only decision needs a qualifying
cost to use a Factory stand-in. The items written by scripts follow their own rules.

Factory issues are public. Describe the factory's actions and causes in general terms. Omit the
run's repository name, owner and pull request, what the product or its tests do, its code, file
contents and log output.
