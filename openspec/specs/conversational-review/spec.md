# conversational-review Specification

## Purpose
Lets a person decide a finished review round in conversation with an agent, which gives a second opinion on each open item and sends the answer to the run.

## Requirements

### Requirement: A review round can be decided in conversation
The `review-change` skill in the `codagent-archon` plugin SHALL let a person review the round a run is waiting on without opening its page. It SHALL accept a change name, an issue, a pull request or a run. It SHALL take the round's items from the round's data file. When the round has no data file, it SHALL give the page's address instead.

#### Scenario: Run waits at its review page
- **WHEN** the person asks the skill to review a change whose run waits at round 2
- **THEN** the skill reviews round 2 with the person in the conversation

#### Scenario: Round published before the data file existed
- **WHEN** the run waits at a round that has no data file
- **THEN** the skill gives the page's address and does not review from the page or its draft data

#### Scenario: Nothing to review
- **WHEN** the run is not waiting for a review answer
- **THEN** the skill says what state the run is in

### Requirement: The skill gives a second opinion
The skill SHALL form its own recommendation on each open item from the round's data and the run's records, and MAY open code to check an item's claim. It SHALL NOT carry out a second code review. It MAY raise items the page does not have, marked as its own, and MAY offer options beyond the ones the page offers, including for an item that has none.

#### Scenario: Skill disagrees with the factory's recommendation
- **WHEN** the run's records contradict the reason for the factory's recommended option
- **THEN** the skill recommends the option it thinks is right and says why

#### Scenario: Something the page left out
- **WHEN** the skill finds that a planned test was never run and no item on the page says so
- **THEN** it raises that as its own item

#### Scenario: An option beyond those the factory offered
- **WHEN** the skill thinks none of an item's options fits
- **THEN** it can offer and recommend another option

### Requirement: The review starts with a verdict
The skill SHALL start with whether it would merge or ask for another round, and why. The verdict SHALL take into account whether the pull request can merge and whether its head is still the one the page shows.

#### Scenario: Pull request cannot merge
- **WHEN** no item needs work and the pull request conflicts with its base
- **THEN** the verdict says that the pull request cannot merge yet

#### Scenario: Commits pushed after the page
- **WHEN** the pull request has commits that are newer than the head the page shows
- **THEN** the verdict says that the page does not cover them

### Requirement: Items are presented by how much they need the person
After the verdict, the skill SHALL ask about these one at a time: every High item, then each Medium or Low item where it disagrees with the factory's recommendation or is unsure, and each item of its own. It SHALL then give the Medium and Low items where it agrees with the factory's recommendations as one batch, Medium above Low, for one confirmation, and SHALL say which of those recommendations file an issue. It SHALL give the factory problems last, as their own list. When the person asks for a different way through the items, it SHALL follow that.

#### Scenario: Agreed High item
- **WHEN** the skill agrees with the factory's recommendation on a High item
- **THEN** it still asks the person about that item on its own

#### Scenario: Agreed Medium and Low items
- **WHEN** the skill agrees with the factory's recommendations on two Medium items and three Low items
- **THEN** it lists all five together, the Medium items first, and asks for one confirmation

#### Scenario: Everything one at a time
- **WHEN** the person asks to go through everything one at a time
- **THEN** the skill asks about each item on its own

#### Scenario: Agreed item files an issue
- **WHEN** the recommended option of an agreed Low item is to file a follow-up issue
- **THEN** the batch says that confirming it files that issue

### Requirement: Both recommendations are shown
When the skill asks about one of the page's items on its own, it SHALL show lettered options, the factory's recommendation if there is one, and its own recommendation.

#### Scenario: Recommendations differ
- **WHEN** the factory recommends one option for a High item and the skill recommends another
- **THEN** the question shows both and which is whose

### Requirement: Factory problems are decided with their public effect known
The skill SHALL recommend filing or skipping each factory problem and ask the person to choose, SHALL say that filed issues are public, and SHALL look for an issue that already covers the problem. When it cannot look, it SHALL say so and continue.

#### Scenario: Problem already has an issue
- **WHEN** an open issue already covers a factory problem
- **THEN** the skill names that issue and recommends skipping the problem

#### Scenario: Existing issues cannot be read
- **WHEN** the skill cannot read the existing issues
- **THEN** it says that it could not check for duplicates and still gives its recommendation

#### Scenario: Several factory problems
- **WHEN** the round has three factory problems
- **THEN** the skill gives its recommendation for each, and the person can decide all three in one reply

### Requirement: The person approves what is sent
The person's decisions during the review SHALL be their approval. Once they settle the answer, the skill SHALL send it without asking for approval of the whole answer. It SHALL first ask about anything the answer would do that the person has not decided. The person MAY tell the skill to answer for them. The skill SHALL still ask before a merge or a public issue that they had not seen it recommend when they said so. After sending, it SHALL say what it sent and, when it answered for the person, where that differs from the factory's recommendations.

#### Scenario: Person approves
- **WHEN** the person asks for a fix on one item and answers the last open question
- **THEN** the skill sends the feedback without another question, and says what it sent

#### Scenario: Answer would do something undecided
- **WHEN** the answer would file a follow-up issue that no question or batch told the person about
- **THEN** the skill asks about that issue only, before it sends

#### Scenario: Told to answer after seeing the picks
- **WHEN** the person has seen the skill's picks and says to answer for them
- **THEN** the skill sends those picks and says which ones differ from the factory's recommendations

#### Scenario: Told to answer partway through
- **WHEN** the person decides the first item, says to handle the rest, and has not yet seen the factory problems
- **THEN** the skill asks before it files any of them

#### Scenario: Told to answer at the start
- **WHEN** the person says to answer for them before seeing any picks, and the skill's verdict is to merge
- **THEN** the skill asks before it sends the merge

### Requirement: A merge does not silently drop requests
A merge answer carries only follow-up issues and factory issues, with the notes on them. When the person has asked for work or left a note and then chooses to merge, the skill SHALL tell them what the merge would drop before it sends anything.

#### Scenario: Fix chosen, then merge
- **WHEN** the person chose a fix for one item and then says to merge
- **THEN** the skill says that the merge would drop the fix, and sends nothing until the person decides

#### Scenario: Note on an issue
- **WHEN** the person merges, files a factory issue and adds a note to it
- **THEN** the merge is sent and the filed issue holds the note

### Requirement: An answer is checked before it is sent
The answer SHALL be able to carry everything the page can send. Before sending, it SHALL be checked against the round's data, and refused with the reason when it names an item or option the round does not have, chooses Other with no text, or is for a round the run is no longer waiting on. A refused answer SHALL NOT reach the run.

#### Scenario: Unknown item
- **WHEN** an answer names an item by a code that is not in the round's data
- **THEN** it is refused, the reason names the code, and the run still waits

#### Scenario: Round already answered
- **WHEN** the person answers on the page while the review in conversation is still open, and the conversation's answer is then sent
- **THEN** it is refused because the run no longer waits on that round

#### Scenario: Option the skill added
- **WHEN** the person picks an option that the skill added to one of the page's questions
- **THEN** the answer carries it as Other, with the option's text

#### Scenario: Option added to an item with no question
- **WHEN** the person picks an option that the skill added to an item that has no question
- **THEN** the answer carries the option's text as that item's note

#### Scenario: Item the skill raised
- **WHEN** the person wants an item that the skill raised to be fixed
- **THEN** the feedback carries it in the general note

### Requirement: Feedback is complete
Feedback SHALL be refused when a High or Medium question has no answer, or when it asks for no work and the page would offer Merge. A Low question that has no answer SHALL be sent with its recommended option.

#### Scenario: Medium question unanswered
- **WHEN** feedback leaves a Medium question without an answer
- **THEN** it is refused and the reason names the question

#### Scenario: Low question not discussed
- **WHEN** feedback has no answer for a Low question
- **THEN** the answer that is sent has that question's recommended option

#### Scenario: Only accepted items
- **WHEN** feedback accepts every item, has no notes, and the page would offer Merge
- **THEN** it is refused because it asks for no work

#### Scenario: Retry of a failed step
- **WHEN** feedback asks for no work and the page does not offer Merge because the archive failed
- **THEN** it is sent

### Requirement: A merge is sent only when the page would offer it
A merge SHALL be refused when the page would not offer Merge.

#### Scenario: Finalize failed
- **WHEN** the finalize step failed in this round and a merge is sent
- **THEN** it is refused and the reason says why the round cannot merge

#### Scenario: Merge with a factory issue
- **WHEN** the person chooses to merge and to file one factory problem
- **THEN** the run merges the pull request and files that issue

### Requirement: The run continues after the answer
The skill SHALL use the `serve` skill to make sure a server can continue the run, and SHALL follow the run after it sends an answer. When no server can be started, it SHALL still send the answer and say how to continue the run.

#### Scenario: Feedback sent
- **WHEN** the skill sends feedback
- **THEN** the run starts its next round, and the skill reports when the next page is ready or the run ends

#### Scenario: No server can be started
- **WHEN** `serve` cannot start a server
- **THEN** the skill sends the answer and names `archon workflow wake`

### Requirement: The recommended option comes first
When the skill asks individually about what to do with an item and offers options, it SHALL list the option it recommends first, whatever order the page uses. It SHALL still mark the factory's recommendation, if there is one, as the factory's, whether or not it is the same option. The answer it sends SHALL carry the option the person picked, not its place in the list.

#### Scenario: Skill recommends another option than the factory
- **WHEN** the page lists "Fix it" first as the factory's recommendation, and the skill recommends "Keep it as is"
- **THEN** "Keep it as is" is listed first and is marked as the skill's recommendation, and "Fix it" is marked as the factory's

#### Scenario: Both recommend the same option
- **WHEN** the skill agrees with the factory on a High item
- **THEN** that option is first, and the question says that both recommend it

#### Scenario: Person picks from a reordered list
- **WHEN** the skill moved its own pick to the front, and the person picks the factory's option, now second
- **THEN** the answer carries the factory's option

### Requirement: Options are compared by the work they start
In such a question, each other option that is less or more work than the skill's recommended one SHALL end its title with "(simpler)" or "(more complex)", and SHALL end its description by saying loosely, in concrete terms, how much. Work SHALL include what the choice starts, such as another round or a retest. An option of about the same work SHALL have no label, and its description SHALL say so. This SHALL hold in a question tool and in plain text.

#### Scenario: Options on both sides of the recommended one
- **WHEN** the skill recommends a one-line fix, and the other options are accepting the item and rewriting the whole step
- **THEN** accepting ends with "(simpler)", the rewrite ends with "(more complex)", and each description ends with the rough difference, such as "no edit and no code review"

#### Scenario: Options differ only in what they start
- **WHEN** the skill recommends accepting an item, and another option retests two journeys without changing any code
- **THEN** the retest ends with "(more complex)", and its description says that it adds a round that reruns both journeys

#### Scenario: Published option has no description
- **WHEN** an option on the page has only a title, and it is less work than the recommended one
- **THEN** the skill still labels it and says how much less

#### Scenario: About the same work
- **WHEN** two options are each a one-line wording change
- **THEN** the option that is not recommended has no label, and its description says that the two are about the same

#### Scenario: Item the skill raised
- **WHEN** the skill asks about an item that the page does not have
- **THEN** its options are ordered, labelled and described the same way, and none is marked as the factory's

#### Scenario: Free-text answer
- **WHEN** the question also lets the person write their own answer
- **THEN** that choice has no label

#### Scenario: Questions that are not about what to do with an item
- **WHEN** the skill asks for one confirmation of the agreed items, for a choice to file or skip a factory problem, or whether to merge
- **THEN** the choices need no label

### Requirement: The last question says what is sent
The last open question SHALL say what the skill sends once it is answered. When the page offers Merge and its answer can leave no work requested, that question SHALL also settle whether to merge, unless the person has already said. The skill SHALL NOT merge without the person's yes. When the person declines to merge and asks for no work, it SHALL send nothing and leave the run waiting.

#### Scenario: Merge settled with the last items
- **WHEN** the page offers Merge, no decision so far asks for work, and only agreed items are left, none of which recommends work
- **THEN** the skill asks for the confirmation of those items and the merge in one question, and a yes sends the merge

#### Scenario: Agreed items include a fix
- **WHEN** only the agreed items are left and one of their recommended options is a fix
- **THEN** the skill says that confirming them sends feedback, and does not ask to merge with that confirmation

#### Scenario: Agreed fix turned down
- **WHEN** the person turns down the only agreed fix, so that nothing asks for work, and the page offers Merge
- **THEN** the skill asks whether to merge before it sends anything

#### Scenario: Last item could need work
- **WHEN** the page offers Merge, no decision so far asks for work, and the last question is about one item that can be fixed or accepted
- **THEN** the question says that accepting merges the pull request and that the fix starts another round

#### Scenario: Work already requested
- **WHEN** the person has asked for a fix before the last question
- **THEN** the last question says that feedback is sent after it, and does not ask about merging

#### Scenario: Page does not offer Merge
- **WHEN** the page does not offer Merge because the archive failed, and no decision asks for work
- **THEN** the last question says that feedback is sent after it to retry the archive

#### Scenario: No open items
- **WHEN** the round has no open items
- **THEN** the skill asks with its verdict whether to merge, or whether to send feedback that retries the failed step when the page does not offer Merge

#### Scenario: Merge decided at the start
- **WHEN** the person asked at the start to merge if nothing needs work, and then no decision asks for work
- **THEN** the skill sends the merge after the last item is decided and does not ask about it again

#### Scenario: Merge declined and no work requested
- **WHEN** the person declines to merge and has asked for no work
- **THEN** the skill sends nothing and says that the run still waits
