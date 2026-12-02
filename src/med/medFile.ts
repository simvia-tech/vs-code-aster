/**
 * Reads the first mesh of a MED file (MED 3 and 4: an HDF5 file) with h5wasm, in the
 * extension host: no Python, the same on every platform.
 *
 * Layout read here, as written by MED and medcoupling:
 *   /ENS_MAA/<mesh>/<time step>/NOE/COO   node coordinates, stored x..., y..., z...
 *   /ENS_MAA/<mesh>/<time step>/NOE/FAM   family of each node (optional)
 *   /ENS_MAA/<mesh>/<time step>/MAI/<T>/NOD  connectivity of type T, 1-based, stored
 *                                            node 1 of every cell, then node 2...
 *   /ENS_MAA/<mesh>/<time step>/MAI/<T>/FAM  family of each cell (optional)
 *   /FAS/<mesh>/{ELEME,NOEUD}/<family>/      family number (attribute NUM) and the
 *                                            names of its groups (GRO/NOM, 80 chars)
 */
import * as fs from 'fs';

// h5wasm ships as an ES module: loaded with import(), which esbuild bundles in.
type H5Wasm = typeof import('h5wasm/node', { with: { 'resolution-mode': 'import' } }).default;
let h5wasm: H5Wasm;

/** MED cell type: topological dimension, number of nodes, number of corner nodes. */
const CELL_TYPES: Record<string, { dim: number; nodes: number; corners: number }> = {
  PO1: { dim: 0, nodes: 1, corners: 1 },
  SE2: { dim: 1, nodes: 2, corners: 2 },
  SE3: { dim: 1, nodes: 3, corners: 2 },
  SE4: { dim: 1, nodes: 4, corners: 2 },
  TR3: { dim: 2, nodes: 3, corners: 3 },
  TR6: { dim: 2, nodes: 6, corners: 3 },
  TR7: { dim: 2, nodes: 7, corners: 3 },
  QU4: { dim: 2, nodes: 4, corners: 4 },
  QU8: { dim: 2, nodes: 8, corners: 4 },
  QU9: { dim: 2, nodes: 9, corners: 4 },
  TE4: { dim: 3, nodes: 4, corners: 4 },
  T10: { dim: 3, nodes: 10, corners: 4 },
  PY5: { dim: 3, nodes: 5, corners: 5 },
  P13: { dim: 3, nodes: 13, corners: 5 },
  PE6: { dim: 3, nodes: 6, corners: 6 },
  P15: { dim: 3, nodes: 15, corners: 6 },
  P18: { dim: 3, nodes: 18, corners: 6 },
  HE8: { dim: 3, nodes: 8, corners: 8 },
  H20: { dim: 3, nodes: 20, corners: 8 },
  H27: { dim: 3, nodes: 27, corners: 8 },
};

/** Cells of one type. `conn` holds 0-based node ids, cell after cell. */
export interface CellBlock {
  type: string;
  dim: number;
  nodesPerCell: number;
  corners: number;
  count: number;
  conn: Int32Array;
  fam: Int32Array;
}

export interface MedMesh {
  name: string;
  /** Largest dimension among the cells: 3, 2, 1 (or 0). */
  meshDim: number;
  nNodes: number;
  /** x, y, z of each node (z = 0 for a 2D space). */
  coords: Float64Array;
  /** Family of each node (0: none). */
  nodeFam: Int32Array;
  blocks: CellBlock[];
  /** Family number -> names of its groups. */
  groupsOfFamily: Map<number, string[]>;
}

let ready: Promise<unknown> | undefined;

type H5Group = InstanceType<H5Wasm['Group']>;
type H5Dataset = InstanceType<H5Wasm['Dataset']>;

function toInt32(values: unknown): Int32Array {
  if (values instanceof Int32Array) {
    return values;
  }
  if (values instanceof BigInt64Array) {
    const out = new Int32Array(values.length);
    for (let i = 0; i < values.length; i++) {
      out[i] = Number(values[i]);
    }
    return out;
  }
  if (ArrayBuffer.isView(values)) {
    return Int32Array.from(values as unknown as ArrayLike<number>);
  }
  throw new Error('unexpected integer dataset');
}

function child(group: H5Group, key: string): H5Group | H5Dataset | null {
  return group.keys().includes(key) ? (group.get(key) as H5Group | H5Dataset) : null;
}

function group(parent: H5Group, key: string): H5Group | null {
  const g = child(parent, key);
  return g instanceof h5wasm.Group ? g : null;
}

function dataset(parent: H5Group, key: string): H5Dataset | null {
  const d = child(parent, key);
  return d instanceof h5wasm.Dataset ? d : null;
}

function attr(item: H5Group | H5Dataset, name: string): number | undefined {
  const a = item.attrs[name];
  if (!a) {
    return undefined;
  }
  const v = a.value;
  return typeof v === 'bigint' ? Number(v) : typeof v === 'number' ? v : undefined;
}

/** MED names are fixed-width (80 bytes, UTF-8), padded with spaces or NUL. */
function decodeNames(value: unknown): string[] {
  const rows = Array.isArray(value) ? value : [value];
  return rows
    .map((row) => {
      const codes = Array.from(row as ArrayLike<number>, (c) => (c < 0 ? c + 256 : c));
      return Buffer.from(codes)
        .toString('utf8')
        .replace(/[\0 ]+$/, '');
    })
    .filter((name) => name.length > 0);
}

function readFamilies(fas: H5Group | null, out: Map<number, string[]>) {
  if (!fas) {
    return;
  }
  for (const key of fas.keys()) {
    const fam = group(fas, key);
    if (!fam) {
      continue;
    }
    const num = attr(fam, 'NUM');
    const gro = group(fam, 'GRO');
    const nom = gro ? dataset(gro, 'NOM') : null;
    if (num !== undefined && nom) {
      out.set(num, decodeNames(nom.value));
    }
  }
}

/** Loads h5wasm and its WebAssembly module once. */
function h5ready(): Promise<unknown> {
  ready ??= import('h5wasm/node').then((module) => {
    h5wasm = module.default;
    return h5wasm.ready;
  });
  return ready;
}

const HDF5_SIGNATURE = Buffer.from([0x89, 0x48, 0x44, 0x46, 0x0d, 0x0a, 0x1a, 0x0a]);

/** HDF5 files start with a signature, at 0 or after a user block of 512, 1024... bytes. */
function isHdf5(path: string): boolean {
  const fd = fs.openSync(path, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const head = Buffer.alloc(8);
    for (let offset = 0; offset + 8 <= size; offset = offset ? offset * 2 : 512) {
      fs.readSync(fd, head, 0, 8, offset);
      if (head.equals(HDF5_SIGNATURE)) {
        return true;
      }
    }
    return false;
  } finally {
    fs.closeSync(fd);
  }
}

export async function readMedFile(path: string): Promise<MedMesh> {
  if (!isHdf5(path)) {
    throw new Error(`${path} could not be read as an HDF5/MED file (no HDF5 signature)`);
  }
  await h5ready();
  let file: InstanceType<H5Wasm['File']>;
  try {
    file = new h5wasm.File(path, 'r');
  } catch (err) {
    throw new Error(`${path} could not be read as an HDF5/MED file (${(err as Error).message})`);
  }
  try {
    const meshes = group(file, 'ENS_MAA');
    const name = meshes?.keys()[0];
    const meshGroup = name ? group(meshes, name) : null;
    if (!name || !meshGroup) {
      throw new Error('no mesh found in the file (ENS_MAA is missing or empty)');
    }
    // A mesh that does not change over time has a single time step.
    const stepKey = meshGroup.keys().find((k) => group(meshGroup, k));
    const step = stepKey ? group(meshGroup, stepKey) : null;
    const noe = step ? group(step, 'NOE') : null;
    const coo = noe ? dataset(noe, 'COO') : null;
    if (!step || !noe || !coo) {
      throw new Error(`mesh "${name}" has no node coordinates`);
    }

    const raw = coo.value as Float64Array;
    const nNodes = attr(coo, 'NBR') ?? raw.length / (attr(meshGroup, 'ESP') ?? 3);
    const space = Math.round(raw.length / nNodes);
    const coords = new Float64Array(nNodes * 3);
    for (let c = 0; c < Math.min(space, 3); c++) {
      for (let i = 0; i < nNodes; i++) {
        coords[i * 3 + c] = raw[c * nNodes + i];
      }
    }
    const famDs = dataset(noe, 'FAM');
    const nodeFam = famDs ? toInt32(famDs.value) : new Int32Array(nNodes);

    const blocks: CellBlock[] = [];
    const mai = group(step, 'MAI');
    for (const type of mai ? mai.keys() : []) {
      const info = CELL_TYPES[type];
      const block = group(mai!, type);
      const nod = block ? dataset(block, 'NOD') : null;
      if (!block || !nod) {
        continue;
      }
      if (!info) {
        throw new Error(`element type ${type} is not supported by the viewer yet`);
      }
      const stored = toInt32(nod.value);
      const count = stored.length / info.nodes;
      const conn = new Int32Array(stored.length);
      for (let k = 0; k < info.nodes; k++) {
        for (let i = 0; i < count; i++) {
          conn[i * info.nodes + k] = stored[k * count + i] - 1;
        }
      }
      const cellFam = dataset(block, 'FAM');
      blocks.push({
        type,
        dim: info.dim,
        nodesPerCell: info.nodes,
        corners: info.corners,
        count,
        conn,
        fam: cellFam ? toInt32(cellFam.value) : new Int32Array(count),
      });
    }

    const groupsOfFamily = new Map<number, string[]>();
    const fas = group(file, 'FAS');
    const meshFas = fas ? group(fas, name) : null;
    readFamilies(meshFas ? group(meshFas, 'ELEME') : null, groupsOfFamily);
    readFamilies(meshFas ? group(meshFas, 'NOEUD') : null, groupsOfFamily);

    const meshDim = blocks.reduce((max, b) => Math.max(max, b.dim), 0);
    return { name, meshDim, nNodes, coords, nodeFam, blocks, groupsOfFamily };
  } finally {
    file.close();
  }
}
