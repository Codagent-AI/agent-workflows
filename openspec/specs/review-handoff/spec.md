# review-handoff Specification

## Purpose
Defines the review package the `codagent-implement-change` workflow writes into the pull request when its acceptance rounds end: the decision and dispute logs, and the ranked items on the review page, which a script checks before the page is written.

## Requirements

### Requirement: Every run whose acceptance rounds end writes a review page
At the end of every run whose acceptance rounds end, ready or not, whatever failed before other than a push, and at the end of every feedback round, the workflow SHALL write the review package as that round's review page, unless `stop_after` is `acceptance` or `review_page` is off. The package SHALL surface what went wrong or needs the person's call, and leave out what went right apart from the key evidence. The workflow MUST NOT write a page for a head that is not the pull request's head on GitHub; the run SHALL fail instead.

#### Scenario: Run ends after a failed step
- **WHEN** acceptance, the archive or finalize failed, other than by a push
- **THEN** the package is still written, with an item for each failure

#### Scenario: Push still fails
- **WHEN** a push still fails after its repair
- **THEN** the run fails and no page is written for it

#### Scenario: Head is not on GitHub
- **WHEN** the head the page would show is not the pull request's head on GitHub
- **THEN** no page is written and the run fails, saying the head is not on GitHub

#### Scenario: Feedback round ends
- **WHEN** a feedback round finishes its publish
- **THEN** the package is written as that round's page

#### Scenario: Package cannot be written
- **WHEN** the review page cannot be written
- **THEN** the run fails

#### Scenario: Page turned off
- **WHEN** `review_page` is off and the acceptance rounds end
- **THEN** no ranking, page review or page is made

### Requirement: A decision log records what the definition did not settle
Each agent SHALL record in the run's `decision-log.md`, as it works, each point the definition did not settle that it settled on its own and that could change behavior, scope or integration. Each entry SHALL give the step, the question, the requirement, the decision, the alternatives, the rationale and what breaks if it is wrong. After the acceptance rounds, a script SHALL number the entries `DECIDE-1`, `DECIDE-2` and so on and commit the log in the change folder. Entries the run's log gains in a later round SHALL be added to the committed log in that round, numbered after its last entry. An entry written while carrying out the reviewer's answer SHALL be named in the round's response. No entry SHALL be marked settled.

#### Scenario: Agent settles an open or ambiguous point
- **WHEN** the implementor, the auditor or the tester makes a choice the definition left open, reads an ambiguous or conflicting requirement one way, finds a planned check cannot work, judges a reproduced violation not to be one, or makes an assumption where a spec was unclear
- **THEN** the decision log has an entry for it

#### Scenario: Agents agree not to fix a defect
- **WHEN** the implementor declines to fix a `high` or `medium` review finding and the reviewer accepts the decline
- **THEN** a script adds an entry to the decision log with the finding and the reason

#### Scenario: Work went as expected
- **WHEN** the reviewer confirms a fix, the audit finds nothing, or a check passes
- **THEN** the decision log has no entry for it

#### Scenario: Logs are committed before the archive
- **WHEN** the acceptance rounds end, converged or not
- **THEN** a script numbers the entries of both logs and commits them in the change folder before the archive runs, so the archive moves them to the change's archive folder and finalize's CI covers the commit

#### Scenario: Decision after the logs are committed
- **WHEN** the implementor settles a question after the logs are committed, while repairing the archive's delta, fixing the pull request in finalize, or working in a feedback round, including merging in the base branch
- **THEN** it adds the entry to the committed decision log in the change folder, numbered after the last entry, and commits it with that work

#### Scenario: Tester decides in a retest
- **WHEN** the tester records a decision in the run's log during a feedback round's retest
- **THEN** the entry is added to the committed decision log in that round, numbered after the last entry, before the ranking runs

#### Scenario: Entry records the reviewer's answer
- **WHEN** an agent records in the decision log a choice the reviewer made on a page
- **THEN** the round's response names the entry with the answered item, and the entry has no settled mark

#### Scenario: No pending decision field
- **WHEN** an entry is written
- **THEN** it has no field for a decision pending from the user

#### Scenario: Log commit fails
- **WHEN** the commit of the logs fails
- **THEN** the run goes on, and the archive commit takes the logs along with the archive folder

### Requirement: A dispute log records what the agents left unfixed without agreement
The workflow SHALL commit `dispute-log.md` in the change folder, numbered `DISPUTE-1`, `DISPUTE-2` and so on, with one entry for each `high` or `medium` review finding still disputed or never fixed, each audit finding the implementor did not fix, and each pull request review comment the finalize fixer did not fix. Each entry SHALL give the finding or comment and both sides. An entry a script makes from a review finding, in either log, SHALL state the finding's problem once.

#### Scenario: Finding stays disputed
- **WHEN** the reviewer still contests a decline after the implementor's reply
- **THEN** the dispute log has an entry with the finding, the reviewer's position and the implementor's

#### Scenario: Audit finding is not fixed
- **WHEN** the implementor holds that an audit finding is not a violation and does not fix it
- **THEN** it records the finding, the requirement and its reason in the run's dispute log, and the committed log has the entry

#### Scenario: Pull request comment is not fixed
- **WHEN** the finalize fixer does not fix a review comment on the pull request
- **THEN** it adds an entry headed `PR comment` to the committed dispute log, with the comment's file, line and author, what it asked for and why it was not fixed, and commits it with its fixes or by itself; its reply on the comment stays as well

#### Scenario: Nothing is disputed
- **WHEN** no finding is disputed at the end of the run
- **THEN** the dispute log has no entries, and no dispute item is ranked

#### Scenario: Entry from a review finding
- **WHEN** a script logs a review finding
- **THEN** the entry states the finding's problem once, as what breaks if the decision is wrong

### Requirement: The testing evidence is gathered for the ranking
The workflow SHALL gather the testing evidence for the ranking: each spec behavior's verdict and evidence from the checklist, what the acceptance tester exercised and did not, text equivalents of its screenshots, its command evidence, the human-only checks the test plan reserves for a person, the test plan's known risk areas, the checks it asks acceptance to make and the live checks its acceptance envelope authorizes, and each commit after the accepted head that no code review read. Screenshots and logs SHALL stay in the run's artifacts folder. The page MUST NOT show the testing evidence as a section, and CI results SHALL NOT be repeated.

#### Scenario: Commits follow acceptance
- **WHEN** commits that no code review read were made after the accepted head, which is the last acceptance round's `READY` revision, else its last tested revision, else the head when the pull request opened, as saved when the acceptance rounds end; a retest does not change it
- **THEN** the evidence lists them, each with its link and its size as `git diff --shortstat` reports it

#### Scenario: Reviewed commits follow acceptance
- **WHEN** the only commits after the accepted head are ones a code review read
- **THEN** the evidence lists no commits after acceptance

#### Scenario: Commits touch only the change folder
- **WHEN** a commit after the accepted head changes only files under `openspec/`, such as the logs, the archive or a recorded dispute
- **THEN** it is not listed as a commit after acceptance

#### Scenario: Base branch merged in
- **WHEN** a commit after the accepted head merges in the base branch
- **THEN** the evidence lists only its conflict resolutions, and does not list it when it resolved none
- **AND** the base branch's own commits are not listed

#### Scenario: Test plan reserves a check for a person
- **WHEN** the test plan has human-only checks
- **THEN** the evidence lists each one as left to the person

#### Scenario: Test plan names risk areas
- **WHEN** the test plan's acceptance envelope lists known risk areas, required checks and authorized live checks
- **THEN** the evidence lists each of them

#### Scenario: Command evidence
- **WHEN** the tester recorded command evidence in an acceptance round
- **THEN** the evidence lists each entry with its title, its outcome or else what it shows, its links, its command and its excerpt

#### Scenario: Evidence is not a section
- **WHEN** the page is written
- **THEN** it has no testing evidence section

### Requirement: Every item is ranked in one tier
The reviewer, in a fresh session after finalize, SHALL rank every item from the testing evidence, the decision log and the dispute log into exactly one of red, orange and yellow, by the rules below, except a factory item, which has no tier. Every open dispute-log entry SHALL be ranked or covered by a factory item. Every open decision-log entry SHALL be ranked, covered by a factory item, or left off with a reason, which the page does not show. Each item's impact SHALL be judged against the base branch, never against an earlier round of the same run. A decision SHALL be ranked by how costly it would be if it is wrong, whether or not it changes behavior. Items that share one root cause SHALL become one item, in the highest tier any of them reaches, listing each symptom. When finalize passed CI, a checklist row that is not verified but names an automated test a CI suite runs SHALL count as verified by that test. A spec behavior that acceptance tried and saw pass SHALL NOT be an item. A behavior that only automated tests checked, which acceptance never tried, SHALL go on the "Not tried live" list, unless it is a concern by area. A dispute asking for a spec change SHALL be at least orange, since it needs an answer, and red only when its gap should block the merge. An item SHALL be yellow only when it has no question or its recommended option accepts it as it is, with no further work. An item that would otherwise be yellow but recommends a fix, a retest, a review round or any other work SHALL be orange. A red or orange item MAY recommend accepting it as it is.

#### Scenario: Red items
- **WHEN** a spec behavior failed, a checklist row is failed or is not verified with no test that counts for it, a decision departs from the definition, or a dispute asks for a spec change whose gap should block the merge
- **THEN** the item is red

#### Scenario: Orange items
- **WHEN** a decision changes scope, weakens a guarantee, affects other callers, is costly to reverse, or would be costly if wrong in cost, security, performance, test strength or maintainability; a high or medium review finding was declined, is disputed or was never fixed; an audit finding was not fixed; a pull request comment was not fixed and leaving it could change behavior or weaken a guarantee; or commits follow the accepted head
- **THEN** the item is orange, unless a red rule also applies

#### Scenario: Spec change that need not block the merge
- **WHEN** a pull request comment the finalize fixer declined asks for a spec change to cover a narrow edge case
- **THEN** the item is orange, not red

#### Scenario: Decision that changes no behavior
- **WHEN** a decision changes nothing the product does but weakens a test or adds a heavy dependency
- **THEN** the item is orange

#### Scenario: Yellow items
- **WHEN** a decision or dispute meets no red or orange rule
- **THEN** the item is yellow

#### Scenario: Orange item that recommends accepting
- **WHEN** a commit landed after acceptance and the agent recommends keeping it as it is
- **THEN** the item stays orange, with keeping it as its recommended option

#### Scenario: Yellow item that recommends work
- **WHEN** a decision meets no red or orange rule, but the agent recommends fixing it in the next round
- **THEN** the item is orange, with the fix as its recommended option

#### Scenario: Unverified row has a named test
- **WHEN** a checklist row is not verified, names an automated test that a CI suite runs, and finalize passed CI
- **THEN** the row counts as verified by that test: it is not red, and it goes on the "Not tried live" list unless it is a concern by area

#### Scenario: Named test outside CI
- **WHEN** a checklist row is not verified and names an automated test that no CI suite runs
- **THEN** the item is red, because no run records that test passing at the final head

#### Scenario: Unfixed comment is a style preference
- **WHEN** the finalize fixer did not fix a pull request comment that asked only for a style preference
- **THEN** the ranking agent may put it in yellow, with its Dispute type

#### Scenario: White items
- **WHEN** acceptance tried a spec behavior and saw it pass
- **THEN** it is not an item, since there is no white tier, and the page's evidence shows what verified it

#### Scenario: Behaviors never tried live
- **WHEN** behaviors passed only automated tests and acceptance never tried them, in an area acceptance tried live
- **THEN** they are not items, and they go on the "Not tried live" list

#### Scenario: Symptoms share a cause
- **WHEN** a failed behavior and a disputed finding come from the same defect
- **THEN** they are one red item that lists both

#### Scenario: Decision left off
- **WHEN** a decision-log entry records a choice the approved design already made, and the ranking leaves it off with that reason
- **THEN** the page has no item for it and does not show the reason

#### Scenario: Dispute cannot be left off
- **WHEN** an open dispute-log entry has no item and no factory item covers it
- **THEN** the ranking does not cover it, whatever reason it gives

#### Scenario: Impact judged against the base branch
- **WHEN** the first round of a run failed a behavior, a later round fixed it, and the base branch never had the behavior
- **THEN** no item says the pull request fixes a failure of that behavior

### Requirement: Each item has a type
Each ranked item SHALL have a type: Risk for a spec behavior that is not verified, Failure for one that failed, for a failed step, or for a cause the page review traced to the pull request, Agent decision for a decision-log entry, Dispute for a dispute-log entry, Late commit for the commits after the accepted head that no code review read, Human check for a check the test plan leaves to the person, New finding for a defect the page review noticed, or Factory for a factory item. The ranking and the page review SHALL pick types only from this list. A merged item SHALL list each type it covers.

#### Scenario: Item merges two kinds
- **WHEN** a failed behavior and a dispute become one item
- **THEN** its type is `Failure, Dispute`

#### Scenario: Behavior not verified
- **WHEN** acceptance did not exercise a behavior and no evidence verifies it
- **THEN** its item's type is Risk

#### Scenario: Factory item covers a decision
- **WHEN** a factory item stands in for a decision-log entry
- **THEN** its type is `Factory, Agent decision`

#### Scenario: Defect the page review noticed
- **WHEN** the page review adds a concern for a defect it noticed in the code
- **THEN** its type is New finding

### Requirement: Each failed step is an item
The workflow SHALL add an item of type Failure for each failed acceptance, retest, archive or finalize from the run's own results, and, in a feedback round, for a failed base merge, a follow-up issue that could not be filed, a blocked `address-feedback`, a response file the check rejected and a failed description update. Each SHALL be red, except a follow-up issue that could not be filed and a failed description update, which SHALL be at least orange, and a failed acceptance, which the ranking agent SHALL rank by what stopped it: red for an open product defect or a change that was never tested, orange when a fix waits on the person's call, and yellow when the cause is outside the change. The item SHALL start with one line the publisher writes from the run's results, saying what failed. The ranking agent SHALL write the rest of the item: what stopped the step and what it means for the merge, ending with options that fit the cause. When the ranking agent wrote no valid item for the step, the publisher SHALL write a plain item saying what failed and what is left to do, never the step's raw output, ending with the standard question: "Fix it in the next round" (recommended) or "Leave it for me to handle", then "Other". A failed acceptance the publisher places SHALL be red. An item the ranking agent wrote about the same cause SHALL become part of the step's item. Once the reviewer answers a failed step's item without asking for work, later pages SHALL leave it out until the step's problems change.

#### Scenario: Finalize failed
- **WHEN** finalize failed because a check on the final head failed
- **THEN** the item's first line names the check and says the merge is blocked until it passes

#### Scenario: Acceptance did not end ready
- **WHEN** acceptance ran 3 rounds and the last was not ready
- **THEN** the item's first line is "Acceptance didn't end ready after 3 rounds."

#### Scenario: Acceptance fix was blocked
- **WHEN** an acceptance fix reported itself blocked on a decision only the user can make
- **THEN** the item is orange, says acceptance stopped on that decision and links to its decision-log entry

#### Scenario: Acceptance stopped by a problem from outside the change
- **WHEN** the last acceptance round's only finding was a stale line the base branch brought in
- **THEN** the item is yellow

#### Scenario: Failed acceptance placed by the publisher
- **WHEN** the ranking has no item for a failed acceptance
- **THEN** the publisher places the acceptance item in red

#### Scenario: Acceptance push failed
- **WHEN** an acceptance round's push still fails after its repair, and the push after the rounds fails too
- **THEN** no item is written for it, because the run fails and writes no page

#### Scenario: Acceptance stopped by a push, then resumed
- **WHEN** the acceptance rounds ended because a push failed, and a resume's push succeeded
- **THEN** the acceptance item's first line says acceptance stopped because the push failed

#### Scenario: Acceptance never tested the change
- **WHEN** acceptance failed because the run's setup kept the tester from testing
- **THEN** the item is red and says nothing was tested and why
- **AND** its options do not offer fixing it in the next round

#### Scenario: Follow-up issue could not be filed
- **WHEN** a feedback round could not file a follow-up issue
- **THEN** the item is orange unless the ranking agent raises it

#### Scenario: Standard question
- **WHEN** the ranking has no valid item for a failed step
- **THEN** the page shows the publisher's plain item, ending with the standard question with "Fix it in the next round" recommended, and no raw output

#### Scenario: Same cause written twice
- **WHEN** the ranking agent wrote an orange item about the cause of a failed finalize
- **THEN** the page shows one red item for both

#### Scenario: Failure left to the reviewer
- **WHEN** the reviewer answers a failed step's item with "Leave it for me to handle" and the next round leaves its problems as they were
- **THEN** the next page does not show the item
- **AND** a later page shows it again if its problems change

#### Scenario: Push failed in a feedback round
- **WHEN** a feedback round's push still fails after its repair
- **THEN** the run fails, and the round writes no page

### Requirement: A script checks the ranking
A script SHALL build its own list of required items from files the ranking agent does not write. It SHALL place each required item the ranking leaves out, or ranks lower than its tier, in that tier itself, keeping every valid item the ranking agent gave. No agent SHALL be asked to repair the ranking. The required tiers are:
- the checklist's failed rows, its unverified rows that no test counts for, and each failed step other than acceptance, a follow-up issue and the description must be red;
- a follow-up issue that could not be filed and a failed description update must be at least orange;
- a failed acceptance must be an item, at any tier, or be covered by a factory item;
- each other open dispute-log entry other than a pull request comment, spec-change disputes included, must be at least orange or be covered by a factory item, and the commits after the accepted head that no code review read must be at least orange;
- each open pull request comment dispute must be at least yellow or be covered by a factory item;
- each open decision-log entry must be at least yellow, be covered by a factory item, or be left off with a reason.

A decision-log or dispute-log entry SHALL be open until the reviewer's answers close it, as the review response says, whatever its log text says. A response to a question that an item's entries share SHALL settle every entry that shares it. An entry with a question of its own SHALL be settled only by the response to that entry. An item the reviewer's answers closed SHALL NOT be required again, except a failure whose checklist row or problems change.

#### Scenario: Spec-change dispute in orange
- **WHEN** the ranking puts a dispute that needs a spec change in orange
- **THEN** the check accepts it

#### Scenario: Failed acceptance in yellow
- **WHEN** the ranking puts a failed acceptance in yellow
- **THEN** the check accepts it

#### Scenario: Ranking leaves out a required item
- **WHEN** the ranking omits a failed checklist row
- **THEN** the script places the row's item in red, no factory item reports it, and no agent is asked to repair the ranking

#### Scenario: Ranking leaves out an open decision
- **WHEN** the ranking has no item for an open decision-log entry and gives no reason for leaving it off
- **THEN** the script places the entry's item in yellow, and no factory item reports it

#### Scenario: Decision left off with a reason
- **WHEN** the ranking has no item for an open decision-log entry and gives a reason for leaving it off
- **THEN** the check accepts it

#### Scenario: Ranking leaves out a pull request comment dispute
- **WHEN** the ranking has no item for an open pull request comment dispute
- **THEN** the script places the entry's item in yellow, and no factory item reports it

#### Scenario: Decision settled in an earlier round
- **WHEN** the reviewer kept a decision's item as it is in round 1
- **THEN** the round 2 ranking need not include it

#### Scenario: Log text is not read
- **WHEN** a decision-log entry has a line saying it was settled in a review round, and no page has asked the reviewer about it
- **THEN** the entry is still required

#### Scenario: Grouped answer
- **WHEN** an item covering two decisions was answered in round 1 and the response record marks it fixed
- **THEN** neither decision is required in round 2

#### Scenario: Declined answer stays open
- **WHEN** the response record marks a decision's answer declined
- **THEN** the decision is still required in the next round

#### Scenario: Disputes with questions of their own
- **WHEN** an item covering two spec-change disputes asked one question for each, and the response record marks one fixed and the other declined
- **THEN** only the fixed dispute is settled, and the declined one is still required in the next round

#### Scenario: Ranking is still wrong after its repair
- **WHEN** the ranking leaves out one required item and underranks another
- **THEN** no repair runs: the script keeps every valid item the ranking agent gave, places the missing item and raises the underranked one to its tier, and the package is written

#### Scenario: Ranking agent's judgment
- **WHEN** the ranking agent puts a required item above its minimum, such as an open decision in orange
- **THEN** the check accepts the tier the ranking agent gave it

### Requirement: Items link to where they show
Each item SHALL end with one or more labeled links to where it shows, on GitHub at the head the page shows: a committed file with the line or range that shows it, an entry in the committed decision or dispute log, or a commit. The ranking agent SHALL name each target and its label, and the publisher SHALL build the link. An item for a failed step, and a factory item, MAY have no link when what shows it is only in the run's files. An item MUST NOT link to a file in the run's artifacts folder or to a local path.

#### Scenario: Item cites a committed file
- **WHEN** an item's evidence is a line range in a committed file
- **THEN** the item links to that file and range on GitHub at the page's head

#### Scenario: Item cites a log entry
- **WHEN** an item is about a decision-log entry
- **THEN** it has a labeled link, such as "How the agent decided", to that entry in the committed log on GitHub

#### Scenario: Item cites a commit
- **WHEN** an item covers a commit after the accepted head
- **THEN** it links to that commit on GitHub

#### Scenario: Item cites a run file
- **WHEN** what shows an item is only in the run's artifacts folder, such as the tester's report
- **THEN** the item has no link to it and says in its own words what matters from it

#### Scenario: Failed step shown only in run files
- **WHEN** a failed step's item has nothing committed that shows it, such as a rejected response file
- **THEN** the item has no links, and the check accepts it

#### Scenario: Factory item shown only in run files
- **WHEN** a factory item reports a wasted round that only the run's files show
- **THEN** the item has no links, and the check accepts it

#### Scenario: Other item without links
- **WHEN** an item that is neither a failed step's item nor a factory item has no links
- **THEN** the check rejects the ranking, naming the item

### Requirement: The run's state line
The pull request description SHALL give the run's state as succeeded or needs attention, name the archive or finalize failure that hides Merge when there is one, and say how many red items need the reviewer's call. It MUST NOT say that red items block the merge. The review page SHALL NOT show the run's state. When `review_page` is off, the state line SHALL name each failed step instead and give no count of red items.

#### Scenario: Red items under a succeeded run
- **WHEN** every step passed and the ranking has one red item
- **THEN** the state line says the run succeeded and that 1 red item needs the reviewer's call

#### Scenario: Finalize failed
- **WHEN** finalize failed and the page has three red items
- **THEN** the state line says the run needs attention, that Merge is hidden because finalize failed, and that 3 red items need the reviewer's call

#### Scenario: Page has no state line
- **WHEN** a review page is written
- **THEN** the run's state is in the pull request description and not on the page

#### Scenario: Page turned off and finalize failed
- **WHEN** `review_page` is off and finalize failed
- **THEN** the state line says the run needs attention and names finalize, with no count of red items

### Requirement: The ranking asks a question on each item that needs one
The ranking agent SHALL end each red and orange item with one or more questions, each with two to four options, the recommended one first. A yellow item MAY have no question, and so MAY an item that covers only late commits when code review is off and no journey would retest them. Each question SHALL offer at least one option whose kind is work or follow-up. Each question SHALL ask what the reviewer wants for the product or the pull request, not about the agents' process, and each option SHALL say in one line what choosing it does. An item about testing that was not done MUST NOT offer filing a follow-up issue.

#### Scenario: Yellow decision
- **WHEN** the ranking puts an agent decision in yellow and no option would ask the run for work
- **THEN** the item has no question

#### Scenario: Yellow decision with a choice
- **WHEN** the ranking puts an agent decision in yellow and offers filing a follow-up issue
- **THEN** the item ends with a question whose first option is the recommended one

#### Scenario: Option says what it does
- **WHEN** an option starts a follow-up change
- **THEN** its line says what the follow-up will cover

#### Scenario: Testing that was not done
- **WHEN** an item says a skill was only read and never run
- **THEN** its options include testing it in the next round and do not include filing a follow-up issue

### Requirement: The ranking picks the key evidence
The ranking agent SHALL pick up to five of the run's acceptance screenshots and command evidence entries as key evidence. Each SHALL show with the title and the outcome that the tester recorded for it, or its one-line note when it has no outcome, and the ranking agent SHALL NOT write its own. It SHALL prefer evidence of the change working as a person would see it, such as full views of the product in a live or real run, over test images and close-ups of one detail. Among equally relevant entries, it SHALL prefer ones with an outcome and a link. When the run has neither screenshots nor command evidence, it SHALL pick none.

#### Scenario: Screenshots picked
- **WHEN** the run has twenty acceptance screenshots and six command evidence entries
- **THEN** the ranking names up to five of them in all, and each shows with the title and outcome the tester recorded for it

#### Scenario: Live views preferred
- **WHEN** the run has screenshots of the live product and screenshots of a test image and of one header at phone width
- **THEN** the key evidence includes the live views before either close-up

#### Scenario: Outcome and link preferred
- **WHEN** two command evidence entries show the same behavior, and only one has an outcome and a link to the ticket it made
- **THEN** the key evidence includes the one with the outcome and link

#### Scenario: Only command evidence
- **WHEN** the run has command evidence and no screenshots
- **THEN** the ranking picks from the command evidence

#### Scenario: No screenshots
- **WHEN** the run has no acceptance screenshots and no command evidence
- **THEN** the ranking picks no key evidence

### Requirement: The check covers questions and key evidence
The script SHALL also reject a ranking with:
- a red or orange item without a question, other than an item that covers only late commits when code review is off and no journey would retest them, a question without two to four options, or a question whose every option has the kind accept;
- key evidence that names a screenshot or command evidence entry the run does not have, names more than five, or names none when the run has either;
- an item that names a command evidence entry the run does not have;
- a link whose target is not a file committed at the head, an entry in the committed logs or a commit in the pull request;
- a Late commit journey that no acceptance round recorded, unless the test plan lists it as an `AT-` case;
- a dispute that needs a spec change whose question does not offer the follow-up and drop options.

#### Scenario: Item without a question
- **WHEN** an orange item has no question
- **THEN** the check rejects the ranking, naming the item

#### Scenario: Yellow item without a question
- **WHEN** a yellow item has no question
- **THEN** the check accepts it

#### Scenario: Late commit without a question
- **WHEN** code review is off, and an orange item covers only a late commit that no journey would retest and has no question
- **THEN** the check accepts it

#### Scenario: Question that asks no work
- **WHEN** an item's only question offers "Keep it as it is" and "Leave it for me to handle", both with the kind accept
- **THEN** the check rejects the ranking, naming the item

#### Scenario: Option the ranking agent names
- **WHEN** a question offers an option the ranking agent named "try it on a phone", with the kind work, and "Keep it as it is"
- **THEN** the check accepts it, since that option asks for work

#### Scenario: Unknown screenshot
- **WHEN** the key evidence names a screenshot that is not in the run's artifacts folder
- **THEN** the check rejects the ranking, naming the screenshot

#### Scenario: Unknown command evidence
- **WHEN** the key evidence names a command evidence entry that no round's manifest has
- **THEN** the check rejects the ranking, naming the entry

#### Scenario: Link to a run file
- **WHEN** an item links to a file in the run's artifacts folder
- **THEN** the check rejects the ranking, naming the item

#### Scenario: Unknown journey
- **WHEN** the Late commit item lists a journey code that no acceptance round recorded
- **THEN** the check rejects the ranking, naming the code

### Requirement: The fallback keeps the agent's valid questions and picks
When the script places items itself, it SHALL write each one plainly: a title from the entry's heading or the behavior it covers, without its code, a one-line summary saying what is open, and a labeled link to its source, never a code, a file path or a whole log entry in the text. It SHALL give the standard question to each item without a valid one, and to a dispute that needs a spec change an option to make the edit its entry records, worded without quoting it, the follow-up and the drop options, or only the last two when it records no edit. It SHALL remove from a yellow item the agent wrote a question whose every option has the kind accept. It SHALL keep the key evidence that names the run's screenshots or command evidence, at most five, and drop the rest. When no pick is valid, the page SHALL have no key evidence section, and all evidence SHALL still show.

#### Scenario: Item placed by the script
- **WHEN** the script places a required item the ranking left out
- **THEN** the item ends with the standard question

#### Scenario: Decision placed by the script
- **WHEN** the script places a decision-log entry headed `DECIDE-5: Fixture cleanup uses a temporary folder`
- **THEN** the item's title is "Fixture cleanup uses a temporary folder", its text has no `DECIDE-5`, and it links to the entry on GitHub

#### Scenario: Spec-change dispute placed by the script
- **WHEN** the script places a dispute that needs a spec change and its entry records an edit
- **THEN** the item is orange, and its question offers making that edit, filing a follow-up issue, and dropping it

#### Scenario: Spec edit written in bold
- **WHEN** the dispute's entry records its edit on a line written as `**Spec edit:** ...`
- **THEN** the item's question offers making that edit

#### Scenario: Yellow question that asks no work
- **WHEN** the ranking has a yellow item whose only question offers keeping it or leaving it
- **THEN** the script removes the question, and the item has none

#### Scenario: Some picks invalid
- **WHEN** the ranking names two real screenshots and one that does not exist
- **THEN** the page's key evidence shows the two real screenshots

#### Scenario: No valid pick
- **WHEN** none of the ranking's key evidence names real evidence
- **THEN** the page has no key evidence section
- **AND** all evidence still shows

### Requirement: Items are written for a person
The ranking agent SHALL write each item for the person reviewing, who has read the change's proposal, knows the product and knows how this workflow builds a change, but has not read the decision or dispute logs, the code or the run's files, and was not there while the agents worked. Each item SHALL let that person decide from the page alone: what is at stake, what each option would do and what happens if the choice is wrong. Agents SHALL be named by their role, and "you" SHALL mean only the person reviewing. Since answers reach the next round and Merge is a separate button, an option SHALL say what the next round does with it and SHALL NOT say that it merges. Each item has a title saying what happened or what is at stake, and a summary and details in plain words and short lists, in terms of what a user of the product types or sees.

#### Scenario: Item about a decision
- **WHEN** the ranking writes an item for a decision about invalid config files
- **THEN** its title says what the product does with such a file, not what the agent did

#### Scenario: Term from the logs
- **WHEN** a decision-log entry calls a rule the "checker floor"
- **THEN** the item says what the rule does instead, or explains the term where it first appears

#### Scenario: Option to accept the tests
- **WHEN** an item asks whether automated tests are enough for a behavior
- **THEN** its option to accept them says the next round does no extra work for it, not that the pull request merges

#### Scenario: Coverage
- **WHEN** an item's behavior is checked by some tests and not by others
- **THEN** the item need not list them, and when it does, it names no test file paths

#### Scenario: Defect found by acceptance
- **WHEN** acceptance found a defect
- **THEN** the item names the command evidence entry that shows the output, which the item links to on the page

### Requirement: Item text has no codes or paths
An item's title and body MUST NOT contain decision codes, checklist codes, source file paths, line numbers or the agents' history; those belong in the item's links. A file the product's user deals with, such as a config file, MAY be named.

#### Scenario: Codes and paths left to the links
- **WHEN** an item is about a decision-log entry and a line of source code
- **THEN** its text names neither the entry's code nor the file and line
- **AND** both are labeled links at its end

#### Scenario: Product file named
- **WHEN** a behavior depends on a config file the user writes
- **THEN** the item may name that file

### Requirement: A late commit offers a review round
Every Late commit item SHALL offer the option "Run a review round", which says that the next round's reviewer reviews the commit, the implementor fixes what it finds, and the reviewer checks the fixes. When the ranking leaves it out, the run SHALL add it: to the item's first question that is not about a dispute or a retest when that question has room, and otherwise as a question of its own before any Retest question.

#### Scenario: Unreviewed late commit
- **WHEN** a fix lands after acceptance and no code review covered it
- **THEN** its Late commit item offers "Run a review round"

#### Scenario: Ranking leaves it out
- **WHEN** the ranking's Late commit item asks only whether to keep the commit
- **THEN** the page's item also offers "Run a review round" in that question

### Requirement: No review round with code review off
When the run's code review is off, a Late commit item SHALL NOT offer "Run a review round". A question that removing it leaves with only options of the kind accept SHALL be removed, even from an orange item. A question that removing it leaves with one option that asks for work SHALL also offer leaving it to the person reviewing. A Retest question SHALL stay.

#### Scenario: Code review off
- **WHEN** the run's review strategy is none and a fix lands after acceptance that no journey retests
- **THEN** its Late commit item has no question and no review round

#### Scenario: Code review off with journeys to retest
- **WHEN** the run's review strategy is none and a late commit could affect a journey
- **THEN** its Late commit item keeps its Retest question and offers no review round

### Requirement: Factory items report what the factory did wrong
The ranking agent SHALL write a factory item, of type Factory, for each thing the factory itself did wrong that had one of the costs the requirement "A factory problem is reported only when it had a cost" lists, saying what happened and what it cost. The factory is the pack's workflows, commands and scripts and the Archon engine that runs them. A change outside the run that no step explained, such as a push the pull request did not call for, SHALL also be a factory item. What happened outside the factory, such as a pull request review bot that skipped the pull request, a CI service, the forge, a model provider or the repository's own instructions, MUST NOT be a factory item, since the factory cannot fix it. Since its issue is public, a factory item MUST NOT include private details of the run's repository: its name, owner or pull request, what its product and tests do, its code, file contents or log output. It SHALL describe what the factory did in general terms. A factory item SHALL have no tier and no question, and MUST NOT cover the pull request's content. When a factory mistake changed the pull request, the fix it needs SHALL be an ordinary item, and the mistake behind it MAY also be a factory item.

#### Scenario: Wasted round
- **WHEN** an acceptance round was repeated without fixing the merge conflict that stopped it
- **THEN** a factory item says a round was spent without a fix and what that cost
- **AND** it has no tier and no question

#### Scenario: Factory mistake changed the pull request
- **WHEN** an acceptance fix resolved a merge conflict by dropping a line the change added
- **THEN** an ordinary item asks about restoring the line
- **AND** a factory item may also report the mistake

#### Scenario: Unexplained run behavior
- **WHEN** a trial pull request was merged during acceptance and no step's records say why
- **THEN** it is a factory item, not a concern that asks the reviewer to explain it

#### Scenario: Review bot skipped the pull request
- **WHEN** the pull request review bot skipped the pull request and reported its check as passing
- **THEN** no factory item reports it

#### Scenario: Factory mistake while testing a private product
- **WHEN** the factory reran a test that creates a record in the product's outside system more often than the test plan allowed
- **THEN** a factory item says live tests were rerun past the plan's limit and which steps did it
- **AND** it names neither the repository nor the system, and does not say what the test creates

### Requirement: A factory item can stand in for a decision, a dispute or a failed acceptance
A factory item MAY list as its source an open decision, an open dispute or a failed acceptance whose entry is only about what the run did and changed nothing in the pull request. It MAY list a decision only when its problem had one of the costs a factory item needs; any other decision that is only about the run SHALL be left off with a reason. A decision that still asks the person to choose something, such as whether to allow a retest, is not only about the run and SHALL stay on the page. A stand-in for a dispute or a failed acceptance needs no cost. The check SHALL count it as that required item, so the same mistake does not appear twice. The check SHALL reject a factory item that lists any other required item, such as a checklist row, another failed step or a late commit.

#### Scenario: Wasted round recorded as a decision
- **WHEN** a decision records that the first acceptance round was repeated without fixing the conflict that stopped it, and the ranking writes a factory item that lists the decision
- **THEN** the check accepts the ranking, and no other item covers the decision

#### Scenario: Unverified row moved to the factory section
- **WHEN** the ranking writes a factory item that lists a checklist row never verified because the tester's browser could not resize
- **THEN** the check rejects the ranking, naming the row

#### Scenario: Run decision that cost nothing
- **WHEN** a decision records that the tester switched to another way of starting its test server, and the round went on
- **THEN** the ranking leaves the decision off with that reason, and no factory item reports it

#### Scenario: Retest that needs the person
- **WHEN** a decision asks the person to allow one more live run, and no factory mistake caused it
- **THEN** the ranking shows it as an ordinary item with a question, and does not leave it off

#### Scenario: Dispute about the run
- **WHEN** an open dispute is only about how the run recorded its evidence and changed nothing in the pull request
- **THEN** a factory item may stand in for it

### Requirement: A script writes factory items for bad evidence and a placed ranking
A script SHALL write a factory item when acceptance evidence cannot be shown, listing each bad or duplicate screenshot, command or journey record and why. The page SHALL leave out each bad record and each duplicate after the first. A script SHALL also write a factory item when it drops an item of the ranking agent's or the page review's because the item could not be shown, or skips a page review edit to an item or to a "Not tried live" line, naming each and why. It SHALL write none for anything else it changes: a field it fills, mends or clears, an item it places, moves or merges, an item it drops when every source the item lists is on the page or was already settled, unless it is a factory item with no factory code of its own, a left-off entry, a "Not tried live" line, or a key evidence pick.

#### Scenario: Two records name one output file
- **WHEN** two command evidence records in a round name the same output file
- **THEN** the page shows the first and leaves out the second
- **AND** a factory item lists the second record and why it is not shown, and no failed step is written for it

#### Scenario: Ranking placed by the script
- **WHEN** the ranking leaves out a decision and the script places it in yellow
- **THEN** no factory item is written for it

#### Scenario: Evidence field cleared
- **WHEN** the script clears an item's evidence field because it held a sentence instead of a recorded command evidence ID
- **THEN** no factory item is written for it

#### Scenario: Only a tag added
- **WHEN** the script's only fix is adding a missing type tag to an item
- **THEN** no factory item is written for it

#### Scenario: Only facts filled
- **WHEN** the script's only changes are adding a missing type tag to one item and filling a required item's link
- **THEN** no factory item is written for them

#### Scenario: Edit skipped
- **WHEN** the script skips a page review edit that removes a failure
- **THEN** a factory item names the edit and says it was not applied

#### Scenario: Item covered by another
- **WHEN** the ranking gives two items the same source, and the script keeps the first
- **THEN** no factory item is written for the second

#### Scenario: Only one of its sources is covered
- **WHEN** the script drops an item that lists a decision settled in an earlier round and a finding nothing else on the page covers
- **THEN** a factory item names the item and says why it was dropped

#### Scenario: Factory item without its code
- **WHEN** the ranking writes a factory item that lists only a decision and no factory code, and the script drops it and places the decision
- **THEN** a factory item names the dropped item and says why

#### Scenario: Item that could not be shown
- **WHEN** the script drops an item because it has no usable link and no source with a record to link to
- **THEN** a factory item names the item and says why it was dropped

#### Scenario: Evidence pick that does not exist
- **WHEN** the page review picks a key evidence file the run does not have
- **THEN** the pick is left out, and no factory item is written for it

### Requirement: Features only tests checked go on a list
The ranking SHALL list, under "Not tried live", each feature that acceptance never tried live and that only automated tests checked, one line per feature naming the tests that check it, with no question, unless the feature is a concern by area. A checklist row that is not verified but names an existing test, when finalize passed with its checks, SHALL be on the list or in an item. The check SHALL reject a ranking that leaves one out, and the fallback SHALL add it to the list.

#### Scenario: One line per feature
- **WHEN** three behaviors of Retest and two of the screenshot viewer passed only automated tests, acceptance never tried them, and acceptance tried both areas live
- **THEN** the list has one line for Retest and one for the viewer, each naming the tests that check it
- **AND** neither is an item

#### Scenario: Row left out
- **WHEN** a checklist row is not verified, names an existing test, finalize passed with its checks, and the ranking puts the row on neither the list nor an item
- **THEN** the check rejects the ranking, naming the row

#### Scenario: Fallback adds the row
- **WHEN** the ranking leaves out such a row
- **THEN** the script adds the row's behavior to the list

### Requirement: A gap is a concern only by area
A feature that only tests checked SHALL be an item, not a list line, only when it falls in a known risk area of the test plan that acceptance never tried live, or in a check the test plan asks acceptance to make that is still open. A check the plan asks for that is still open, or was inconclusive, SHALL be an item even when no test covers it. A spec behavior that neither acceptance nor a test checked SHALL be an item too. A live check the envelope only allows SHALL NOT be an item because it did not run. Each such area or check SHALL be one Risk item, usually yellow, orange when the ranking agent recommends making the check, and never red. An item for a check with no checklist row SHALL still have a source and a link to the test plan, so that the page keeps it. A feature in a risk area that acceptance did try live SHALL go on the list.

#### Scenario: Risk area never tried live
- **WHEN** a known risk area is where OpenSpec's text conflicts with the step's process, and acceptance never ran an agent past the proposal step
- **THEN** one Risk item covers that area

#### Scenario: Risk area tried live
- **WHEN** acceptance ran a strict validation live, and one edge case of it only automated tests checked
- **THEN** the edge case is a line on the list, not an item

#### Scenario: Authorized live check not run
- **WHEN** the acceptance envelope allows three live runs, the plan asks for one check that needs a live run, and acceptance made that check and used no other run
- **THEN** no Risk item covers the unused runs

#### Scenario: Required check not made
- **WHEN** the test plan asks acceptance to have a separate agent session run the new skill, and no round did
- **THEN** one Risk item covers that check and says why it was not made

#### Scenario: Missed reading check has no checklist row
- **WHEN** the plan asks acceptance to compare several prompts, no checklist row covers that, and no round did it
- **THEN** one Risk item covers that check and links to the test plan

#### Scenario: Nobody checked a spec behavior
- **WHEN** a spec says a plain request makes an agent pick the skill, the plan allows no agent sessions, and no test covers it
- **THEN** one Risk item covers that behavior

#### Scenario: Required check was inconclusive
- **WHEN** the tester's records show that an agent check the plan asked for hid the skills it was checking
- **THEN** one Risk item covers that check

### Requirement: Each item leads with a summary
Each item SHALL have a title, a summary of about 400 characters saying what is wrong or at stake, and optional details. The check SHALL reject a summary longer than 600 characters. When the script places the items, it SHALL keep at most 400 characters of a longer summary, ending at a sentence, or at a word when one sentence is longer, and move the rest into the details.

#### Scenario: Slightly long summary
- **WHEN** an item's summary is 450 characters
- **THEN** the check accepts it

#### Scenario: Summary far too long
- **WHEN** an item's summary is 700 characters
- **THEN** the check rejects the ranking, naming the item

#### Scenario: Fallback trims a summary
- **WHEN** the ranking has a 700-character summary
- **THEN** the item's summary keeps its sentences up to 400 characters, and the rest starts its details

### Requirement: The page review checks each page before it is published
After the ranking's check and placing, a fresh agent on the `@lead` role SHALL review the page's content before the page is published. It SHALL review every page, feedback rounds included, whether or not the run's code review is on. It SHALL read the assembled page data, the run's records, including its artifacts folder and its run log, which records each agent's messages and tool calls, and the list of files the pull request changes. It MUST NOT edit the checkout.

#### Scenario: First page of a run
- **WHEN** the ranking of a run's first page passes its check and placing
- **THEN** the page review reads the assembled page data before the page is published

#### Scenario: Feedback round
- **WHEN** a feedback round's ranking is placed
- **THEN** the page review checks that round's page before it is published

#### Scenario: Code review off
- **WHEN** the run's review strategy is none
- **THEN** the page review still checks the page

#### Scenario: Checkout untouched
- **WHEN** the page review finishes
- **THEN** the checkout has no change from it

### Requirement: The page review checks each item against the records
The page review SHALL ask of each item whether it is true against the run's records, judged against the base branch, still a difference the pull request makes, and has options that make sense, and whether each piece of evidence shows what its line says. It SHALL fix what fails through its edits.

#### Scenario: Evidence that does not show its claim
- **WHEN** a key evidence entry's line says single trusted entries are still trusted and its excerpt shows only refusals
- **THEN** the page review takes the entry out of key evidence or raises the gap as a concern

#### Scenario: Item about an earlier round
- **WHEN** an item says checks were removed and then restored within the run, and the pull request's diff against the base branch leaves those checks unchanged
- **THEN** the page review removes the item, or rewrites it to say only what the pull request still changes

#### Scenario: Decision the definition settled
- **WHEN** a decision item records a choice the approved design already made
- **THEN** the page review removes the item and gives that as the reason it is left off

#### Scenario: Item judged against an earlier round
- **WHEN** an item says the product used to fail where it did fail only in an earlier round of this run
- **THEN** the page review rewrites it against the base branch

### Requirement: The page review is not a code review
The page review MUST NOT review the pull request's code. It SHALL read a changed file's diff only when an item points to that file. When it notices a defect in the code anyway, it SHALL add it as a concern of type New finding: red when it breaks a spec behavior, otherwise orange, with a question whose recommended option is "Fix it in the next round", and links to the file and lines.

#### Scenario: Defect noticed while checking an item
- **WHEN** the page review, reading the diff of a file an item points to, notices that a changed function ignores an error
- **THEN** the page has an orange New finding concern about it, linking to the lines, with "Fix it in the next round" recommended

#### Scenario: Defect that breaks a spec behavior
- **WHEN** the defect the page review notices breaks a spec behavior
- **THEN** its New finding concern is red

#### Scenario: Files no item points to
- **WHEN** the pull request changes a file that no item points to
- **THEN** the page review does not read that file's diff

### Requirement: The page review traces factory items to a cause
The page review SHALL trace each factory item the ranker wrote, and each change outside the run that no step explains, to its cause in the run's records, and SHALL add the cause and the evidence for it to the item. When the cause is in the pull request, the item SHALL become a red concern of type Failure. When the cause is outside the factory, the page review SHALL remove the item, or make it an ordinary concern when it changed the pull request. It SHALL remove a factory item whose problem had none of the costs a factory item needs, unless the item stands in for an open dispute or a failed acceptance, and SHALL add one only for a problem that had a cost. Factory items a script wrote SHALL NOT be traced or removed.

#### Scenario: Unexplained merge
- **WHEN** a trial pull request was merged and no item says why
- **THEN** a factory item names the push that caused it, the step that made it, and the evidence in the run's records

#### Scenario: Cause in the repository's instructions
- **WHEN** a factory item says the pack's rule made an agent remove tests, and the records show the agent followed a rule in the repository's own instructions
- **THEN** the item becomes an ordinary concern that names that rule and links to where it is written

#### Scenario: Cause in an outside service
- **WHEN** a factory item says the run let the pull request through without the review bot's review, and the records show the bot skipped it on its own
- **THEN** the page review removes the item

#### Scenario: Cause in the pull request
- **WHEN** the page review traces a factory item to code the pull request changes
- **THEN** the item becomes a red Failure concern with a question

#### Scenario: Factory item a script wrote
- **WHEN** a script wrote a factory item for a duplicate evidence record
- **THEN** the page review does not trace it

#### Scenario: Problem without a cost
- **WHEN** the ranker's factory item says a check had to be started twice, and the records show the second start worked and nothing was lost
- **THEN** the page review removes the item

#### Scenario: Stand-in for a dispute
- **WHEN** a factory item stands in for an open dispute about how the run recorded its evidence, and the problem had no cost
- **THEN** the page review keeps the item

#### Scenario: Ranked decision about the run
- **WHEN** the ranking shows a decision that is only about the run, had no cost and asks the person nothing
- **THEN** the page review removes it with that reason

#### Scenario: Missed problem with a cost
- **WHEN** the records show a review round ran that could not have helped, and no item says so
- **THEN** the page review adds a factory item with the cause and the evidence for it

### Requirement: The page review returns edits that a script applies
The page review SHALL return its fixes as a list of edits, each naming by its id the item it changes: remove an item, move it to another tier, change the fields it names among its title, summary, details, options and links while keeping the rest, add an item, or put back a decision the ranking left off. Edits MAY also change the key evidence picks and the "Not tried live" lines; an edit that names a "Not tried live" line and does not remove it SHALL change that line, keeping the part the edit does not give. A factory item added without a slug SHALL get one made from its title. A script SHALL apply the edits to the placed ranking, and the ranking's check and placing SHALL then run once more. The page SHALL NOT be reviewed again.

#### Scenario: Edits applied
- **WHEN** the page review returns an edit moving an item from orange to yellow and an edit changing another item's summary
- **THEN** the published page shows both changes

#### Scenario: Edit changes one field
- **WHEN** the page review returns an edit that changes only a Late commit item's summary
- **THEN** the published item shows the new summary and keeps its type, title, commit links, size and questions

#### Scenario: Decision left off by mistake
- **WHEN** the ranking left a decision off, saying the design settled it, and the design does not mention it
- **THEN** the page review puts the decision back in a tier, and it is no longer left off

#### Scenario: Check runs after the edits
- **WHEN** the edits leave a required item out
- **THEN** the placing puts it back in its tier

#### Scenario: Replacement of a "Not tried live" line
- **WHEN** the page review returns a replacement naming a "Not tried live" line, with corrected text
- **THEN** the published page shows the corrected line

#### Scenario: Correction gives one part of a "Not tried live" line
- **WHEN** the page review returns an edit that names a "Not tried live" line and gives only corrected tests, whichever action it uses to change the line
- **THEN** the published line has the corrected tests and keeps its feature, and no factory item reports the edit

#### Scenario: New "Not tried live" line lacks a part
- **WHEN** the page review returns an edit that adds a "Not tried live" line and gives only its tests
- **THEN** the line is not added, and a factory item names the edit

#### Scenario: Factory item added without a slug
- **WHEN** the page review adds a factory item with a title and no slug
- **THEN** the published page shows the factory item, with a source made from its title

#### Scenario: No edits
- **WHEN** the page review finds nothing to fix
- **THEN** the page is published as the ranking was placed

### Requirement: The script limits what an edit can do
The script SHALL NOT apply an edit that removes a failure or an open dispute, that removes a decision without giving a reason, or that removes any other item or "Not tried live" line the page must have and nothing else on it covers. An edit that names an item the ranking does not have SHALL be skipped. An edit SHALL also be skipped, leaving the item as it was, when the placement could not keep the item the edit leaves at all: an item with no title or summary, a promoted item with no type, a new finding with no link to a committed file, a factory item that breaks a factory rule, or an item with no link and no record to link to. Any other part of an edit that breaks a ranking rule SHALL NOT stop the rest of the edit: the script SHALL apply the edit, and the placement SHALL mend or drop that part. An edit SHALL NOT be skipped for a fact a script fills, such as an item's type, a commit link or a size. When an edit leaves an item below its required tier, the placing SHALL raise it. A removed decision SHALL count as left off, with the edit's reason. An edit SHALL NOT move a ranked item into factory.

#### Scenario: Edit removes a failure
- **WHEN** an edit removes the item for a failed finalize
- **THEN** the item stays on the page

#### Scenario: Edit removes a required line
- **WHEN** an edit removes the "Not tried live" line of a checklist row that only CI verified, and nothing else covers the row
- **THEN** the line stays as it was, and a factory item names the edit

#### Scenario: Decision removed with a reason
- **WHEN** an edit removes a decision item and says the approved design already made that choice
- **THEN** the item is not on the page, and the check counts the decision as left off

#### Scenario: Edit names an unknown item
- **WHEN** an edit names an item the ranking does not have
- **THEN** the script skips it

#### Scenario: Ranked item moved into factory
- **WHEN** an edit moves an orange item into factory
- **THEN** the script skips it, and the item stays orange

#### Scenario: Correction without a type
- **WHEN** an edit corrects a false sentence in a Late commit item's details and gives no type and no `Tests:` sentence
- **THEN** the script applies it, and the published item shows the correction with its type and size

#### Scenario: Replacement without a required type
- **WHEN** an edit replaces an item that lists a decision source, and its new type leaves out Agent decision
- **THEN** the published item shows the edit's text, with Agent decision added to its type

#### Scenario: Correction with a broken question
- **WHEN** an edit corrects an item's text and replaces its two spec-change dispute questions with one question covering both
- **THEN** the published item shows the corrected text, and the placement gives it one question per dispute again, and no factory item is written for it

#### Scenario: Replacement that empties the summary
- **WHEN** a replacement gives an item an empty summary
- **THEN** the edit is skipped, the item keeps its summary, and a factory item names the edit

#### Scenario: Question added to a factory item
- **WHEN** a replacement gives a factory item a question
- **THEN** the edit is skipped, and the factory item stays as it was

### Requirement: A failed page review script leaves the page as placed
When the page review's own preparation or the applying of its edits fails, the page SHALL be published from the ranking as it was placed, with a factory item saying that the page was not reviewed, or that its edits were not applied, and why. The run SHALL go on. An error in assembling the page's content, which publish also needs, SHALL fail the publish, as it does today.

#### Scenario: Preparing the review fails
- **WHEN** the script that prepares the page review fails while listing the files the pull request changes
- **THEN** the page review does not run, and the page is published from the placed ranking
- **AND** a factory item says the page was not reviewed and why

#### Scenario: Applying the edits fails
- **WHEN** the script that applies the page review's edits fails
- **THEN** the page is published from the placed ranking
- **AND** a factory item says the edits were not applied and why

### Requirement: A page review agent that fails outright fails the run
The page review SHALL be tried once more when it fails on a transient error or ends without output that fits its schema. When it still fails, the run SHALL fail, and resuming the run SHALL run the page review again.

#### Scenario: Second attempt succeeds
- **WHEN** the page review's first attempt ends without output that fits its schema and the second returns edits
- **THEN** the edits are applied and the page is published

#### Scenario: Both attempts fail
- **WHEN** both attempts of the page review fail
- **THEN** the run fails, naming the page review, and resuming it runs the page review again

### Requirement: Concerns the page review adds have their own source
A concern the page review adds, or a factory item it turns into a concern, SHALL have a source of its own that the check accepts in a tier without a matching required entry. A later round SHALL track that source like any other item's: its answer, and whether that answer closed it.

#### Scenario: Factory item becomes a concern
- **WHEN** the page review turns a factory item into a red Failure concern
- **THEN** the check accepts it in red

#### Scenario: Added concern answered
- **WHEN** the reviewer answers a New finding concern with "Leave it for me to handle" in round 1
- **THEN** round 2 does not require it

### Requirement: Only listed late commits are commit sources
After the ranking, a script SHALL remove from each item every commit source that is not on the run's list of commits after the accepted head, and SHALL drop an item left with no source.

#### Scenario: Reviewed commit cited as late
- **WHEN** an item cites a commit that the finalize review already covered and the list of late commits does not include
- **THEN** the script removes that commit from the item's sources
- **AND** drops the item when it has no other source

### Requirement: Every option has a kind
Every option on the page SHALL carry a kind: accept when choosing it accepts the item as it is, follow-up when it files an issue and changes nothing in the pull request, and work when it asks the next round for work. An option the ranking or the page review writes SHALL carry a kind, and only its kind SHALL say what choosing it does. No script SHALL read meaning from the id of an option the workflow did not write.

#### Scenario: Ranking's own accept option
- **WHEN** the ranking recommends its own option "Keep the earlier answer", with the id `keep-earlier` and the kind accept, on an agent decision
- **THEN** the item can be yellow, and choosing the option asks no work

#### Scenario: Ranking's own work option
- **WHEN** the ranking offers its own option "Try it on a phone" with the kind work
- **THEN** the item's question asks for work, and choosing the option sends it to the next round

#### Scenario: Ranking's own follow-up option
- **WHEN** the ranking offers its own option with the kind follow-up and the id `defer`
- **THEN** the page shows it as "File a follow-up issue" with the workflow's wording, and choosing it files an issue

### Requirement: The workflow writes the standard options
The standard options SHALL come from the workflow, each with its own id and a fixed kind and label: "Fix it in the next round" (work), "Leave it for me to handle" (accept), "File a follow-up issue" (follow-up), "Run a review round" (work), "Keep it without a review" (accept), "Retest" (work), "Continue without retesting" (accept), the spec edit (work) and dropping a dispute (accept). One an agent writes SHALL keep that id, kind and label, and any detail it adds.

#### Scenario: Ranking rewords a standard option
- **WHEN** the ranking offers "Run a review round" with its own wording and the kind accept
- **THEN** the page shows the workflow's wording, and the option asks for work

### Requirement: Scripts fill the facts they own
After the ranking and again after the page review's edits, a script SHALL set on each item the facts it owns: the type of each record the item covers, its sources, the link of each required record the item covers when the item lacks it, each late commit's link and size from git, and the standard options. The check SHALL NOT reject an item for a missing or different fact that a script fills, and SHALL NOT look in an item's text for a size or a `Tests:` sentence.

#### Scenario: Late commit without its size
- **WHEN** the ranking writes a Late commit item whose details give no size and no `Tests:` sentence
- **THEN** the check accepts it, and the page shows the commit's link and its size as git reports it

#### Scenario: Wrong size in the text
- **WHEN** the ranking's details say a late commit changed two files, and git says it changed three
- **THEN** the page shows the size git reports

#### Scenario: Type left out
- **WHEN** the ranking merges a failed behavior and a dispute into one item and types it only Failure
- **THEN** the page shows the item's type as `Failure, Dispute`

#### Scenario: Required record's link left out
- **WHEN** the ranking writes an item that covers a checklist row and has no link to the row
- **THEN** the check accepts it, the page links the item to the row, and no factory item names the link

### Requirement: The placement mends a field that breaks a rule
When an item the ranking agent or the page review wrote has a field that breaks a ranking rule, and the fix is clear, the placement SHALL fix or drop that field and keep the rest of the item. It SHALL clear an evidence field that names no recorded command evidence, drop a retest option from an item with no journeys, drop a left-off entry that is not an agent decision, and fill a missing or broken link from the records of the item's sources.

#### Scenario: Evidence that is not an ID
- **WHEN** an item's evidence field holds a sentence or several IDs
- **THEN** the item is placed with its evidence cleared, and keeps its title, summary, links and questions

#### Scenario: Retest with no journeys
- **WHEN** an item that lists no journeys offers a retest option
- **THEN** the item is placed without that option, and keeps its other options

#### Scenario: Left-off entry for a review finding
- **WHEN** the ranking leaves off a review finding with a reason
- **THEN** the left-off entry is dropped, and the finding is placed in its required tier

#### Scenario: Item with no links
- **WHEN** an item covering a checklist row and a decision has no links
- **THEN** the item is placed with links to the row's evidence and the decision's log entry

#### Scenario: Nothing to mend from
- **WHEN** a new finding has no links and no source with a record to link to
- **THEN** the item is dropped, and a factory item names it and says why

### Requirement: A live test gets CI credit only when CI runs it
A checklist row that is not verified and names a test whose plan entry marks it live SHALL count as verified by CI only when that entry says CI runs the test. Naming the test's file, or another test, as well SHALL NOT change that.

#### Scenario: Live test outside CI
- **WHEN** a checklist row is not verified, names a live test whose plan entry does not say CI runs it, and finalize passed CI
- **THEN** the row's item is red

#### Scenario: Live test file named too
- **WHEN** such a row also names the live test's committed file
- **THEN** the row's item is still red

#### Scenario: Live test and a CI test named
- **WHEN** such a row names a live test whose plan entry does not say CI runs it, and also names a test CI runs
- **THEN** the row's item is still red

#### Scenario: Live test CI runs
- **WHEN** a checklist row is not verified, names a live test whose plan entry says CI runs it, and finalize passed CI
- **THEN** the row counts as verified by that test

### Requirement: The ranking reads every round's exploration log
The ranking agent SHALL read the exploration log of each acceptance round, not only the last.

#### Scenario: Problem seen in round 1
- **WHEN** round 1's tester logged a problem in a live trial, and round 3's log does not mention it
- **THEN** the ranking agent reads it in `exploration-log-round-1.md` and can rank it

### Requirement: A factory problem is reported only when it had a cost
Ranking and page review SHALL report a factory mistake only if, by the time the page is written, it:
- lost an agent's work, or left a needed check undone;
- put something false on the page, in the pull request or in a committed record;
- gave the person an extra decision;
- spent a whole round or pass that could not have helped when it started; or
- changed something outside the run, against the plan or unexplained.

Eligible open-dispute and failed-acceptance stand-ins need no cost.

#### Scenario: Mistake put right later
- **WHEN** acceptance's CI report counted skipped tests as passed, and finalize later ran those tests and they passed
- **THEN** no factory item reports it

#### Scenario: Mistake put right at the cost of a round
- **WHEN** a mistake of the factory's was put right, and putting it right took an acceptance round that could not have helped
- **THEN** a factory item reports the round

#### Scenario: Step kept to the pack's limits
- **WHEN** the test plan gave acceptance an automated suite, and the tester did not run it because the pack tells it not to
- **THEN** no factory item reports it

#### Scenario: Round that found a setup problem
- **WHEN** round 1 could not build the product in the tester's container, the fix prepared another one, and round 2 passed
- **THEN** no factory item reports round 1

#### Scenario: Round that could not help
- **WHEN** a round started only to retest something that needed the person's permission first
- **THEN** a factory item says the round was spent and why

#### Scenario: Check left undone
- **WHEN** a mistake of the factory's used up the live runs, so a check the change needed never ran
- **THEN** a factory item says which kind of check was left undone and what used up the runs
