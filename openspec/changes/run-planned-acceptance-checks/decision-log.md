## DECIDE-1: Cover prompt-only failure cases by inspection

- Step: implement.
- Question: How should the session verify the specified failure cases given the request for a test for each case?
- Requirement: The approved design is wording-only, the approved test plan adds no tests, and the repository prohibits tests of static content. The checklist specifies inspection of prompt behavior and existing regression suites.
- Decision: Trace each prompt-only case, including failure and cleanup, through the applicable instructions and wiring by inspection. Use existing automated tests for programmatic regression checks.
- Alternatives: Test the prompt's wording, run sessions or acceptance checks, or add executable workflow logic to test. Each falls outside the approved scope or session constraints.
- Rationale: The inspection can verify the instruction and integration contract. It cannot establish that a future agent will follow it, a limit the approved plan accepts. Evidence: `check-18-inspection.md` and `check-20-inspection.md`.
- What breaks if wrong: Treating static checks or stubs as real agent evidence would falsely claim runtime coverage. Adding machinery would change the approved design.

## DECIDE-2: Keep coverage sources distinct from mandatory checklist concerns

- Step: implement.
- Question: How should ranking represent an open acceptance check when its checklist code already belongs to a separately required concern?
- Requirement: An open plan check or unchecked spec behavior gets a yellow or orange coverage item. Existing required checklist concerns retain their minimum tier, and placement uses each source once.
- Decision: Use the checklist source when available, and a stable plan-check or spec-check source with its plan or spec link when there is no usable checklist code for that item.
- Alternatives: Reuse an occupied checklist code or change placement and the inventory contract.
- Rationale: Reusing the occupied code can drop the gap or fold it into the separately required High concern. Existing placement accepts distinct sources with committed links. Evidence: `check-16-inspection.md`.
- What breaks if wrong: A specific missed check can disappear from the page or be incorrectly raised to High.

## DECIDE-3: One page item for a gap whose checklist row is already a required concern

- Step: audit of run-planned-acceptance-checks.
- Question: When an open plan check or unchecked spec behavior has a checklist row that is already a required concern, does the page get one item or two?
- Requirement: `specs/review-handoff/spec.md`, "A gap is a concern only by area": each such area or check is one Risk item, never red. `design.md`, "The review page": the concern uses the checklist codes it covers, `plan-check:<slug>` when no row covers it, and the tiers do not change.
- Decision: One item. Use the row's code, so the gap and the row's required concern are one item at the row's existing required tier. "Never red" governs a coverage concern that stands on its own. A separate `plan-check:` or `spec-check:` source is for a check with no row, or one whose codes another, different concern already uses.
- Alternatives: The implement step's choice of a second, distinct coverage item beside the required row concern ("Keep coverage sources distinct from mandatory checklist concerns"). This decision replaces that choice.
- Rationale: The design names the row's codes, the spec scenarios ask for one item, and placement already merges a ranked item with the required record it covers. Two items would ask the person about one gap twice.
- What breaks if wrong: A gap on an unverified row shows as High inside the row's item, not as its own yellow or orange item.

## DECIDE-4: Agent-check rules apply on a review-page Retest

- Step: audit of run-planned-acceptance-checks.
- Question: Does a Retest follow the agent-check rules when a selected journey runs an agent?
- Requirement: `specs/acceptance-rounds/spec.md`, "A check that runs an agent matches ordinary use" and "An inconclusive agent check counts as not made", which exempt no pass. `design.md`, "Required checks": when `journeys` is present, none of the required-check rules applies.
- Decision: Yes. The design's exemption covers which checks are required, carry-over and readiness. It does not cover how an agent is run or what counts as evidence.
- Alternatives: Exempt the Retest from everything in the prompt's "Required checks" section, the pointer to `agent-checks.md` included.
- Rationale: A Retest produces evidence the person relies on, and a coached or blinded agent check is no more valid there.
- What breaks if wrong: A Retest applies session limits and evidence rules that the person did not expect to bound it.

## DECIDE-5: Raw stdio harness did not complete MCP initialization

- Step: acceptance round 1, define test-plan step setup.
- Question: Why did the first hand-written raw stdio client exit before receiving an initialize response?
- Requirement: The test plan requires the define plugin's real stdio server and real OpenSpec CLI in scratch repositories.
- Reading tested: `acceptance-commands/round-1/define-modes-through-server-v2.txt` ends with `Warning: Detected unsettled top-level await` at `await connect(project, env)`; its command provenance is in `acceptance-commands/round-1/define-modes-through-server-v2.record`. That attempt produced no `next_step` result. A later run using the checkout's MCP SDK reached test-plan in both modes; see `define-modes-through-server-v4.txt` and `define-modes-through-server-v4.record`.
- Alternatives: Attribute the failed handshake to the shipped server, or treat the hand-written client as incomplete and rely on the later SDK-backed run.
- Rationale: The failed attempt did not receive a product response, and the standard SDK-backed stdio client completed the requested journey. The raw-client cause remains unconfirmed, so this is not product evidence.
- What breaks if wrong: A defect specific to raw protocol use would remain untested; the approved surface check uses the SDK-backed MCP client.
