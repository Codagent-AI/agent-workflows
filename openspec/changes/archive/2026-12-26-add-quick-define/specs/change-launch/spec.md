# Spec Delta

## ADDED Requirements

### Requirement: Other runs do not hold up a launch
The `implement-on-archon` skill SHALL launch without checking for, or asking about, runs that hold other items.

#### Scenario: Another run at work
- **WHEN** a run on another change is working or waiting on the same machine
- **THEN** the skill launches without a question about it
