import { readMeshGroups } from './med/medClient';

export interface MeshGroups {
  volumes: string[];
  surfaces: string[];
  edges: string[];
  nodes: string[];
}

export interface MeshGroupsResult {
  version: number;
  meshName: string;
  meshDimension: number;
  groups: MeshGroups;
}

/** Group names of a .med file by kind, read in a worker thread (src/med/). */
export function extractMeshGroups(medFilePath: string): Promise<MeshGroupsResult> {
  return readMeshGroups(medFilePath);
}

/**
 * Flattens all group kinds into a single deduplicated, sorted list — used when
 * we just need any group name regardless of topology.
 */
export function allGroupNames(groups: MeshGroups): string[] {
  return [
    ...new Set([...groups.volumes, ...groups.surfaces, ...groups.edges, ...groups.nodes]),
  ].sort((a, b) => a.localeCompare(b));
}
