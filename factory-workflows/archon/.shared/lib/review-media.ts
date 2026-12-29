import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { commandChecksum, readCommandRecord } from './command-record.ts';
import { type Exec, output } from './exec.ts';

interface EvidenceDescription {
  shows?: string;
  outcome?: string;
  links?: { label: string; href: string }[];
}

export interface Screenshot extends EvidenceDescription {
  file: string; title: string; revision: string; alt: string; round: number;
}
export interface Journey {
  code: string; title: string; scenario: string; repeat: string;
}

export interface ManifestProblem { path: string; detail: string }

function manifestEntries<T>(path: string, fields: (keyof T)[], problems: ManifestProblem[]): T[] {
  try {
    const entries: unknown = JSON.parse(readFileSync(path, 'utf8'));
    if (!Array.isArray(entries)) throw new Error('expected an array');
    return entries.flatMap((entry, index) => {
      if (entry && typeof entry === 'object' && fields.every(field => typeof entry[field] === 'string')) return [entry as T];
      problems.push({ path, detail: `entry ${index + 1} needs string fields ${fields.join(', ')}` });
      return [];
    });
  } catch (error) {
    problems.push({ path, detail: String(error) });
    return [];
  }
}

function webAddress(href: unknown): string | undefined {
  if (typeof href !== 'string') return undefined;
  const url = URL.parse(href);
  if (!url || ['http:', 'https:'].includes(url.protocol) === false) return undefined;
  const host = url.hostname.replace(/\.$/, '');
  const local = /(?:^|\.)localhost$/.test(host) || host === '0.0.0.0' ||
    /^127\./.test(host) || host === '[::1]' || /^\[::ffff:7f[0-9a-f]{2}:/.test(host);
  return local ? undefined : url.href;
}

function evidenceLinks(links: EvidenceDescription['links'], problem: (detail: string) => void) {
  if (links === undefined) return undefined;
  if (!Array.isArray(links)) {
    problem('links must be an array');
    return undefined;
  }
  return links.flatMap((link, at) => {
    const href = webAddress(link?.href);
    if (typeof link?.label === 'string' && link.label.trim() && href) return [{ label: link.label, href }];
    problem(`link ${at + 1} needs a label and a nonlocal HTTP or HTTPS address`);
    return [];
  });
}

function described<T extends EvidenceDescription>(entries: T[], path: string, problems: ManifestProblem[]): T[] {
  return entries.flatMap(({ outcome, links, shows, ...entry }, index) => {
    const problem = (detail: string) => problems.push({ path, detail: `entry ${index + 1}: ${detail}` });
    if (typeof shows !== 'string' && outcome === undefined) {
      problem('needs shows or outcome');
      return [];
    }
    const validOutcome = typeof outcome === 'string' && outcome.trim() && outcome.length <= 400;
    if (outcome !== undefined && !validOutcome) problem('outcome must be nonempty and at most 400 characters');
    const validLinks = evidenceLinks(links, problem);
    return [{ ...entry, ...(typeof shows === 'string' && { shows }), ...(validOutcome && { outcome }), ...(validLinks && { links: validLinks }) } as T];
  });
}

function evidenceEntries(path: string, problems: ManifestProblem[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
      problems.push({ path, detail: String(error) });
    }
    return [];
  }
}

function evidenceRounds(root: string, problems: ManifestProblem[]): string[] {
  return evidenceEntries(root, problems)
    .filter(entry => entry.isDirectory() && /^round-\d+$/.test(entry.name))
    .map(entry => entry.name).sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)));
}

export interface CommandEvidence extends EvidenceDescription {
  file: string; title: string; revision: string; command: string; excerpt: string; round: number;
}
type CommandManifest = Pick<CommandEvidence, 'title' | 'excerpt'> & EvidenceDescription & { output: string };

function plain(text: string): string {
  return stripVTControlCharacters(text).replace(/\r\n?/g, '\n');
}

function matchingExcerpt(excerpt: string, fullOutput: string): boolean {
  return excerpt.trim() !== '' && excerpt.split('\n').length <= 20 && `\n${plain(fullOutput)}\n`.includes(`\n${excerpt}\n`);
}

function presentDescription(entry: EvidenceDescription): EvidenceDescription {
  const { shows, outcome, links } = entry;
  return { ...(shows !== undefined && { shows }), ...(outcome && { outcome }), ...(links && { links }) };
}

function readCommand(folder: string, entry: CommandManifest, problems: ManifestProblem[]): CommandEvidence[] {
  const { output: filename, excerpt: excerptText, title } = entry;
  const file = `${folder}/${filename}`;
  const excerpt = plain(excerptText).replace(/\n$/, '');
  try {
    if (!filename || basename(filename) !== filename || /[\\]/.test(filename)) throw new Error('output must be a file in the round folder');
    if (!(filename.endsWith('.txt') && lstatSync(file).isFile())) throw new Error('output must be a regular .txt file');
    const record = readCommandRecord(`${file.slice(0, -4)}.record`);
    if (!record) throw new Error('output was not recorded');
    const outputBytes = readFileSync(file);
    if (commandChecksum(outputBytes) !== record.checksum) throw new Error('output changed after it was recorded');
    if (!matchingExcerpt(excerpt, outputBytes.toString('utf8'))) throw new Error('excerpt must match up to 20 whole lines of the saved output');
    const name = basename(folder);
    return [{ file: `acceptance-commands/${name}/${filename}`, round: Number(name.slice(6)), revision: record.revision, title, ...presentDescription(entry), command: record.command, excerpt }];
  } catch (error) {
    problems.push({ path: file, detail: String(error) });
    return [];
  }
}

function distinctEntries<T>(entries: T[], key: (entry: T) => string, manifest: string, problems: ManifestProblem[]): T[] {
  const seen = new Set<string>();
  return entries.filter(entry => {
    const id = key(entry);
    if (seen.has(id)) {
      problems.push({ path: manifest, detail: `Duplicate ${id}. Use a separate record for each entry.` });
      return false;
    }
    seen.add(id);
    return true;
  });
}

export function commands(dir: string, problems: ManifestProblem[] = []): CommandEvidence[] {
  const root = join(dir, 'acceptance-commands');
  return evidenceRounds(root, problems).flatMap(name => {
    const folder = join(root, name);
    const manifest = join(folder, 'manifest.json');
    if (!existsSync(manifest)) return [];
    const entries = described(manifestEntries<CommandManifest>(manifest, ['title', 'excerpt', 'output'], problems), manifest, problems)
      .flatMap(entry => readCommand(folder, entry, problems));
    return distinctEntries(entries, entry => `command output ${basename(entry.file)}`, manifest, problems);
  });
}

const screenshotExtension = /^[^\\]+\.(png|jpe?g|gif|webp)$/i;

function containsScreenshots(folder: string, problems: ManifestProblem[]): boolean {
  return evidenceEntries(folder, problems).some(entry => !entry.isDirectory() && screenshotExtension.test(entry.name));
}

export function screenshots(dir: string, problems: ManifestProblem[] = []): Screenshot[] {
  const root = join(dir, 'acceptance-screenshots');
  return evidenceRounds(root, problems).flatMap(name => {
    const folder = join(root, name);
    const manifest = join(folder, 'manifest.json');
    if (!(existsSync(manifest) || containsScreenshots(folder, problems))) return [];
    const entries = described(manifestEntries<Omit<Screenshot, 'round'>>(manifest, ['file', 'title', 'revision', 'alt'], problems), manifest, problems);
    const valid = entries.filter(entry => {
      if (basename(entry.file) === entry.file && screenshotExtension.test(entry.file) && existsSync(join(folder, entry.file))) return true;
      problems.push({ path: manifest, detail: `Screenshot ${entry.file} is missing or invalid.` });
      return false;
    });
    return distinctEntries(valid, entry => `screenshot ${entry.file}`, manifest, problems)
      .map(entry => ({ ...entry, file: `acceptance-screenshots/${name}/${entry.file}`, round: Number(name.slice(6)) }));
  });
}

export function journeys(dir: string, problems: ManifestProblem[] = []): (Journey & { artifact: string })[] {
  const root = join(dir, 'acceptance-journeys');
  return evidenceEntries(root, problems).map(entry => entry.name).filter(file => /^round-\d+\.json$/.test(file)).flatMap(file => {
    const entries = manifestEntries<Journey>(join(root, file), ['code', 'title', 'scenario', 'repeat'], problems);
    return distinctEntries(entries, entry => `journey ${entry.code}`, join(root, file), problems).map(journey => ({ ...journey, artifact: `acceptance-journeys/${file}` }));
  });
}

export function reviewMedia(dir: string) {
  const problems: ManifestProblem[] = [];
  return { shots: screenshots(dir, problems), commands: commands(dir, problems), journeys: journeys(dir, problems), problems };
}

// The problems the review page would report in one round's evidence, listed while its tester can still fix them.
export function roundProblems(dir: string, round: number): string {
  const name = `round-${round}`;
  const roots = ['acceptance-commands', 'acceptance-screenshots', 'acceptance-journeys'].map(kind => join(dir, kind));
  const places = [join(roots[0], name), join(roots[1], name), join(roots[2], `${name}.json`)];
  return reviewMedia(dir).problems
    .filter(problem => roots.includes(problem.path) || places.some(place => problem.path === place || problem.path.startsWith(`${place}/`)))
    .map(problem => `- ${problem.path}: ${problem.detail}`).join('\n') || 'none';
}

interface ClocCount { nFiles?: number; code?: number }
type ClocDiff = Record<'added' | 'modified' | 'removed', Record<string, ClocCount>>;
const lockFiles = '(^|/)([^/]+\\.lockb?|[^/]+-lock\\.[^/]+|npm-shrinkwrap\\.json|Cargo\\.lock|go\\.sum)$';

export function changeSize(exec: Exec, base: string): { language: string; files: number; added: number; modified: number; removed: number }[] | null {
  const from = output(exec, 'git', ['merge-base', 'HEAD', base]);
  if (!from) return null;
  const result = output(exec, 'cloc', ['--git', '--diff', '--json', '--quiet', `--not-match-f=${lockFiles}`, from, 'HEAD']);
  if (!result) return null;
  try {
    const table = JSON.parse(result) as ClocDiff;
    const groups = [table.added, table.modified, table.removed];
    if (!groups.every(group => group && typeof group === 'object')) return null;
    const languages = new Set(groups.flatMap(group => Object.keys(group)));
    return [...languages].map(language => ({
      language, files: groups.reduce((sum, group) => sum + (group[language]?.nFiles ?? 0), 0),
      added: table.added[language]?.code ?? 0, modified: table.modified[language]?.code ?? 0,
      removed: table.removed[language]?.code ?? 0,
    }));
  } catch {
    return null;
  }
}
