# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
