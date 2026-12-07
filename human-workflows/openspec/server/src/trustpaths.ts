import { lstatSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

const MAX_GIT_FILE_BYTES = 64 * 1024;

/** The real path, or the plain absolute path when it cannot be resolved (for example, it no longer exists). */
export function realOrSelf(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}

/** Like git: a `.git` file, or a `.git` folder with a HEAD. Symlinks count, so an odd layout cannot hide the root. */
function isRepoMarker(dir: string): boolean {
  try {
    const marker = statSync(join(dir, ".git"));
    return marker.isFile() || (marker.isDirectory() && lstatSync(join(dir, ".git", "HEAD")) !== undefined);
  } catch {
    return false;
  }
}

/** The folder and each parent, nearest first. */
export function ancestors(folder: string): string[] {
  const chain: string[] = [];
  for (let dir = folder; chain.at(-1) !== dir; dir = dirname(dir)) {
    chain.push(dir);
  }
  return chain;
}

/** The nearest folder at or above `folder` that holds a `.git`, or null outside a repository. */
export function gitRootOf(folder: string): string | null {
  return ancestors(folder).find(isRepoMarker) ?? null;
}

function readSmall(path: string): string | null {
  const info = lstatSync(path);
  return info.isFile() && info.size <= MAX_GIT_FILE_BYTES ? readFileSync(path, "utf8").trim() : null;
}

/** The `.git` folder a checkout's `.git` file points to, when it is a linked worktree's folder under `worktrees/`. */
function linkedGitDir(checkout: string): string | null {
  const pointer = readSmall(join(checkout, ".git"));
  const target = pointer?.startsWith("gitdir:") ? pointer.slice("gitdir:".length).trim() : "";
  if (target === "") {
    return null;
  }
  const gitDir = realpathSync(resolve(checkout, target));
  return basename(dirname(gitDir)) === "worktrees" ? gitDir : null;
}

/** True when the git folder's own records name this checkout and this common folder, so a copied `.git` file proves nothing. */
function registersWorktree(gitDir: string, checkout: string, common: string): boolean {
  const back = readSmall(join(gitDir, "gitdir"));
  const recorded = readSmall(join(gitDir, "commondir"));
  if (back === null || recorded === null) {
    return false;
  }
  return (
    realpathSync(dirname(resolve(gitDir, back))) === realpathSync(checkout) &&
    realpathSync(resolve(gitDir, recorded)) === common
  );
}

/**
 * For a linked git worktree, the main checkout that owns it. Null for anything else, and for a worktree
 * whose records do not agree with each other.
 */
export function mainCheckoutOf(checkout: string): string | null {
  try {
    const gitDir = linkedGitDir(checkout);
    if (gitDir === null) {
      return null;
    }
    const common = dirname(dirname(gitDir));
    const main = dirname(common);
    return registersWorktree(gitDir, checkout, common) && realpathSync(join(main, ".git")) === common ? main : null;
  } catch {
    return null;
  }
}
