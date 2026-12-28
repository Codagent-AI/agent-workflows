## DECIDE-1: Implementation keeps the existing begin path

- Step. Implement fix-maintenance-stray-records and verify CHECK-2.
- Question. Should begin use lastStart() to satisfy the checklist wording?
- Requirement. The approved design limits the script change to the record filter and shared pattern. It preserves nextId() and calls for no change to begin. The user requires the existing checklist cells to remain fixed.
- Decision. Keep begin on its existing exact-name allocation path. Record the checklist discrepancy and leave CHECK-2 not verified.
- Alternatives. Route begin through lastStart(), or amend CHECK-2 to remove its begin claim.
- Rationale. `evidence/check-2-inspection.md` traces the distinct paths. The filter addresses the two commands that scan archive history. The checklist wording cannot authorize a new archive-history dependency for begin.
- What breaks if wrong. An undiscovered begin path that scans archives could remain vulnerable to stray files. Adding a scan here would instead make manual starts depend on archive parsing.


## DECIDE-2: Audit: damaged archive case needs a triggering test

- Step. Audit of fix-maintenance-stray-records, CHECK-3.
- Question. Can inspection alone verify that a damaged file named like a cycle record still makes status fail, when the definition asks for only one new test?
- Requirement. The test plan's "What must keep working" describes this failure case. The session's audit rules require a test that triggers each described failure case and asserts the outcome. The design and test plan ask for one new local test.
- Decision. Report CHECK-3 as unproven. The compliant fix is to extend the one new test with a damaged `cycles/2027-01-04-2.json` and assert that status exits 1 with "invalid cycle record", not to add a second test.
- Alternatives. Accept the inspection and leave the case to acceptance, which the test plan has run it. Add a separate test.
- Rationale. No test in the suite writes a damaged archive record. Extending the new test proves the case and stays within the one-test limit.
- What breaks if wrong. The new test grows one assertion beyond the design's description. No product behavior changes.

## DECIDE-3: Acceptance round 1: manual start and CHECK-2

- Step. Round 1 acceptance, caller inspection and JOURNEY-6.
- Question. Does CHECK-2 require manual starts to scan archive history?
- Requirement. CHECK-2 says all three commands share the lookup. The approved design keeps the manual start path and exact-name allocation.
- Reading tested. Verify the shared lookup of status and check by inspection, and exercise manual start as a user with stray files and existing exact-name archives.
- Alternatives. Treat a shared lookup for begin as required, or read CHECK-2 as asking for successful manual start with stray files.
- Rationale. The caller trace in maintenance.mjs:251–266,327–345,383–386 and the result in `acceptance-commands/round-1/multi-digit-roundtrip.txt` establish the current behavior. They leave the conflicting checklist sentence unresolved.
- What breaks if wrong. Insisting on a shared lookup would make manual start depend on parsing historical records. Reading the checklist as an outcome could leave a required architectural constraint unverified.

## DECIDE-4: Acceptance round 1: directories that occupy a cycle record filename

- Step. Round 1 acceptance, inspection of archive discovery.
- Question. Should a directory occupying an exact archive filename be treated as a damaged archive path or skipped as a subfolder?
- Requirement. The design describes a filename-based filter and says to skip subfolders. The test plan illustrates the cycle-ID directory without the .json extension and requires failing on damaged archive files.
- Reading tested. Exercise the documented cycle-ID directory and a damaged regular file with an exact archive name. The exact-name directory case was examined by reading only.
- Alternatives. Reject the occupied archive path as a read error, or ignore it based on its entry type.
- Rationale. maintenance.mjs:26–32,86–94 applies the name filter before the read and does not check entry type. That read path also exists on origin/main for exact .json names. The documented cases are shown in `acceptance-commands/round-1/mixed-archive.txt` and `acceptance-commands/round-1/damaged-archive.txt`.
- What breaks if wrong. A coincidentally named directory could block the schedule, or skipping it could conceal a path that was expected to hold an archive.
