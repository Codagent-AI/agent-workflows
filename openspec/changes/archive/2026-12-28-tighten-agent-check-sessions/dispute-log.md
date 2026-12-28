## DISPUTE-1: Remove planted-fault checks from the Archon pack

Status: settled

Request: Remove the planted-fault confirmation rule and its acceptance-suite exception from the shared guide, acceptance prompt, living spec and archived change materials. Keep both session-record scenarios with different examples. Do not add a substitute setup rule. Update the pull request description after the change.

Approved requirement: The living acceptance-rounds spec requires a tester to confirm that a planted fault shows before starting a session when the check needs such a fault. It permits running one targeted check in a throwaway copy for that setup, including the linter example. These rules apply only when a planned check needs a fault. Deleting them would remove an approved obligation and an approved exception.

Spec edit: In `openspec/specs/acceptance-rounds/spec.md`, delete the requirement “A planted fault is confirmed first” and its “Fault does not show” scenario. In “Acceptance runs no automated suites,” delete the sentence “Running one check in a throwaway copy, only to confirm that a planted fault shows, is setup and MAY be done.” Delete the “Linter confirms a planted fault” scenario. Under “An agent check is judged from the session's record,” keep the two scenario headings and replace their bodies as follows.

#### Scenario: Check is about what happened along the way
- **WHEN** the check is whether the agent asks the user a required question before editing a file
- **THEN** the tester finds the question and the subsequent edit in that order in the record before it reports that the check passed

#### Scenario: Only a summary was kept
- **WHEN** the agent's closing message says it asked the user the required question before editing a file, and the tester has no record of the session
- **THEN** the message does not decide the check

Resolution: The reviewer selected the spec edit in review round 5. Applied the approved removals and scenario replacements and synced the archived delta with the living spec.
