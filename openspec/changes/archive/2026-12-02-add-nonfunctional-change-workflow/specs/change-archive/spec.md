# Spec Delta

## ADDED Requirements

### Requirement: A change that declares no spec changes archives without touching specs
A change that declares `skip_specs: true` SHALL be archived into `openspec/changes/archive/<date>-<name>` like any other change, with no spec merge. The archive SHALL NOT create or change anything under `openspec/specs/`, including in a repository that has no such folder. The archive commit SHALL hold only the removal of the active change folder and the new archive folder.

#### Scenario: Archive in a repository with no specs
- **WHEN** a change that declares `skip_specs: true` is archived in a repository that has no `openspec/specs/` folder
- **THEN** the archive folder exists, the active change folder is gone, and no `openspec/specs/` folder was created

#### Scenario: Archive in a repository that has specs
- **WHEN** a change that declares `skip_specs: true` is archived in a repository that has specs
- **THEN** no spec is changed and the archive commit holds only the archive's own paths

#### Scenario: The archive commit passes its check
- **WHEN** the archive of such a change is committed
- **THEN** the check that verifies the archive commit passes without any spec path in the commit

#### Scenario: No delta repair
- **WHEN** such a change is archived
- **THEN** no delta repair runs, because the change has no delta
