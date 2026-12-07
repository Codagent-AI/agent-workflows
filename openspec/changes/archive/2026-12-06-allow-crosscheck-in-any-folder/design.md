# Design

## Context

`crosscheck` takes the session's folder from the CLI, reduces it to its git root, checks that the session's CLI trusts it, and starts every reviewer with `--cwd` set to that root (`human-workflows/openspec/server/src/crosscheck.ts`, `acpx.ts`). Nothing lets a call name another folder.

## Decisions

- **One optional `folder` string.** A relative path resolves against the session's folder. Once chosen, the folder goes through the same steps as the session's folder: git root, trust check, the acpx version probe, then the launch. No second code path.
- **Trust covers the reviewed folder only.** Reviewers read and run commands there, and its files can start programs (`.acpxrc.json`, hooks), so that is the folder that must be trusted. The session's folder is not checked when `folder` is given, because nothing runs there. The trust rule itself is unchanged.
- **Missing folder.** A path that does not exist or is not a directory is refused with the code `folder_not_found` before any trust check or acpx process.
- **`change_name` with `folder` is refused** with `invalid_request`. A define in progress belongs to the session's project, and recording another folder's review in it would be wrong. A review of another folder is never recorded in a define. This is the smaller choice: it can be relaxed later, and it cannot silently misfile a result.
- **No lasting setting.** The folder is per call. Nothing is stored in the config.
- **Tool description and skill.** The description and skill change so the model uses the tool for a user's crosscheck request. They are static text, and no test reads them.
- **Setup refusals untouched.** The requirement "Refusals point to the setup skill" is not modified here, so this change applies before or after `add-codagent-setup-plugin`.

## Risks

- A reviewer with `--approve-all` can read outside its folder through absolute paths, as before. `folder` does not widen that.
