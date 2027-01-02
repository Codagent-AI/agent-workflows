## DISPUTE-1: PR comment: Defer earlier result logs for reopened unaided checks

CodeRabbit (`coderabbitai`) raised this in `factory-workflows/archon/.shared/commands/acceptance-test.md:107`, thread `PRRT_kwDOVpnmKM7LQoPp`. The comment asks the tester to defer earlier exploration logs and other result-bearing evidence until it saves a new unaided result for a reopened check. Review body `6587788219` points to the same finding.

Earlier records can expose an answer before a reopened check is made. The approved proposal assigns the selection of held-back files to the test plan. The design expects later testers to read earlier exploration logs, and the spec defines how to report an answer seen early from any source. Automatically deferring other files would change how later rounds select and read history. The request was left unresolved because that change needs an approved design decision.
