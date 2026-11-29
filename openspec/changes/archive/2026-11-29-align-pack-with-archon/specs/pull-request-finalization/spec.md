## ADDED Requirements

### Requirement: The fixer records a decision for each thread
In each finalize cycle that fixes, the implementor SHALL record a decision for each unresolved review thread in the cycle's CI report, naming the thread by its id: fixed, or declined with a reply that explains why. The implementor SHALL NOT reply to or resolve a thread on the forge itself.

#### Scenario: Thread fixed
- **WHEN** the implementor fixes what a thread asks for
- **THEN** it records the thread as fixed

#### Scenario: Thread declined
- **WHEN** the implementor declines to fix a thread
- **THEN** it records the thread as declined with its reply

### Requirement: A script posts the decisions after the push
After the workflow pushes a cycle's fixes, a script SHALL resolve each thread recorded as fixed with `pr.thread.resolve`, and post each declined thread's reply with `pr.thread.reply`, ending it with the line `<!-- codagent-reply -->`. A declined thread SHALL stay unresolved. When the implementor reported that it was blocked, the script SHALL post nothing for that cycle.

#### Scenario: Fixed thread
- **WHEN** a thread is recorded as fixed and the push succeeds
- **THEN** the thread is resolved, with no reply

#### Scenario: Declined thread
- **WHEN** a thread is recorded as declined and the push succeeds
- **THEN** the reply is posted on the thread, ends with the marker, and the thread stays unresolved

#### Scenario: Push fails
- **WHEN** the cycle's push fails
- **THEN** no reply is posted and no thread is resolved

#### Scenario: Fixer blocked
- **WHEN** the implementor reports that it is blocked, after recording decisions for some threads
- **THEN** no reply is posted and no thread is resolved

#### Scenario: Top-level comment
- **WHEN** the cycle's feedback includes a top-level conversation comment
- **THEN** the script posts no reply to it

### Requirement: Only the cycle's threads are answered
The script SHALL post only decisions about threads listed in the cycle's CI report. It SHALL post nothing for a thread declined with an empty reply, and SHALL name that thread in the step's output.

#### Scenario: Unknown thread
- **WHEN** a decision names a thread that is not in the cycle's CI report
- **THEN** nothing is posted for it, and the step's output names it

#### Scenario: Declined with no reply
- **WHEN** a decision declines a thread and gives an empty reply
- **THEN** nothing is posted for it, the step's output names it, and the next cycle's wait counts it as feedback again

#### Scenario: Thread with no decision
- **WHEN** an unresolved thread in the report has no decision
- **THEN** nothing is posted for it, and the next cycle's wait counts it as feedback again

### Requirement: A failed post fails the step
A reply or resolve that the forge refuses, or whose outcome it cannot verify, SHALL fail the posting step, naming the thread and the forge's outcome.

#### Scenario: Resolve refused
- **WHEN** the forge refuses to resolve a thread recorded as fixed
- **THEN** the posting step fails, naming the thread and the outcome
