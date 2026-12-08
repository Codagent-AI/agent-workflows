# Spec Delta

## ADDED Requirements

### Requirement: Unbound roles stop the launch
Before launching, the `implement-on-archon` skill SHALL check that the pack's four roles, `@implementor`, `@reviewer`, `@tester` and `@lead`, resolve through Archon's alias listing or the target repository's `.archon/config.yaml`. When a role does not resolve, it SHALL stop and name the role, with the command to bind it and a pointer to `codagent:setup`.

#### Scenario: Bound in the user's own preferences
- **WHEN** `@tester` is bound only in the user's own preferences and the other roles in the Archon home
- **THEN** the launch goes ahead

#### Scenario: Bound only in the target's config
- **WHEN** `@lead` is bound only in the target repository's `.archon/config.yaml`
- **THEN** the launch goes ahead

#### Scenario: A role is unbound
- **WHEN** `@reviewer` is bound nowhere
- **THEN** no run starts, and the skill names `@reviewer` with the command to bind it

### Requirement: A failed read of the bindings stops the launch
When Archon's alias listing fails, or cannot read the user's own preferences, and the target repository's `.archon/config.yaml` does not bind every role, the `implement-on-archon` skill SHALL stop and report the failure.

#### Scenario: The listing fails
- **WHEN** Archon's alias listing fails and the target's `.archon/config.yaml` binds no role
- **THEN** no run starts, and the skill reports the failure

#### Scenario: Preferences unreadable but the target binds every role
- **WHEN** Archon cannot read the user's own preferences and the target's `.archon/config.yaml` binds all four roles
- **THEN** the launch goes ahead
