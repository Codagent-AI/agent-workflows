## DECIDE-1: Implement — Identify a filename extension after a folder path

- Step — Implement.
- Question — Which characters after the first dot make it an extension rather than sentence punctuation?
- Requirement — Preserve a sentence-ending full stop and skip a dot that starts an extension.
- Decision — Treat a dot followed by a letter, number, underscore, or hyphen as part of the name. Use the same character classes as the immediate trailing name boundary.
- Alternatives — Treat every following dot as a name character, or recognize only extensions made of ASCII letters.
- Rationale — The rule preserves the specified sentence ending and avoids rewriting longer names with common extension characters. The targeted results are in `evidence/check-2.log` and `evidence/check-5.log`.
- What breaks if wrong — A punctuation sequence could be left with the old folder, or an extension using a different first character could be rewritten.

## DECIDE-2: Acceptance round 1 — Closing brackets inside full URLs

- Step and round — Additional exploration 1, acceptance round 1.
- Question — How should URL recognition distinguish a closing bracket in a URL authority from the bracket closing a Markdown label?
- Requirement — Preserve the full URL and resolve the repository link target that follows a URL-ending label.
- Reading tested — A bracketed IPv6 authority is part of the full HTTPS URL. The normal Markdown label still ends at its closing bracket.
- Alternatives — Read the design's bracket delimiter literally in every context, or distinguish brackets inside the authority from Markdown delimiters. The design names the delimiter without discussing URL authorities.
- Rationale — The platform URL parser accepted the input, and the spec's full-URL requirement has no authority exception. The synthetic publisher output in `acceptance-commands/round-1/ipv6.txt` supports ACCEPT-1. The mechanism for distinguishing the two contexts remains open.
- What breaks if wrong — The summary can point at a different remote file, or a URL-ending label can hide the repository link target from the rewrite.

## DECIDE-3: Acceptance round 1 — Preserve a bracketed IPv6 host in a full URL

- Step — Acceptance fixes, ACCEPT-1.
- Question — Does the design's closing-bracket delimiter also apply inside a URL's authority?
- Requirement — Preserve full URLs and still recognize repository paths next to them, including Markdown link targets.
- Decision — Consume a bracketed IPv6 literal at the start of the URL authority before applying the closing-bracket delimiter to surrounding text.
- Alternatives — Treat every closing bracket as a terminator, or allow closing brackets anywhere in the URL match.
- Rationale — The first alternative rewrites part of a valid URL. The second can swallow text past a Markdown link label. The reproduced failure and the passing URL unit test and page-on/page-off publication checks are in `evidence/acceptance-round-1-regression-reproduction.log` and `evidence/acceptance-round-1-checks.log`.
- What breaks if wrong — A published summary can change the external URL destination or miss an adjacent repository path that should point to the archive.

## DECIDE-4: Acceptance round 1 — Select the archive from the reviewed commit after merge

- Step — Acceptance fixes, ACCEPT-2.
- Question — How should the merge update recover the dated archive path when it has the active folder name and the worktree contains an untracked copy?
- Requirement — Preserve archived paths and commit-pinned links when the reviewed commit has only the archive.
- Decision — Pass the original change folder and the reviewed commit to the shared replacement. When only the active name is supplied, use the unique matching archive entry from the commit tree. If more than one archive matches, preserve the original text because the head cannot identify one archive from the active name alone.
- Alternatives — Prefer a worktree archive candidate or record the archive path as new publication state.
- Rationale — The commit tree is the authority for the published links. The worktree can diverge, and the existing review state already supplies the commit. The failing and passing merge integration checks and the archive selection unit tests are in `evidence/acceptance-round-1-regression-reproduction.log` and `evidence/acceptance-round-1-checks.log`.
- What breaks if wrong — The post-merge update can restore an active path that the reviewed commit lacks, drop the proposal link, or point it at the wrong archived copy if an ambiguous match is chosen.

## DECIDE-5: Acceptance round 2 — Multiple archived copies with no established current folder

- Step and round — Additional exploration 2, acceptance round 2.
- Question — Which dated archive represents the run if both exist in the worktree and the reviewed tree and no current archive has been established?
- Requirement — The published description names the change folder at the reviewed head.
- Reading tested — No archive identity was supplied in the initial fixture. The fake forge received the active spelling and bare proposal before and after merge.
- Alternatives — Preserve text when there is no unique identity, or recover the identity from the run's archive record when available.
- Rationale — The approved artifacts specify both an active and an archived folder in the same head, but do not specify selection between two historical archive paths in an unidentified context. See `acceptance-commands/round-2/merge-history.txt` for the fixture and the retained excerpt `Worktree resolver selected: openspec/changes/demo`. Its provenance is the scratch Bun driver in `merge-history.record` using the current checkout and fake forge. The follow-up establishes the correct folder by original publication and records that different case as ACCEPT-3.
- What breaks if wrong — An arbitrary choice could link the wrong historical proposal. Preserving the active path when there is a known archive can drop a link that previously worked.

## DECIDE-6: Acceptance round 2 — Retain the published archive choice for merge updates

- Step — Acceptance fixes, ACCEPT-3.
- Question — Which dated folder belongs to this run when the reviewed commit contains several archives for the same change name?
- Requirement — When the run republishes the revised summary after merge, preserve the archive chosen when the reviewed page was published and resolve links at the same reviewed head.
- Decision — Store the folder passed to the publisher alongside the head in the existing review page record. Use that folder on merge and continue to check that it exists at the reviewed commit and the active folder is absent. For older records without a stored folder, retain the unique-match lookup from the active name.
- Alternatives — Pick the newest dated folder, infer the folder from the worktree, or infer it from the previously rendered summary. Dates and worktree contents do not identify what was published, and a previous summary might omit the path.
- Rationale — The publisher already knows which folder belongs to the run. Saving that value in the existing page record keeps it associated with the reviewed commit and adds no artifact. The pre-fix failure and regression coverage are in `evidence/acceptance-round-2-reproduction.log` and `evidence/acceptance-round-2-checks.log`.
- What breaks if wrong — A revised post-merge body can show the active folder or link to the historical copy instead of the archive that was reviewed. An older page record without a saved folder still cannot distinguish two committed matches by itself. For such a record, choosing a specific archive requires independent knowledge of what was published.
