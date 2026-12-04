import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

function markdownFiles(root: string): string[] {
  return readdirSync(root, { withFileTypes: true }).flatMap(entry => {
    const path = join(root, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.isFile() && entry.name.endsWith('.md') ? [path] : [];
  });
}

interface LinkPaths { oldRoot: string; oldFile: string; newFile: string }

function rebaseTarget(target: string, paths: LinkPaths): string {
  if (/^(?:[a-z][a-z\d+.-]*:|[/#])/i.test(target)) return target;
  const [path] = target.split('#', 1);
  if (!path) return target;
  const destination = resolve(dirname(paths.oldFile), path);
  const fromRoot = relative(resolve(paths.oldRoot), destination);
  if (fromRoot !== '..' && !fromRoot.startsWith(`..${sep}`)) return target;
  return relative(dirname(paths.newFile), destination).split(sep).join('/') + target.slice(path.length);
}

function rewriteMarkdown(text: string, paths: LinkPaths): string {
  const syntax = /^( {0,3})((`|~)\3{2,})[^\r\n]*[\s\S]*?(?:^ {0,3}\2\3*[ \t]*(?=\r?$)|(?![\s\S]))|(`+)(?!`)[\s\S]*?(?<!`)\4(?!`)|(?<!\\)(\[[^\]\r\n]*\]\([ \t]*|^ {0,3}\[[^\]\r\n]+\]:[ \t]*)(<[^>\r\n]*>|(?:\\[()]|[^ \t\r\n()<>]|\([^()\r\n]*\))+)/gm;
  return text.replace(syntax, (match, ...captures: string[]) => {
    const [, , , , prefix, target] = captures;
    if (!prefix) return match;
    if (target.startsWith('<')) return `${prefix}<${rebaseTarget(target.slice(1, -1), paths)}>`;
    return prefix + rebaseTarget(target, paths);
  });
}

export function rewriteLinks(oldRoot: string, newRoot: string): string | undefined {
  const written = new Map<string, string>();
  try {
    const changes = markdownFiles(newRoot).flatMap(newFile => {
      const before = readFileSync(newFile, 'utf8');
      const after = rewriteMarkdown(before, { oldRoot, oldFile: join(oldRoot, relative(newRoot, newFile)), newFile });
      return before === after ? [] : [{ newFile, before, after }];
    });
    for (const { newFile, before, after } of changes) {
      if (!(statSync(newFile).mode & 0o222)) throw new Error(`Cannot write ${newFile}`);
      written.set(newFile, before);
      writeFileSync(newFile, after);
    }
  } catch (error) {
    for (const [file, before] of written) writeFileSync(file, before);
    return String(error);
  }
  return undefined;
}
