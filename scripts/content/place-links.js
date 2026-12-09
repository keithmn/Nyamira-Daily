// Read the placeId of every content entry that may link to a place (decision #142). Shared by the test and the spine.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
export const LINKABLE = { language: 'language', songs: 'knowledge', traditions: 'knowledge', material: 'knowledge', food: 'knowledge', 'oral-history': 'knowledge', heritage: 'knowledge' };
export const NATURE = ['plants', 'medicine', 'agriculture', 'livestock', 'ecology'];

const frontmatter = (text) => (/^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '');
const field = (fm, key) => /^\s*(['"]?)(.*?)\1\s*$/.exec((new RegExp(`^${key}:\\s*(.*)$`, 'm').exec(fm) ?? [])[1] ?? '')?.[2] || null;

export function entriesIn(dir) {
  const path = `${root}src/content/${dir}/`;
  if (!existsSync(path)) return [];
  return readdirSync(path).filter((f) => f.endsWith('.md')).map((f) => {
    const fm = frontmatter(readFileSync(path + f, 'utf8'));
    return { dir, file: f, placeId: field(fm, 'placeId') };
  });
}

export function placeLinks() {
  return Object.entries(LINKABLE).flatMap(([dir, kind]) => entriesIn(dir).filter((e) => e.placeId).map((e) => ({ ...e, kind })));
}
