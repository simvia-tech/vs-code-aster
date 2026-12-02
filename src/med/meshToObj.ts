/**
 * Turns a MED mesh into the .obj text the mesh viewer loads, and lists its groups for
 * the study generator. Replaces python/med2obj.py and python/mesh_groups.py (medcoupling),
 * with the same rules:
 *
 * - Levels are relative to the mesh dimension: 0 holds the cells of the highest
 *   dimension, -1 one dimension lower, and so on; node groups are on level 1.
 * - 3D: the skin of the volume cells is drawn, plus the level -1 cells (shells) that
 *   do not coincide with a skin face. Level -2 cells (beams) are drawn as lines.
 * - 2D: the level 0 cells are drawn as they are, level -1 cells as lines.
 * - 1D: the cells are drawn as lines, their groups as edge groups (issue #46: 2-node
 *   faces drew nothing).
 * - A group is on a level when one of its families is used there. Volume groups are
 *   drawn as their own skin.
 * - Nodes used by no cell and no node group are left out.
 * - Quadratic cells are drawn with their corner nodes.
 */
import * as fs from 'fs';
import type { CellBlock, MedMesh } from './medFile';
import { MED2OBJ_VERSION } from './version';

/** Faces of the 3D cells, as corner indices, by number of corners. */
const FACES: Record<number, number[][]> = {
  4: [
    [0, 1, 2],
    [0, 1, 3],
    [1, 2, 3],
    [0, 2, 3],
  ],
  5: [
    [0, 1, 2, 3],
    [0, 1, 4],
    [1, 2, 4],
    [2, 3, 4],
    [3, 0, 4],
  ],
  6: [
    [0, 1, 2],
    [3, 4, 5],
    [0, 1, 4, 3],
    [1, 2, 5, 4],
    [2, 0, 3, 5],
  ],
  8: [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [1, 2, 6, 5],
    [2, 3, 7, 6],
    [3, 0, 4, 7],
  ],
};

/**
 * Set of faces (3 or 4 node ids) keyed by their sorted nodes, open addressing with
 * linear probing and backward-shift deletion. `toggle` adds a face, or removes it when
 * already there: after every volume face, what remains is the skin. Interior faces
 * leave as soon as their second cell is seen, so the table stays small.
 */
class FaceSet {
  private cap = 1 << 12;
  private size = 0;
  /** Sorted nodes, -1 padded; slot empty when keys[4 * slot] === -2. */
  private keys = new Int32Array(this.cap * 4).fill(-2);
  /** The face as given (orientation kept), -1 padded. */
  private faces = new Int32Array(this.cap * 4);

  private static hash(k0: number, k1: number, k2: number, k3: number): number {
    let h = Math.imul(k0, 0x9e3779b1) ^ Math.imul(k1, 0x85ebca77);
    h ^= Math.imul(k2, 0xc2b2ae3d) ^ Math.imul(k3 + 1, 0x27d4eb2f);
    return (h ^ (h >>> 15)) >>> 0;
  }

  private find(k: number[]): number {
    const mask = this.cap - 1;
    let slot = FaceSet.hash(k[0], k[1], k[2], k[3]) & mask;
    for (;;) {
      const b = slot * 4;
      if (this.keys[b] === -2) {
        return -1 - slot;
      }
      if (
        this.keys[b] === k[0] &&
        this.keys[b + 1] === k[1] &&
        this.keys[b + 2] === k[2] &&
        this.keys[b + 3] === k[3]
      ) {
        return slot;
      }
      slot = (slot + 1) & mask;
    }
  }

  private put(slot: number, k: number[], face: ArrayLike<number>) {
    const b = slot * 4;
    for (let i = 0; i < 4; i++) {
      this.keys[b + i] = k[i];
      this.faces[b + i] = i < face.length ? face[i] : -1;
    }
    this.size++;
    if (this.size * 2 > this.cap) {
      this.grow();
    }
  }

  private grow() {
    const { keys, faces } = this;
    this.cap *= 2;
    this.keys = new Int32Array(this.cap * 4).fill(-2);
    this.faces = new Int32Array(this.cap * 4);
    this.size = 0;
    for (let s = 0; s < keys.length / 4; s++) {
      if (keys[s * 4] !== -2) {
        const k = [keys[s * 4], keys[s * 4 + 1], keys[s * 4 + 2], keys[s * 4 + 3]];
        this.put(-1 - this.find(k), k, faces.subarray(s * 4, s * 4 + 4));
      }
    }
  }

  private remove(slot: number) {
    const mask = this.cap - 1;
    this.keys[slot * 4] = -2;
    this.size--;
    // Backward shift: move later entries of the same run into the hole.
    let hole = slot;
    let next = (slot + 1) & mask;
    while (this.keys[next * 4] !== -2) {
      const b = next * 4;
      const home =
        FaceSet.hash(this.keys[b], this.keys[b + 1], this.keys[b + 2], this.keys[b + 3]) & mask;
      if ((next - home + this.cap) % this.cap >= (next - hole + this.cap) % this.cap) {
        this.keys.copyWithin(hole * 4, b, b + 4);
        this.faces.copyWithin(hole * 4, b, b + 4);
        this.keys[b] = -2;
        hole = next;
      }
      next = (next + 1) & mask;
    }
  }

  static key(face: ArrayLike<number>): number[] {
    const k = Array.from(face).sort((a, b) => a - b);
    while (k.length < 4) {
      k.push(-1);
    }
    return k;
  }

  /** Adds the face, or removes it when the same nodes are already there. */
  toggle(face: ArrayLike<number>) {
    const k = FaceSet.key(face);
    const slot = this.find(k);
    if (slot >= 0) {
      this.remove(slot);
    } else {
      this.put(-1 - slot, k, face);
    }
  }

  /** Adds the face if absent; returns false when the same nodes were already there. */
  add(face: ArrayLike<number>): boolean {
    const k = FaceSet.key(face);
    const slot = this.find(k);
    if (slot >= 0) {
      return false;
    }
    this.put(-1 - slot, k, face);
    return true;
  }

  *entries(): Generator<number[]> {
    for (let s = 0; s < this.cap; s++) {
      const b = s * 4;
      if (this.keys[b] !== -2) {
        const face = [this.faces[b], this.faces[b + 1], this.faces[b + 2]];
        if (this.faces[b + 3] >= 0) {
          face.push(this.faces[b + 3]);
        }
        yield face;
      }
    }
  }
}

function cellCorners(block: CellBlock, cell: number): Int32Array {
  const start = cell * block.nodesPerCell;
  return block.conn.subarray(start, start + block.corners);
}

/** Faces of the given volume cells that belong to one cell only, facing outwards. */
function skin(mesh: MedMesh, cells: Iterable<[CellBlock, number]>): number[][] {
  const set = new FaceSet();
  const { coords } = mesh;
  for (const [block, cell] of cells) {
    const corners = cellCorners(block, cell);
    const table = FACES[block.corners];
    // Cell center, to orient each face away from it.
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const n of corners) {
      cx += coords[n * 3];
      cy += coords[n * 3 + 1];
      cz += coords[n * 3 + 2];
    }
    cx /= corners.length;
    cy /= corners.length;
    cz /= corners.length;
    for (const local of table) {
      const face = local.map((i) => corners[i]);
      const [a, b, c] = face;
      const ux = coords[b * 3] - coords[a * 3];
      const uy = coords[b * 3 + 1] - coords[a * 3 + 1];
      const uz = coords[b * 3 + 2] - coords[a * 3 + 2];
      const vx = coords[c * 3] - coords[a * 3];
      const vy = coords[c * 3 + 1] - coords[a * 3 + 1];
      const vz = coords[c * 3 + 2] - coords[a * 3 + 2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const out =
        nx * (coords[a * 3] - cx) + ny * (coords[a * 3 + 1] - cy) + nz * (coords[a * 3 + 2] - cz);
      set.toggle(out < 0 ? face.reverse() : face);
    }
  }
  return [...set.entries()];
}

function* cellsAt(mesh: MedMesh, dim: number) {
  for (const block of mesh.blocks) {
    if (block.dim === dim) {
      for (let i = 0; i < block.count; i++) {
        yield [block, i] as [CellBlock, number];
      }
    }
  }
}

/**
 * Cells of each family, built once: listing a group then costs its own size, not the
 * whole mesh (meshes with hundreds of groups are common).
 */
class FamilyIndex {
  private cells = new Map<CellBlock, Map<number, number[]>>();
  private nodes = new Map<number, number[]>();

  constructor(private mesh: MedMesh) {
    for (const block of mesh.blocks) {
      const byFam = new Map<number, number[]>();
      block.fam.forEach((f, i) => {
        if (f !== 0) {
          let list = byFam.get(f);
          if (!list) {
            byFam.set(f, (list = []));
          }
          list.push(i);
        }
      });
      this.cells.set(block, byFam);
    }
    mesh.nodeFam.forEach((f, n) => {
      if (f !== 0) {
        let list = this.nodes.get(f);
        if (!list) {
          this.nodes.set(f, (list = []));
        }
        list.push(n);
      }
    });
  }

  *cellsOf(dim: number, families: Set<number>) {
    for (const block of this.mesh.blocks) {
      if (block.dim !== dim) {
        continue;
      }
      const byFam = this.cells.get(block)!;
      for (const f of families) {
        for (const i of byFam.get(f) ?? []) {
          yield [block, i] as [CellBlock, number];
        }
      }
    }
  }

  /** Node ids of the families, in node order. */
  nodesOf(families: Set<number>): number[] {
    const out: number[] = [];
    for (const f of families) {
      out.push(...(this.nodes.get(f) ?? []));
    }
    return out.sort((a, b) => a - b);
  }
}

/** Groups used on a level (sorted), as in medcoupling's getGroupsOnSpecifiedLev. */
export function groupsAtLevel(mesh: MedMesh, level: number): string[] {
  const families = new Set<number>();
  if (level === 1) {
    mesh.nodeFam.forEach((f) => families.add(f));
  } else {
    for (const block of mesh.blocks) {
      if (block.dim === mesh.meshDim + level) {
        block.fam.forEach((f) => families.add(f));
      }
    }
  }
  const names = new Set<string>();
  for (const f of families) {
    for (const name of mesh.groupsOfFamily.get(f) ?? []) {
      names.add(name);
    }
  }
  return [...names].sort();
}

/** Families that carry a group name. */
function familiesOf(mesh: MedMesh, name: string): Set<number> {
  const out = new Set<number>();
  for (const [fam, names] of mesh.groupsOfFamily) {
    if (names.includes(name)) {
      out.add(fam);
    }
  }
  return out;
}

/**
 * Writes the .obj of the mesh through `write`, in chunks of about 1 MB, so a large mesh
 * never sits in memory as one string.
 */
export function writeObj(mesh: MedMesh, write: (chunk: string) => void): void {
  const { meshDim, nNodes, coords } = mesh;
  const nElements = mesh.blocks.reduce((sum, b) => sum + b.count, 0);

  let buffer = '';
  const line = (text: string) => {
    buffer += text + '\n';
    if (buffer.length > 1 << 20) {
      write(buffer);
      buffer = '';
    }
  };
  let faces: number[][];
  let shells: number[][] = [];
  let lineCells: number[][] = [];
  // Levels drawn as faces (`g` groups) and as lines (`eg` groups), null when none.
  const surfaceLevel = meshDim === 3 ? -1 : meshDim === 2 ? 0 : null;
  const edgeLevel = meshDim === 3 ? -2 : meshDim === 2 ? -1 : meshDim === 1 ? 0 : null;

  const corners = ([b, i]: [CellBlock, number]) => Array.from(cellCorners(b, i));
  const index = new FamilyIndex(mesh);
  if (meshDim === 3) {
    faces = skin(mesh, cellsAt(mesh, 3));
    // Shells, minus those coinciding with a skin face (or with another shell).
    const seen = new FaceSet();
    faces.forEach((f) => seen.add(f));
    shells = [...cellsAt(mesh, 2)].map(corners).filter((f) => seen.add(f));
  } else if (meshDim === 2) {
    faces = [...cellsAt(mesh, 2)].map(corners);
  } else {
    faces = [];
  }
  if (edgeLevel !== null) {
    lineCells = [...cellsAt(mesh, meshDim + edgeLevel)].map(corners);
  }

  // Nodes used by any cell or by a node group; renumbered from 1 in file order.
  const keep = new Uint8Array(nNodes);
  for (const block of mesh.blocks) {
    block.conn.forEach((n) => (keep[n] = 1));
  }
  const nodeGroups = groupsAtLevel(mesh, 1);
  const inNodeGroup = new Set<number>();
  nodeGroups.forEach((g) => familiesOf(mesh, g).forEach((f) => inNodeGroup.add(f)));
  index.nodesOf(inNodeGroup).forEach((n) => (keep[n] = 1));
  const objId = new Int32Array(nNodes);
  let next = 0;
  for (let n = 0; n < nNodes; n++) {
    if (keep[n]) {
      objId[n] = ++next;
    }
  }
  const ids = (f: ArrayLike<number>) => Array.from(f, (n) => objId[n]).join(' ');

  line(`# med2obj-version: ${MED2OBJ_VERSION}`);
  line(`# elements: ${nElements}`);
  line(`# nodes: ${nNodes}`);
  for (let n = 0; n < nNodes; n++) {
    if (keep[n]) {
      line(`v ${coords[n * 3]} ${coords[n * 3 + 1]} ${coords[n * 3 + 2]}`);
    }
  }
  for (const f of faces) {
    line(`f ${ids(f)}`);
  }
  for (const f of shells) {
    line(`f ${ids(f)}`);
  }
  // Beams belong to the object itself, before any `eg` group.
  for (const l of lineCells) {
    line(`l ${ids(l)}`);
  }

  if (meshDim === 3) {
    for (const name of groupsAtLevel(mesh, 0)) {
      const fams = familiesOf(mesh, name);
      line(`vg ${name}`);
      for (const f of skin(mesh, index.cellsOf(3, fams))) {
        line(`f ${ids(f)}`);
      }
    }
  }
  if (surfaceLevel !== null) {
    for (const name of groupsAtLevel(mesh, surfaceLevel)) {
      const fams = familiesOf(mesh, name);
      line(`g ${name}`);
      for (const cell of index.cellsOf(meshDim + surfaceLevel, fams)) {
        line(`f ${ids(corners(cell))}`);
      }
    }
  }
  if (edgeLevel !== null) {
    for (const name of groupsAtLevel(mesh, edgeLevel)) {
      const fams = familiesOf(mesh, name);
      line(`eg ${name}`);
      for (const cell of index.cellsOf(meshDim + edgeLevel, fams)) {
        line(`l ${ids(corners(cell))}`);
      }
    }
  }
  for (const name of nodeGroups) {
    const fams = familiesOf(mesh, name);
    line(`ng ${name}`);
    for (const n of index.nodesOf(fams)) {
      line(`p ${objId[n]}`);
    }
  }
  write(buffer);
}

/** The .obj of the mesh as one string (tests, small meshes). */
export function meshToObj(mesh: MedMesh): string {
  const chunks: string[] = [];
  writeObj(mesh, (chunk) => chunks.push(chunk));
  return chunks.join('');
}

/** Writes the .obj of the mesh to a file. */
export function writeObjFile(mesh: MedMesh, file: string): void {
  const fd = fs.openSync(file, 'w');
  try {
    writeObj(mesh, (chunk) => fs.writeSync(fd, chunk));
  } finally {
    fs.closeSync(fd);
  }
}

/** Group names by kind, for the study generator (same payload as mesh_groups.py). */
export interface MeshGroupsPayload {
  version: number;
  meshName: string;
  meshDimension: number;
  groups: { volumes: string[]; surfaces: string[]; edges: string[]; nodes: string[] };
}

export function meshGroups(mesh: MedMesh): MeshGroupsPayload {
  const d = mesh.meshDim;
  const at = (level: number | null) => (level === null ? [] : groupsAtLevel(mesh, level));
  return {
    version: 1,
    meshName: mesh.name,
    meshDimension: d,
    groups: {
      volumes: at(d === 3 ? 0 : null),
      surfaces: at(d === 3 ? -1 : d === 2 ? 0 : null),
      edges: at(d === 3 ? -2 : d === 2 ? -1 : 0),
      nodes: at(1),
    },
  };
}
