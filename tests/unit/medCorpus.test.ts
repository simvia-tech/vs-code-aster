/**
 * Opt-in check of the TypeScript MED reader on your own meshes, against python/med2obj.py.
 * Skipped unless MED_CORPUS lists files or folders (separated by the path delimiter) and
 * MED_PYTHON is a Python with medcoupling:
 *
 *   MED_PYTHON=~/venv/bin/python MED_CORPUS=~/meshes npx vitest run --project unit medCorpus
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { readMedFile } from '../../src/med/medFile';
import { meshToObj } from '../../src/med/meshToObj';

const python = process.env.MED_PYTHON;
const corpus = (process.env.MED_CORPUS ?? '').split(path.delimiter).filter(Boolean);

function medFiles(entry: string): string[] {
  const stat = fs.statSync(entry, { throwIfNoEntry: false }); // undefined: broken link
  if (!stat) {
    return [];
  }
  if (stat.isDirectory()) {
    return fs.readdirSync(entry).flatMap((f) => medFiles(path.join(entry, f)));
  }
  return /\.(med|mmed|rmed)$/i.test(entry) ? [entry] : [];
}

/** Section -> sorted normalised items (faces and lines as sorted coordinates). */
function normalise(text: string): Map<string, string[]> {
  const coords: string[] = [];
  const sections = new Map<string, string[]>([
    ['', []],
    ['#', []],
    ['v', []],
  ]);
  let current = '';
  const key = (id: string) => coords[Number(id) - 1];
  for (const line of text.split('\n')) {
    const [tag, ...rest] = line.trim().split(/\s+/);
    if (line.startsWith('# elements:') || line.startsWith('# nodes:')) {
      sections.get('#')!.push(line);
    } else if (tag === 'v') {
      const c = rest.map((v) => Number(v).toPrecision(12)).join(',');
      coords.push(c);
      sections.get('v')!.push(c);
    } else if (['vg', 'g', 'eg', 'ng'].includes(tag)) {
      current = `${tag} ${rest.join(' ')}`;
      sections.set(current, []);
    } else if (tag === 'f') {
      sections.get(current)!.push(rest.map(key).sort().join('|'));
    } else if (tag === 'l') {
      sections.get(current)!.push(rest.slice(0, 2).map(key).sort().join('|'));
    } else if (tag === 'p') {
      sections.get(current)!.push(key(rest[0]));
    }
  }
  sections.forEach((items) => items.sort());
  return sections;
}

const files = python ? corpus.flatMap(medFiles) : [];

describe.skipIf(files.length === 0)('MED reader on MED_CORPUS', () => {
  it.each(files)(
    '%s',
    async (file) => {
      const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'med-')), 'ref.obj');
      const script = path.resolve(__dirname, '../../python/med2obj.py');
      try {
        execFileSync(python!, [script, '-i', file, '-o', out], { stdio: 'pipe' });
      } catch {
        // medcoupling cannot read it either (not a MED file): ours must reject it too.
        await expect(readMedFile(file)).rejects.toThrow();
        return;
      }
      const reference = normalise(fs.readFileSync(out, 'utf8'));
      const ours = normalise(meshToObj(await readMedFile(file)));
      expect([...ours.keys()].sort()).toEqual([...reference.keys()].sort());
      for (const [section, items] of reference) {
        expect(ours.get(section), section || 'object').toEqual(items);
      }
    },
    600_000
  );
});
