## DISPUTE-1: PR comment: expose defaulted fixes in the merge check

- Author: `coderabbitai[bot]`, review `6551921183`, finding `6e597ec7e64fb339a9cfb9ad`.
- Location: `human-workflows/archon/plugin/skills/review-run/SKILL.md`, line 37.
- Request: have the sender show defaulted choices in `--check` or reject merges that would discard a defaulted fix, while preserving approved merge choices and default follow-up filings.
- Reason: the approved proposal excludes `send-answer.sh` and `review-answer.jq`. The design explicitly keeps the existing sender contract for other callers and has the skill write every pick into the choices file. That makes an explicit requested fix subject to the existing merge refusal. Showing additional choices or rejecting defaulted fixes would change the approved sender design and affect callers that omit choices.
