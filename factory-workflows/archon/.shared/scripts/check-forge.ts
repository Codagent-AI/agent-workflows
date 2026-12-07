// Refuses the run before any agent spends when the forge plugin or its credential is missing.
import { requireOk } from '../lib/check.ts';
import { runCommand } from '../lib/exec.ts';
import { checkForgeAccess } from '../lib/forge.ts';

const operations = process.env.INPUTS_EXTRA_OPERATIONS;
const issue = operations ? { host: process.env.INPUTS_ISSUE_HOST, operations: operations.split(',') } : undefined;
const { message, ...result } = checkForgeAccess(runCommand, process.env, process.env.INPUTS_STOP_AFTER !== 'acceptance' && process.env.INPUTS_REVIEW_PAGE !== 'false', issue);
requireOk(result, message);
