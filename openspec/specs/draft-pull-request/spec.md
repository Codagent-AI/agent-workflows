# draft-pull-request Specification

## Purpose
Defines how the pack reaches the forge, opens and keeps the change's pull request as a draft, publishes its description, and reports CI and review state for each acceptance round.

## Requirements

### Requirement: Forge calls go through the Archon forge CLI
Every pull request read and write, review threads and comments included, SHALL run as `archon forge <op> --data-file <file>`, with authored content only in the data file.

#### Scenario: Failed read
- **WHEN** the envelope has `ok: false`
- **THEN** the check fails with the operation and the error kind and message

#### Scenario: Write is refused or unverified
- **WHEN** a write's `mutation.outcome` is `refused`, `verification_failed` or `outcome_unknown`
- **THEN** the check fails with that outcome, and names anything the forge may have left behind

#### Scenario: Audit not persisted
- **WHEN** the CLI exits with status 2
- **THEN** the check fails saying the run audit was not persisted and to check the forge before retrying

#### Scenario: No envelope
- **WHEN** the CLI prints no JSON envelope
- **THEN** the check fails with the exit status and stderr

### Requirement: The pack opens or updates the pull request from the files
The pack SHALL open or update the pull request from the title and description files.

#### Scenario: Pack publishes
- **WHEN** `pr-title.txt` and `pr-body.md` exist
- **THEN** a script node creates or updates the pull request from them

### Requirement: A new pull request opens as a draft on the run's base branch
When the branch has no open pull request, the workflow SHALL create one as a draft against the run's base branch, with the generated description as its body. The run's base branch is the `BASE_BRANCH` Archon resolved for the run, from `--base`, the item's landing branch or the repository's `worktree.baseBranch`, or, when Archon resolved none, the remote's default branch.

#### Scenario: No pull request exists
- **WHEN** the branch has no open pull request, the title file is not empty, and the run's base branch is the remote's default branch
- **THEN** a draft pull request is created with the title, the default branch as base, and the description between the generated-body markers

#### Scenario: Run launched with a base
- **WHEN** the run was launched with `--base integration` and the branch has no open pull request
- **THEN** the draft pull request is created with `integration` as base

#### Scenario: Title is empty
- **WHEN** the pull request must be created and the title is empty
- **THEN** the step fails saying the title is missing or empty

#### Scenario: Default branch unknown
- **WHEN** the run has no base branch and the remote's default branch cannot be read
- **THEN** the step fails naming the remote

### Requirement: An existing pull request keeps what a human added
When the branch already has an open pull request, the workflow SHALL replace only the generated block of its body.

#### Scenario: Body has markers
- **WHEN** the body holds the start and end markers in order
- **THEN** only the text from the start marker through the end marker is replaced

#### Scenario: Body has no markers
- **WHEN** the body has no ordered markers
- **THEN** the generated block is placed before the old body

### Requirement: An existing pull request stays a draft
When the branch already has an open pull request, the workflow SHALL keep it a draft.

#### Scenario: Pull request had been marked ready
- **WHEN** the open pull request is not a draft when its body is updated
- **THEN** it is converted back to a draft

### Requirement: The description must be publishable
The workflow SHALL fail when the description is missing, empty or contains a body marker.

#### Scenario: Description contains a marker
- **WHEN** `pr-body.md` contains a start or end marker
- **THEN** the step fails because the workflow adds the markers

#### Scenario: Description file is missing
- **WHEN** `pr-body.md` is missing or empty
- **THEN** the step fails naming the file

### Requirement: The pull request matches the local head
The workflow SHALL check that the branch has exactly one open draft pull request with a base branch whose head revision is local `HEAD`.

#### Scenario: Pull request matches
- **WHEN** the pull request is open, a draft, has a base, and its head equals local `HEAD`
- **THEN** the check passes, prints the URL and writes the URL, number, branch, base, draft state and head revision

#### Scenario: Forge lags behind a push
- **WHEN** the head does not match on the first attempt
- **THEN** the check reads again up to the configured attempts, the configured seconds apart, before it fails

#### Scenario: Detached head or none found
- **WHEN** `HEAD` is detached or the branch has no open pull request
- **THEN** the check fails saying so, and one implementor repair runs, continuing the pull request step's session

### Requirement: The matching pull request is recorded
The workflow SHALL record the pull request it found in `pull-request.json`.

#### Scenario: Record written
- **WHEN** the check passes
- **THEN** `pull-request.json` holds the URL, number, branch, base, draft state and head revision

### Requirement: The pull request is converted back to a draft after each push
After an acceptance push, the workflow SHALL convert the pull request back to a draft.

#### Scenario: Pull request was marked ready
- **WHEN** the pull request is not a draft after a push
- **THEN** the draft step converts it and the check passes

#### Scenario: Forge refuses the conversion
- **WHEN** the forge refuses the draft operation
- **THEN** the run fails, because no agent can resolve it

### Requirement: The pull request is checked again after the push
After an acceptance push, the workflow SHALL check the pull request again.

#### Scenario: Pull request does not match after the push
- **WHEN** the check still fails after ten attempts
- **THEN** one implementor repair runs in the fix session, and a second failure fails the run

### Requirement: The CI wait is bounded
The wait SHALL poll the pull request's checks, reviews and merge state every 30 seconds for up to 15 minutes. When no check has appeared 3 minutes into the wait, the branch SHALL be treated as having no CI.

#### Scenario: No checks exist
- **WHEN** no check has appeared 3 minutes into the wait and the merge state is known
- **THEN** polling ends, the wait reports its result as it would at the deadline, and the report says no CI checks appeared and that a check registering later is not covered

#### Scenario: Deadline passes
- **WHEN** checks are still pending after 15 minutes
- **THEN** polling ends and the status is `pending`

### Requirement: The CI wait ends early when the outcome is settled
The wait SHALL stop earlier when polling again cannot change the outcome.

#### Scenario: All checks pass
- **WHEN** at least one check exists, all have passed, and the merge state is known
- **THEN** polling ends before the deadline

#### Scenario: A check fails
- **WHEN** a check has failed, a review requests changes, or the merge state is `conflict`
- **THEN** polling ends at once

### Requirement: A failed forge read ends the wait with an error
The wait SHALL report status `error` with the problem when a forge read fails.

#### Scenario: Forge read fails
- **WHEN** a read of checks, reviews, merge state or comments fails, or no pull request is found
- **THEN** the status is `error` with the problem

### Requirement: CI status follows a fixed precedence
The final status SHALL be `failed` when a check failed, a review requests changes or the pull request conflicts, else `comments` when there is actionable feedback, else `pending` when a check is unfinished or the merge state is unknown, else `passed`.

#### Scenario: Failed beats comments
- **WHEN** a check failed and an unresolved thread exists
- **THEN** the status is `failed`

#### Scenario: Unclassified check
- **WHEN** a check is gated, unknown or otherwise neither green nor red
- **THEN** it counts as pending and not as passed

#### Scenario: Latest review per reviewer
- **WHEN** a reviewer requested changes and then approved
- **THEN** that reviewer does not block

### Requirement: The CI report gives the tester evidence to judge
The wait SHALL write `ci/round-<n>.md` with the status, the pull request, the head, the failed checks' log tails, conflicting files, blocking reviews, comments and check lists. Each unresolved review thread in the report SHALL carry the thread's id.

#### Scenario: Failed check
- **WHEN** a check failed
- **THEN** the report holds the last 100 lines of its log, for at most the first ten failed checks

#### Scenario: Head moved
- **WHEN** local `HEAD` or the pull request head differs from the head the checks were read for
- **THEN** `head_moved` is true and the report says so

#### Scenario: Unresolved thread
- **WHEN** the report lists an unresolved review thread
- **THEN** it gives the thread's id with its file, line, author and comments

#### Scenario: Outdated thread
- **WHEN** an unresolved review thread is outdated
- **THEN** the report lists it with its file, marked outdated, and with no line

### Requirement: Unresolved threads are actionable feedback
The wait SHALL count unresolved review threads as actionable feedback, including those whose latest comment is from the pull request's author. A top-level conversation comment SHALL be listed in the CI report as informational and SHALL NOT count as feedback, whoever wrote it. The run's own replies, which end with the line `<!-- codagent-reply -->`, SHALL NOT count as feedback. An author is a bot only when the forge gives the author's `type` as `bot`.

#### Scenario: Thread answered by the author
- **WHEN** the latest significant comment of an unresolved thread is from the pull request's author and does not end with the marker
- **THEN** the thread counts as feedback

#### Scenario: Author's top-level comment
- **WHEN** a top-level comment is from the pull request's author and does not end with the marker
- **THEN** it is listed as informational and does not count as feedback

#### Scenario: Request to a review bot
- **WHEN** a person's top-level comment says only `@greptileai`
- **THEN** it is listed as informational, starts no fix cycle, and does not fail finalize

#### Scenario: Thread answered by the run
- **WHEN** the latest significant comment of an unresolved thread ends with the marker
- **THEN** the thread is deferred and does not count as feedback

#### Scenario: Run's own top-level comment
- **WHEN** a top-level comment ends with the marker
- **THEN** it does not count as feedback

#### Scenario: Bot comment
- **WHEN** a top-level comment is from an author whose forge `type` is `bot`
- **THEN** it is listed as informational and does not count as feedback

#### Scenario: Author of unknown kind
- **WHEN** a top-level comment's author has no `type`
- **THEN** it is listed as informational and does not count as feedback

### Requirement: Agents write the pull request files and the workflow pushes
Agents SHALL commit and write the pull request's title and description to files, and SHALL NOT push. Before the pull request opens or updates, the workflow's push SHALL push the branch, under the same rules as every push the workflow makes: the branch of the same name with its upstream set, no push from the base branch, retries for transient errors, failures left to a person, and one repair, in the pull request step's session, for any other failure.

#### Scenario: Agent opens the draft
- **WHEN** `open-draft-pr` ends
- **THEN** `pr-title.txt` and `pr-body.md` hold the title and the description, and no agent has pushed, created or edited a pull request

#### Scenario: Implementor cannot push
- **WHEN** the implementor is blocked by a decision only a human can make
- **THEN** it reports `blocked` with the reason, and the publish step fails with `REPAIR_BLOCKED: <reason>`

#### Scenario: Branch made from the default branch
- **WHEN** the change's branch was created from `origin/main`, so its upstream is `main`
- **THEN** the first push goes to the branch of the same name and sets it as the upstream, and `main` is unchanged

#### Scenario: First push fails on a hook
- **WHEN** the first push fails because a pre-push hook fails
- **THEN** the pull request step's session repairs it once, and the run fails when the push still fails

#### Scenario: Expired credentials
- **WHEN** the first push is refused because the credentials expired
- **THEN** the run fails, saying to log in again and resume the run, and no agent runs

### Requirement: The pull request stays a draft until finalize
The pull request SHALL stay a draft through the acceptance rounds, and finalize SHALL mark it ready for review.

#### Scenario: Acceptance rounds
- **WHEN** an acceptance round pushes a fix
- **THEN** the pull request is still a draft

#### Scenario: Finalize marks it ready
- **WHEN** finalize starts
- **THEN** a script marks the pull request ready for review through `archon forge`

#### Scenario: Forge refuses to mark it ready
- **WHEN** the forge refuses the ready operation
- **THEN** finalize fails, and the run goes on to write the review package

### Requirement: Each round's publish rewrites the generated description
Each round's publish SHALL rewrite the generated block of the pull request description with the implementor's change summary, the run's state line, and, when the review page is on, a list of every round's review page, oldest first, each new round added at the end. The change summary SHALL describe the change and its commits and SHALL NOT report test or validation results, which later steps make stale.

#### Scenario: Package is written
- **WHEN** round 2's page is written
- **THEN** the generated block holds the change summary, the state line, and links to the round 1 and round 2 pages in that order

#### Scenario: Page entries
- **WHEN** the reviewer sent feedback from round 1's page and round 2's page is written
- **THEN** round 1's entry says feedback was sent, and round 2's entry is marked as the current page

#### Scenario: Merge chosen
- **WHEN** the reviewer chooses Merge on a page and the merge succeeds
- **THEN** that page's entry says it was merged from that page

#### Scenario: Merge refused
- **WHEN** the reviewer chooses Merge on a page and the forge refuses it
- **THEN** the next publish's entry for that page says Merge was chosen and refused, with the reason

#### Scenario: Archon's address is unknown
- **WHEN** the run does not know Archon's address
- **THEN** each entry names its round and the run, and the description says to open the pages from Archon's UI or with the `implement-on-archon` skill

#### Scenario: Summary leaves out test results
- **WHEN** the implementor writes the change summary for the draft pull request
- **THEN** the summary describes the change and its commits, and no test results appear in the description

#### Scenario: Person added text
- **WHEN** the description has text outside the generated-body markers
- **THEN** that text stays as it was

#### Scenario: Page off
- **WHEN** `review_page` is off and the run publishes
- **THEN** the generated block holds the change summary and the state line, and no list of pages

### Requirement: Comments are read through the forge
The wait SHALL read review threads with `pr.threads` and conversation comments with `workitem.comments`, every page of each.

#### Scenario: More than one page
- **WHEN** the pull request has over 100 review threads or conversation comments
- **THEN** the wait reads all of them and judges them like any others

### Requirement: Forge access is checked before agents run
The first node after input validation SHALL check that a forge plugin serves the host of the branch's remote with every operation the pack uses, and that its credential resolves. The operations include `pr.threads`, `workitem.comments`, `pr.thread.reply` and `pr.thread.resolve`, and also `pr.merge` and `workitem.create` when the run publishes a review page. The node SHALL also read the account the credential acts as, and SHALL refuse a plugin that reports that account without a `type` field.

#### Scenario: Plugin and credential are ready
- **WHEN** `archon forge check` reports a plugin and a credential for the remote's host, and the acting account carries a `type`
- **THEN** the node passes and prints the plugin, its version, the host and the credential source

#### Scenario: Remote has no usable host
- **WHEN** the branch's remote has no URL, or no host can be read from it
- **THEN** the run fails before any agent node runs

#### Scenario: CLI argv is missing
- **WHEN** `ARCHON_CLI_COMMAND` is not a JSON array of strings
- **THEN** the node fails naming the variable

#### Scenario: Forge cannot merge
- **WHEN** the run publishes a review page and the forge plugin does not offer `pr.merge`
- **THEN** the run fails before any agent node runs, naming the missing operation

#### Scenario: Forge cannot file issues
- **WHEN** the run publishes a review page and the forge plugin does not offer `workitem.create`
- **THEN** the run fails before any agent node runs, naming the missing operation

#### Scenario: No review page
- **WHEN** a launch sets `review_page: false` or `stop_after: acceptance`, and the forge plugin does not offer `pr.merge` or `workitem.create`
- **THEN** the check does not ask for them

#### Scenario: Forge cannot read or answer threads
- **WHEN** the forge plugin does not offer `pr.threads`, `workitem.comments`, `pr.thread.reply` or `pr.thread.resolve`
- **THEN** the run fails before any agent node runs, naming the missing operation

#### Scenario: Plugin too old to report the account type
- **WHEN** the acting account comes back without a `type` field
- **THEN** the run fails before any agent node runs, saying the forge plugin is too old to tell bots from people and to update it with `archon plugin update`

#### Scenario: Account kind unknown
- **WHEN** the acting account comes back with `type` set to null
- **THEN** the check passes

#### Scenario: Acting account cannot be read
- **WHEN** the forge refuses to read the acting account as `authorization`, as it does for a GitHub App token
- **THEN** the check passes without it

### Requirement: The CI report lists comment reviews
The CI report SHALL list each submitted review that comments without approving or requesting changes and has text in its body, unless the review is handled. Each entry SHALL give the review's id, author and full body. A review of this kind SHALL be listed on its own, not only the latest one per reviewer.

#### Scenario: Findings only in the body
- **WHEN** a bot submits a comment review whose findings are in the body, and the pull request has no review thread
- **THEN** the report lists the review with its id, author and body

#### Scenario: Two reviews from one reviewer
- **WHEN** a reviewer submits a comment review with text, and later another one with text
- **THEN** the report lists both

#### Scenario: Review with an empty body
- **WHEN** a review has no text of its own, such as the one a forge creates for a reply on a thread
- **THEN** the report does not list it, and it does not replace an earlier review by the same author

#### Scenario: Review already handled
- **WHEN** finalize handled a review in an earlier cycle or review round, and its body has not changed
- **THEN** the report does not list it, in finalize or in a review retest

#### Scenario: Pending or dismissed review
- **WHEN** a review is not submitted yet, or was dismissed
- **THEN** the report does not list its body

### Requirement: An approving review's text is informational
The CI report SHALL list the body of an approving review that has text as informational, and the review SHALL NOT count as feedback.

#### Scenario: Approval with a note
- **WHEN** a reviewer approves with the body "Looks good, one idea for later"
- **THEN** the report lists the text as informational, and the status does not change

### Requirement: Comment reviews do not change an acceptance round's CI status
In an acceptance round or a review retest, comment reviews SHALL be listed in the CI report for the tester to judge, and SHALL NOT change the CI status.

#### Scenario: Comment review during acceptance
- **WHEN** every check passed and the only thing on the pull request is a comment review with text
- **THEN** the round's CI status is `passed`, and its report lists the review

#### Scenario: Review names a real defect
- **WHEN** a listed review describes a defect that the tester confirms in the implementation
- **THEN** the tester reports it as a finding of the round

### Requirement: The description names the change folder where it is at the published head
When the published head has the change archived, every publish SHALL replace the change's old folder path in the change summary with the archived folder's path, for the folder itself and for any path inside it. This SHALL apply in inline code, plain text, link labels and link targets. The pull request description, the review page and the summary the page reviewer reads SHALL all have the replaced paths. When the head does not have the change archived, the paths SHALL stay as written.

#### Scenario: Folder in inline code
- **WHEN** the summary says `` `openspec/changes/demo/` `` and the published head has the change at `openspec/changes/archive/2026-12-28-demo/`
- **THEN** the description and the review page say `` `openspec/changes/archive/2026-12-28-demo/` ``

#### Scenario: File in plain text
- **WHEN** the summary names `openspec/changes/demo/design.md` in a sentence with no code formatting, and the change is archived at the published head
- **THEN** the description names the same file in the archived folder

#### Scenario: Folder at the end of a sentence
- **WHEN** a sentence in the summary ends with `openspec/changes/demo.` and the change is archived at the published head
- **THEN** the description names the archived folder and keeps the full stop

#### Scenario: Link to a file in the change
- **WHEN** a link's label and target both name `openspec/changes/demo/proposal.md`, and the change is archived at the published head
- **THEN** the label names the file in the archived folder, and the link opens that file at the published head

#### Scenario: Path with a leading dot or slash
- **WHEN** the summary names `./openspec/changes/demo/` or `/openspec/changes/demo/`, and the change is archived at the published head
- **THEN** the description names the archived folder with the same leading characters

#### Scenario: Link label that ends with a URL
- **WHEN** a link's label ends with a full URL, its target is `openspec/changes/demo/proposal.md`, and the change is archived at the published head
- **THEN** the label stays as written, and the link opens the archived file at the published head

#### Scenario: Archive was not committed
- **WHEN** the archive moved the folder in the worktree, its commit failed, and the run publishes a head that still has `openspec/changes/demo/`
- **THEN** the description keeps `openspec/changes/demo/`, and links to its files open them at the published head

#### Scenario: Draft before the archive
- **WHEN** the draft pull request opens before the change is archived
- **THEN** its description keeps `openspec/changes/demo/`

#### Scenario: Merged after the archive
- **WHEN** the run updates the description after the pull request merges
- **THEN** the description still names the archived folder

#### Scenario: Page reviewer reads the summary
- **WHEN** the page reviewer reads the summary before a page is published, and the change is archived at the head
- **THEN** the summary it reads names the archived folder

### Requirement: Other paths and URLs in the description stay as written
Replacing the change's old folder path SHALL NOT change a full URL, a path in another change's folder, a path that is already in the archive, or a longer path that only contains the old folder's path.

#### Scenario: Another change with a similar name
- **WHEN** the summary names `openspec/changes/demo-two/` and the run's change is `demo`
- **THEN** that path stays as written

#### Scenario: Full URL
- **WHEN** the summary has a full URL that contains `openspec/changes/demo/`, including one with a pair of parentheses before that path
- **THEN** the URL stays as written

#### Scenario: Path already in the archive
- **WHEN** the summary already names `openspec/changes/archive/2026-12-28-demo/`
- **THEN** that path stays as written, however many times the run publishes

#### Scenario: Longer path
- **WHEN** the summary names `examples/openspec/changes/demo/` or `../openspec/changes/demo/`
- **THEN** that path stays as written

### Requirement: The change summary leaves out what the run settles later
The change summary SHALL NOT list a check that a later step of the run is to make. It SHALL NOT give a measured figure, such as a size or a time, unless the approved definition sets it as a target or the person asks for it. It MAY list what a person has to do before merging that no step of the run does. This SHALL hold for the first summary and for one a feedback round updates.

#### Scenario: Trial given to acceptance
- **WHEN** the test plan has acceptance make a trial before the merge, and the implementor writes the first summary
- **THEN** the summary does not list the trial as something to do before merging

#### Scenario: Size measured during implementation
- **WHEN** the implementor measured a download of about 290 KB, and the definition sets no size
- **THEN** the summary does not give the size

#### Scenario: Target set by the definition
- **WHEN** the approved definition says the download stays under 500 KB
- **THEN** the summary may name the 500 KB limit

#### Scenario: Step only a person can do
- **WHEN** a secret has to be added to the repository's settings before the merge, and no step of the run can add it
- **THEN** the summary may list it under what to do before merging

#### Scenario: Person asks for a figure
- **WHEN** the person asks on the review page for the measured size in the description
- **THEN** the feedback round's summary gives it
