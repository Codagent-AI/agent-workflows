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

const blankLine = /^[ \t\r\n]*$/;
const indented = /^(?: {4}| {0,3}\t)/;
const fenceStart = /^ {0,3}(`{3,}|~{3,})/;

function fencedEnd(lines: string[], start: number, marker: string): number {
  const closing = new RegExp(`^ {0,3}${marker[0]}{${marker.length},}[ \\t\\r\\n]*$`);
  let end = start + 1;
  while (end < lines.length && !closing.test(lines[end])) end++;
  return Math.min(end + 1, lines.length);
}

function indentedEnd(lines: string[], start: number): number {
  let end = start + 1;
  while (end < lines.length && (blankLine.test(lines[end]) || indented.test(lines[end]))) end++;
  return end;
}

function codeEnd(text: string, start: number, marker: string): number {
  const close = new RegExp(`(?<!\`)${marker}(?!\`)`, 'g');
  close.lastIndex = start + marker.length;
  const match = close.exec(text);
  return match ? match.index + marker.length : start + marker.length;
}

function labelEnd(text: string, start: number): number {
  const tokens = /\\[^\r\n]|`+|[[\]]/g;
  tokens.lastIndex = start + 1;
  let depth = 1;
  for (let match = tokens.exec(text); match; match = tokens.exec(text)) {
    const token = match[0];
    if (token.startsWith('`')) tokens.lastIndex = codeEnd(text, match.index, token);
    else if (token === '[') depth++;
    else if (token === ']' && --depth === 0) return tokens.lastIndex;
  }
  return -1;
}

function linkDestination(text: string, start: number, label: number) {
  if (label < 0) return undefined;
  const line = text.lastIndexOf('\n', start - 1) + 1;
  const reference = text[label] === ':' && /^ {0,3}$/.test(text.slice(line, start));
  if (!(reference || text[label] === '(')) return undefined;
  const destination = /[ \t\r\n]*(<[^>\r\n]*>|(?:\\[()]|[^ \t\r\n()<>]|\([^()\r\n]*\))+)/y;
  destination.lastIndex = label + 1;
  const match = destination.exec(text);
  if (!match) return undefined;
  return { start: destination.lastIndex - match[1].length, end: destination.lastIndex, target: match[1] };
}

function rewriteParagraph(text: string, paths: LinkPaths): string {
  const tokens = /\\[^\r\n]|`+|\[/g;
  const pieces: string[] = [];
  let copied = 0;
  for (let match = tokens.exec(text); match; match = tokens.exec(text)) {
    if (match[0].startsWith('`')) tokens.lastIndex = codeEnd(text, match.index, match[0]);
    if (match[0] !== '[') continue;
    const destination = linkDestination(text, match.index, labelEnd(text, match.index));
    if (!destination) continue;
    const { start, end, target } = destination;
    const rebased = target.startsWith('<') ? `<${rebaseTarget(target.slice(1, -1), paths)}>` : rebaseTarget(target, paths);
    pieces.push(text.slice(copied, start), rebased);
    copied = end;
    tokens.lastIndex = end;
  }
  return pieces.join('') + text.slice(copied);
}

function protectedEnd(lines: string[], line: number, paragraph: number): number {
  const marker = fenceStart.exec(lines[line])?.[1];
  if (marker) return fencedEnd(lines, line, marker);
  if (blankLine.test(lines[line])) return line + 1;
  if (line === paragraph && indented.test(lines[line])) return indentedEnd(lines, line);
  return line;
}

function rewriteMarkdown(text: string, paths: LinkPaths): string {
  const lines = text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  const pieces: string[] = [];
  let paragraph = 0;
  for (let line = 0; line < lines.length;) {
    const end = protectedEnd(lines, line, paragraph);
    if (end === line) {
      line++;
      continue;
    }
    pieces.push(rewriteParagraph(lines.slice(paragraph, line).join(''), paths), lines.slice(line, end).join(''));
    paragraph = line = end;
  }
  return pieces.join('') + rewriteParagraph(lines.slice(paragraph).join(''), paths);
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
