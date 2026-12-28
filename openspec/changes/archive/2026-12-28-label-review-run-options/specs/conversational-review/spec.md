# Spec Delta

## ADDED Requirements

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
- **WHEN** the skill asks for one confirmation of the agreed items, for a choice to file or skip a factory problem, or for approval to send the answer
- **THEN** the choices need no label
