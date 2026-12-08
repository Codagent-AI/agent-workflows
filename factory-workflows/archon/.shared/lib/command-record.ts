import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function recordCommand(dir: string, round: number): string {
  const args = [resolve(import.meta.dir, '../scripts/record-command.sh'), process.cwd(), resolve(dir, 'acceptance-commands', `round-${round}`)];
  return `sh ${args.map(arg => `'${arg.replaceAll("'", "'\\''")}'`).join(' ')}`;
}

// Four header lines followed by the exact command. Its byte count detects truncation.
const header = /^(\d{1,3})\n([\da-f]{40}|[\da-f]{64})\n([\da-f]{40})\n(\d+)\n/;

export function readCommandRecord(path: string) {
  try {
    if (!lstatSync(path).isFile()) return undefined;
    const text = readFileSync(path, 'utf8');
    const match = header.exec(text);
    if (!match) return undefined;
    const [prefix, status, revision, checksum, size] = match;
    const command = text.slice(prefix.length);
    const exitStatus = Number(status);
    if (!command || Buffer.byteLength(command) !== Number(size) || exitStatus > 255) return undefined;
    return { command, exitStatus, revision, checksum };
  } catch {
    return undefined;
  }
}

export function commandChecksum(output: Buffer): string {
  return createHash('sha1').update(`blob ${output.length}\0`).update(output).digest('hex');
}
