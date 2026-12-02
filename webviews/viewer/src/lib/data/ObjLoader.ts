export interface ObjLoaderResult {
  vertices: { x: number; y: number; z: number }[];
  cells: number[][];
  cellIndexToGroup: number[];
  nodes: number[];
  nodeIndexToGroup: number[];
  edges: number[][];
  edgeIndexToGroup: number[];
  /** Skin (file) group each edge belongs to; needed for edges outside any `eg` group. */
  edgeFileGroup: string[];
  faceGroups: string[];
  nodeGroups: string[];
  volumeGroups: string[];
  edgeGroups: string[];
  groupHierarchy: Record<
    string,
    { faces: string[]; nodes: string[]; volumes: string[]; edges: string[] }
  >;
  meshStats: { elements: number; nodes: number };
}

const YIELD_EVERY_LINES = 5_000;

export class ObjLoader {
  static async loadFiles(
    fileContexts: string[],
    fileNames: string[],
    onProgress: (progress: number) => void,
    onMessage: (message: string) => void,
    onDebug?: (text: string) => void
  ): Promise<ObjLoaderResult> {
    const vertices: { x: number; y: number; z: number }[] = [];
    const cells: number[][] = [];
    const cellIndexToGroup: number[] = [];
    const nodes: number[] = [];
    const nodeIndexToGroup: number[] = [];
    const edges: number[][] = [];
    const edgeIndexToGroup: number[] = [];
    const edgeFileGroup: string[] = [];
    const faceGroups: string[] = [];
    const nodeGroups: string[] = [];
    const volumeGroups: string[] = [];
    const edgeGroups: string[] = [];
    const groupHierarchy: Record<
      string,
      { faces: string[]; nodes: string[]; volumes: string[]; edges: string[] }
    > = {};

    let nbVertices = 0;
    let groupId = -1;
    let nodeGroupId = -1;
    let edgeGroupId = -1;

    // True FEA counts, parsed from the `# elements:` / `# nodes:` headers that
    // the MED converter (src/med/meshToObj.ts) writes. Summed across all loaded files.
    let totalElements = 0;
    let totalNodes = 0;

    const yield_ = () => new Promise<void>((r) => setTimeout(r, 0));

    for (let i = 0; i < fileContexts.length; i++) {
      try {
        groupId++;
        const skinName = 'all_' + fileNames[i];

        groupHierarchy[skinName] = { faces: [], nodes: [], volumes: [], edges: [] };
        faceGroups.push(skinName);
        nbVertices = vertices.length;

        onMessage(`Parsing ${fileNames[i]}...`);
        const lines = fileContexts[i].split('\n').map((l) => l.replace('\r', ''));
        const totalLines = lines.length;

        for (let lineIdx = 0; lineIdx < totalLines; lineIdx++) {
          if (lineIdx % YIELD_EVERY_LINES === 0 && lineIdx > 0) {
            const fileProgress = (i + lineIdx / totalLines) / fileContexts.length;
            onProgress(fileProgress * 0.9);
            await yield_();
          }

          const line = lines[lineIdx];
          if (line.startsWith('#')) {
            const elementsMatch = line.match(/^#\s*elements:\s*(\d+)/);
            if (elementsMatch) {
              totalElements += Number.parseInt(elementsMatch[1], 10);
            } else {
              const nodesMatch = line.match(/^#\s*nodes:\s*(\d+)/);
              if (nodesMatch) {
                totalNodes += Number.parseInt(nodesMatch[1], 10);
              }
            }
            continue;
          }
          const ss = line.split(' ').filter((p) => p.length !== 0);
          if (ss.length === 0) {
            continue;
          }

          switch (ss[0]) {
            case 'v':
              vertices.push({
                x: Number.parseFloat(ss[1]),
                y: Number.parseFloat(ss[2]),
                z: Number.parseFloat(ss[3]),
              });
              break;

            case 'f': {
              const faceIndices = ss.slice(1).map((p) => Number.parseInt(p) - 1 + nbVertices);
              cells.push(faceIndices);
              cellIndexToGroup.push(groupId);
              break;
            }

            case 'g': {
              groupId++;
              const faceGroupName = ss[1] || `group${groupId}`;
              faceGroups.push(`${skinName}::${faceGroupName}::face`);
              groupHierarchy[skinName].faces.push(faceGroupName);
              break;
            }

            case 'vg': {
              groupId++;
              const volumeGroupName = ss[1] || `volume${groupId}`;
              const key = `${skinName}::${volumeGroupName}::volume`;
              faceGroups.push(key);
              volumeGroups.push(key);
              groupHierarchy[skinName].volumes.push(volumeGroupName);
              break;
            }

            case 'ng': {
              nodeGroupId++;
              const nodeGroupName = ss[1] || `nodeGroup${nodeGroupId}`;
              nodeGroups.push(`${skinName}::${nodeGroupName}::node`);
              groupHierarchy[skinName].nodes.push(nodeGroupName);
              break;
            }

            case 'eg': {
              edgeGroupId++;
              const edgeGroupName = ss[1] || `edgeGroup${edgeGroupId}`;
              edgeGroups.push(`${skinName}::${edgeGroupName}::edge`);
              groupHierarchy[skinName].edges.push(edgeGroupName);
              break;
            }

            case 'l': {
              const lineIndices = ss.slice(1).map((p) => Number.parseInt(p) - 1 + nbVertices);
              edges.push(lineIndices);
              edgeIndexToGroup.push(edgeGroupId);
              edgeFileGroup.push(skinName);
              break;
            }

            case 'p': {
              const nodeIndex = parseInt(ss[1]);
              nodes.push(nodeIndex - 1 + nbVertices);
              nodeIndexToGroup.push(nodeGroupId);
              break;
            }
          }
        }

        onProgress(((i + 1) / fileContexts.length) * 0.9);
        await yield_();
      } catch (fileError: any) {
        onDebug?.(`ERROR: ${fileError.message}`);
        throw fileError;
      }
    }

    onDebug?.(
      `TOTAL: ${vertices.length} vertices, ${cells.length} cells, ${nodes.length} nodes, ${edges.length} edges`
    );

    return {
      vertices,
      cells,
      cellIndexToGroup,
      nodes,
      nodeIndexToGroup,
      edges,
      edgeIndexToGroup,
      edgeFileGroup,
      faceGroups,
      nodeGroups,
      volumeGroups,
      edgeGroups,
      groupHierarchy,
      meshStats: { elements: totalElements, nodes: totalNodes },
    };
  }
}
