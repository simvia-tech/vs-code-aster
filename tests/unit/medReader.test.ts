/**
 * The TypeScript MED reader against the medcoupling-based converters it replaces.
 * tests/fixtures/med holds, for each mesh, the .obj written by python/med2obj.py and the
 * groups listed by python/mesh_groups.py (regenerate them with make_fixtures.py).
 *
 * Faces are compared as sets of node coordinates, so face order, orientation and node
 * numbering may differ. Lines are compared by their two end nodes (med2obj writes the
 * mid node of quadratic beams too).
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { readMedFile } from '../../src/med/medFile';
import { meshGroups, meshToObj } from '../../src/med/meshToObj';

const DIR = path.resolve(__dirname, '../fixtures/med');
const FIXTURES = fs
  .readdirSync(DIR)
  .filter((f) => f.endsWith('.med'))
  .map((f) => f.slice(0, -4));

interface ParsedObj {
  elements: number;
  nodes: number;
  vertices: string[];
  /** Section -> sorted list of normalised items. "" is the object itself. */
  sections: Map<string, string[]>;
}

function parseObj(text: string): ParsedObj {
  const coords: string[] = [];
  const sections = new Map<string, string[]>([['', []]]);
  let current = '';
  let elements = -1;
  let nodes = -1;
  const key = (id: string) => coords[Number(id) - 1];
  for (const line of text.split('\n')) {
    const [tag, ...rest] = line.trim().split(/\s+/);
    if (line.startsWith('# elements:')) {
      elements = Number(rest[1]);
    } else if (line.startsWith('# nodes:')) {
      nodes = Number(rest[1]);
    } else if (tag === 'v') {
      coords.push(rest.map((v) => Number(v).toFixed(9)).join(','));
    } else if (['vg', 'g', 'eg', 'ng'].includes(tag)) {
      current = `${tag} ${rest.join(' ')}`;
      sections.set(current, []);
    } else if (tag === 'f') {
      sections.get(current)!.push('f ' + rest.map(key).sort().join(' | '));
    } else if (tag === 'l') {
      sections.get(current)!.push('l ' + rest.slice(0, 2).map(key).sort().join(' | '));
    } else if (tag === 'p') {
      sections.get(current)!.push('p ' + key(rest[0]));
    }
  }
  for (const items of sections.values()) {
    items.sort();
  }
  return { elements, nodes, vertices: [...coords].sort(), sections };
}

describe.each(FIXTURES)('MED reader on %s', (name) => {
  it('writes the same geometry and groups as med2obj.py', async () => {
    const mesh = await readMedFile(path.join(DIR, `${name}.med`));
    const ours = parseObj(meshToObj(mesh));
    const reference = parseObj(fs.readFileSync(path.join(DIR, `${name}.obj`), 'utf8'));
    expect(ours.elements).toBe(reference.elements);
    expect(ours.nodes).toBe(reference.nodes);
    expect(ours.vertices).toEqual(reference.vertices);
    expect([...ours.sections.keys()].sort()).toEqual([...reference.sections.keys()].sort());
    for (const [section, items] of reference.sections) {
      expect(ours.sections.get(section), section || 'object').toEqual(items);
    }
  });

  it('lists the same groups as mesh_groups.py', async () => {
    const mesh = await readMedFile(path.join(DIR, `${name}.med`));
    const reference = JSON.parse(fs.readFileSync(path.join(DIR, `${name}.groups.json`), 'utf8'));
    expect(meshGroups(mesh)).toEqual(reference);
  });
});
