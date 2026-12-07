# human-workflows/codagent

This folder contains the onboarding plugin. Both CLIs install only `plugin/`, so keep the setup skill, detector, and minimum Archon version inside that directory.

- Keep both manifest names and marketplace entries as `codagent`. The root version sync sets both manifest versions. Declare the companions as dependencies only in the Claude Code manifest.
- Keep detection read-only and usable before Node or jq is installed. Report credential presence only. Keep approval, install ordering, and user handoffs in the skill.
- Use the written setup procedure and the detector's status output together. Follow the root rule against static content tests.
