export const logCounter = /^## (?:DECIDE|DISPUTE|D|DP)-(\d+): /gm;

export function numberLog(text: string, prefix: string): string {
  let count = 0;
  const existing = [...text.matchAll(logCounter)].map(match => Number(match[1]));
  let next = Math.max(0, ...existing);
  const numbered = text.replace(/^## (?:(?:DECIDE|DISPUTE|D|DP)-(\d+): )?(.*)$/gm, (_match, id: string | undefined, heading: string) => {
    count += 1; return `## ${prefix}-${id ? Number(id) : ++next}: ${heading}`;
  });
  return count > 0 ? `${numbered.trim()}\n` : 'No entries.\n';
}
