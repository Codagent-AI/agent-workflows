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
const thematicBreak = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t\r\n]*$/;
const atxHeading = /^ {0,3}#{1,6}(?:[ \t\r\n]|$)/;

interface Container { quotes: number; listIndent: number }
interface MarkdownLine extends Container { content: string; listItem: boolean }

function quotedLine(raw: string, limit = Infinity) {
  let content = raw;
  let quotes = 0;
  while (quotes < limit) {
    const marker = /^ {0,3}>[ \t]?/.exec(content)?.[0];
    if (!marker) break;
    content = content.slice(marker.length);
    quotes++;
  }
  return { content, quotes };
}

function containerLine(raw: string, previous: Container): MarkdownLine {
  const { content, quotes } = quotedLine(raw);
  const continued = quotes === previous.quotes &&
    (blankLine.test(content) || content.startsWith(' '.repeat(previous.listIndent)));
  const indent = continued ? previous.listIndent : 0;
  const inside = content.slice(indent);
  const marker = thematicBreak.test(inside) ? '' : /^ {0,3}(?:[-+*]|\d{1,9}[.)]) {1,4}/.exec(inside)?.[0] ?? '';
  return { content: inside.slice(marker.length), quotes, listIndent: indent + marker.length, listItem: marker.length > 0 };
}

function blockLine(raw: string, container: Container): string | undefined {
  const { content, quotes } = quotedLine(raw, container.quotes);
  if (quotes !== container.quotes) return undefined;
  if (blankLine.test(content)) return content;
  return content.startsWith(' '.repeat(container.listIndent)) ? content.slice(container.listIndent) : undefined;
}

function fencedEnd(lines: string[], start: number, marker: string, container: Container): number {
  const closing = new RegExp(`^ {0,3}${marker[0]}{${marker.length},}[ \\t\\r\\n]*$`);
  let end = start + 1;
  for (; end < lines.length; end++) {
    const content = blockLine(lines[end], container);
    if (content === undefined) break;
    if (closing.test(content)) return end + 1;
  }
  return end;
}

function indentedEnd(lines: string[], start: number, container: Container): number {
  let end = start + 1;
  for (; end < lines.length; end++) {
    const content = blockLine(lines[end], container);
    if (content === undefined || !(blankLine.test(content) || indented.test(content))) break;
  }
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
  const reference = text[label] === ':' && /^ {0,3}$/.test(quotedLine(text.slice(line, start)).content);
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

function separateBlockEnd(lines: string[], line: number, paragraph: number, block: MarkdownLine): number {
  const { content } = block;
  const marker = fenceStart.exec(content)?.[1];
  if (marker) return fencedEnd(lines, line, marker, block);
  if (blankLine.test(content) || thematicBreak.test(content) || atxHeading.test(content)) return line + 1;
  if (line === paragraph && indented.test(content)) return indentedEnd(lines, line, block);
  return line;
}

function lazyContinuation(block: MarkdownLine, container: Container, paragraphOpen: boolean): boolean {
  const { content } = block;
  const dropped = block.quotes < container.quotes || block.listIndent < container.listIndent;
  return paragraphOpen && dropped && block.quotes <= container.quotes && block.listIndent <= container.listIndent && !block.listItem &&
    !blankLine.test(content) && !fenceStart.test(content) && !thematicBreak.test(content) && !atxHeading.test(content);
}

function startsParagraph(block: MarkdownLine, container: Container): boolean {
  return block.listItem || block.quotes !== container.quotes || block.listIndent !== container.listIndent;
}

function rewriteMarkdown(text: string, paths: LinkPaths): string {
  const lines = text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  const pieces: string[] = [];
  let paragraph = 0;
  let container: Container = { quotes: 0, listIndent: 0 };
  const flush = (end: number) => {
    pieces.push(rewriteParagraph(lines.slice(paragraph, end).join(''), paths));
    paragraph = end;
  };
  for (let line = 0; line < lines.length;) {
    const block = containerLine(lines[line], container);
    if (lazyContinuation(block, container, line > paragraph)) {
      line++;
      continue;
    }
    if (startsParagraph(block, container)) flush(line);
    container = block;
    const end = separateBlockEnd(lines, line, paragraph, block);
    if (end === line) {
      line++;
      continue;
    }
    flush(line);
    const body = lines.slice(line, end).join('');
    pieces.push(atxHeading.test(block.content) ? rewriteParagraph(body, paths) : body);
    paragraph = line = end;
  }
  flush(lines.length);
  return pieces.join('');
}

export function rewriteLinks(oldRoot: string, newRoot: string, write = writeFileSync): string | undefined {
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
      write(newFile, after);
    }
  } catch (error) {
    const problems = [String(error)];
    for (const [file, before] of written) {
      try { write(file, before); }
      catch (restoreError) { problems.push(`Could not restore ${file}: ${String(restoreError)}`); }
    }
    return problems.join('\n');
  }
  return undefined;
}
