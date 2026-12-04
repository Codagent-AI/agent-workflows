import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { parse as parseToml } from "smol-toml";

import type { Cli } from "./acpx.js";
import { ancestors, gitRootOf, mainCheckoutOf, realOrSelf } from "./trustpaths.js";

export type TrustCheck = { trusted: true } | { trusted: false; code: "folder_not_trusted" | "trust_record_unreadable"; message: string };

const NAMES: Record<Cli, string> = { claude: "Claude Code", codex: "Codex" };

type Table = Record<string, unknown>;

function isRecord(value: unknown): value is Table {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

class RecordError extends Error {}

function home(env: NodeJS.ProcessEnv): string {
  return env.HOME || homedir();
}

/** Where Claude Code keeps its trust record: `.claude.json` in CLAUDE_CONFIG_DIR, else in the home folder. */
export function claudeRecordPath(env: NodeJS.ProcessEnv): string {
  return join(env.CLAUDE_CONFIG_DIR || home(env), ".claude.json");
}

/** Where Codex keeps its trust record: `config.toml` in CODEX_HOME, else in `~/.codex`. */
export function codexRecordPath(env: NodeJS.ProcessEnv): string {
  return join(env.CODEX_HOME || join(home(env), ".codex"), "config.toml");
}

function readRecord(path: string, parse: (text: string) => unknown): Table {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    throw new RecordError((error as NodeJS.ErrnoException).code === "ENOENT" ? "it does not exist" : "it cannot be read");
  }
  let doc: unknown;
  try {
    doc = parse(text);
  } catch {
    throw new RecordError("it is not valid");
  }
  if (!isRecord(doc)) {
    throw new RecordError("it is not valid");
  }
  return doc;
}

/**
 * The `projects` table of a record, with each key as a real path. Absent means no folder is recorded.
 * When keys name the same folder, the highest withholding rank wins. Ties keep the earlier entry.
 */
function projectsOf(doc: Table, withholdingRank: (entry: Table) => number): Map<string, Table> {
  const projects = doc.projects;
  if (projects !== undefined && !isRecord(projects)) {
    throw new RecordError("its projects entry is not valid");
  }
  const byPath = new Map<string, Table>();
  for (const [key, value] of Object.entries(projects ?? {})) {
    if (!isRecord(value)) {
      continue;
    }
    const path = realOrSelf(key);
    const earlier = byPath.get(path);
    if (earlier === undefined || withholdingRank(value) > withholdingRank(earlier)) {
      byPath.set(path, value);
    }
  }
  return byPath;
}

/**
 * Claude Code: a folder is trusted when it, or a parent up to the repository's root (any parent outside a
 * repository), has `hasTrustDialogAccepted: true`. A linked worktree also counts as trusted when its main
 * checkout is. Matches the CLI's own check in its bundled code (2.1.x).
 */
function claudeTrusts(projects: Map<string, Table>, folder: string): boolean {
  const root = gitRootOf(folder);
  const chain = ancestors(folder);
  const inside = root === null ? chain : chain.slice(0, chain.indexOf(root) + 1);
  const main = root === null ? null : mainCheckoutOf(root);
  return [...inside, ...(main === null ? [] : [main])].some((dir) => projects.get(dir)?.hasTrustDialogAccepted === true);
}

/**
 * Codex: the first of the folder, its repository root, and the main checkout of a linked worktree that has a
 * `trust_level` decides. Only "trusted" counts. Parents above the repository are not consulted. Matches
 * codex-rs `project_trust_context` and `resolve_root_git_project_for_trust`.
 */
function codexTrusts(projects: Map<string, Table>, folder: string): boolean {
  const root = gitRootOf(folder);
  const main = root === null ? null : mainCheckoutOf(root);
  for (const dir of [folder, root, main]) {
    const level = dir === null ? undefined : projects.get(dir)?.trust_level;
    if (level !== undefined && typeof level !== "string") {
      throw new RecordError("a trust_level is not text");
    }
    if (level !== undefined) {
      return level === "trusted";
    }
  }
  return false;
}

interface Rule {
  path: (env: NodeJS.ProcessEnv) => string;
  parse: (text: string) => unknown;
  withholdingRank: (entry: Table) => number;
  trusts: typeof claudeTrusts;
}

const RULES: Record<Cli, Rule> = {
  claude: {
    path: claudeRecordPath,
    parse: (text) => JSON.parse(text),
    withholdingRank: (entry) => entry.hasTrustDialogAccepted === true ? 0 : 1,
    trusts: claudeTrusts,
  },
  codex: {
    path: codexRecordPath,
    parse: (text) => parseToml(text),
    withholdingRank: ({ trust_level }) => {
      if (trust_level === "trusted") return 0;
      return trust_level === undefined ? 1 : 2;
    },
    trusts: codexTrusts,
  },
};

function unreadable(lead: Cli, path: string, problem: string): TrustCheck {
  return {
    trusted: false,
    code: "trust_record_unreadable",
    message: `Crosscheck did not start. It runs only in a folder that ${NAMES[lead]} trusts, and it could not check: ${NAMES[lead]}'s trust record ${path} could not be used (${problem}). Open ${NAMES[lead]} in this folder and accept its trust prompt, then try again.`,
  };
}

/**
 * A crosscheck runs reviewers in `folder`, and the folder's own files can start programs there (acpx
 * reads `.acpxrc.json`, and the reviewers' CLIs load hooks and MCP servers). So it runs only where the
 * session's own CLI already trusts the folder. Anything unknown stops it.
 */
export function checkFolderTrust(folder: string, lead: Cli | undefined, env: NodeJS.ProcessEnv): TrustCheck {
  if (lead === undefined) {
    return {
      trusted: false,
      code: "trust_record_unreadable",
      message: "Crosscheck did not start. It runs only in a folder that the session's CLI trusts, and it could not tell whether this session is Claude Code or Codex.",
    };
  }
  const rule = RULES[lead];
  const path = rule.path(env);
  try {
    const projects = projectsOf(readRecord(path, rule.parse), rule.withholdingRank);
    if (rule.trusts(projects, realOrSelf(folder))) {
      return { trusted: true };
    }
  } catch (error) {
    if (error instanceof RecordError) {
      return unreadable(lead, path, error.message);
    }
    throw error;
  }
  return {
    trusted: false,
    code: "folder_not_trusted",
    message: `Crosscheck did not start. ${folder} is not a folder that ${NAMES[lead]} trusts, and its files can start programs when reviewers run there. Trust the folder in ${NAMES[lead]} first (open ${NAMES[lead]} in it and accept the trust prompt), then run the crosscheck again.`,
  };
}
