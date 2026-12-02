import { writable } from 'svelte/store';
import { tweened } from 'svelte/motion';
import { cubicOut } from 'svelte/easing';

export type GroupKind = 'face' | 'node' | 'volume' | 'edge';

export type GroupHierarchy = Record<
  string,
  {
    faces: string[];
    nodes: string[];
    volumes: string[];
    edges: string[];
    mixed: { name: string; kind: GroupKind }[];
    color?: number[];
  }
>;
export type HighlightedGroups = Map<string, number[]>;
export type HiddenObjects = Set<string>;

export type EdgeMode = 'gradual' | 'threshold' | 'show' | 'hide';
export type SidebarSort = 'natural' | 'size';

export interface Settings {
  hiddenObjectOpacity: number;
  edgeMode: EdgeMode;
  edgeThresholdMultiplier: number;
  edgeGroupThickness: number;
  edgeGroupDepthOffset: boolean;
  nodeGroupSize: number;
  sidebarSort: SidebarSort;
  groupByKind: boolean;
  /** ↑/↓ move the highlight to the previous/next group of the sidebar (issue #54). */
  groupArrowKeys: boolean;
  groupTransparency: number;
  showOrientationWidget: boolean;
  /** Rendered frames per second, under the element counter. */
  showFps: boolean;
  showBoundingBox: boolean;
  showWireframe: boolean;
  dreamBackground: boolean;
  autoRotate: boolean;
  autoRotateSpeed: number;
  autoRotateReverse: boolean;
}

export const groupHierarchy = writable<GroupHierarchy>({});
export const highlightedGroups = writable<HighlightedGroups>(new Map());
export const hiddenObjects = writable<HiddenObjects>(new Set());
export const zoomRatio = writable<number>(1);
export const isAtDefaultZoom = writable<boolean>(true);
export const settings = writable<Settings>({
  hiddenObjectOpacity: 0,
  edgeMode: 'threshold',
  edgeThresholdMultiplier: 1,
  edgeGroupThickness: 3,
  edgeGroupDepthOffset: true,
  nodeGroupSize: 1,
  sidebarSort: 'natural',
  groupByKind: true,
  groupArrowKeys: true,
  groupTransparency: 0.2,
  showOrientationWidget: true,
  showFps: false,
  showBoundingBox: false,
  showWireframe: false,
  dreamBackground: false,
  autoRotate: false,
  autoRotateSpeed: 15,
  autoRotateReverse: false,
});

export const openToolbarPopover = writable<string | null>(null);

export const sessionShowBoundingBox = writable<boolean>(false);
export const sessionShowWireframe = writable<boolean>(false);
export const sessionAutoRotate = writable<boolean>(false);
export const autoRotateSessionSpeed = writable<number>(15);
export const autoRotateSessionReverse = writable<boolean>(false);

// Map<objectKey, Set<groupName>> — groups NOT shown in sidebar (hidden)
export const sidebarHiddenGroups = writable<Map<string, Set<string>>>(new Map());

// Search term used to highlight & scroll to matching group names in the
// sidebar list and the groups popup.
export const groupSearchTerm = writable<string>('');

/** Case-insensitive substring match of a group name against the search term. */
export function groupNameMatches(name: string, term: string): boolean {
  const t = term.trim().toLowerCase();
  return t.length > 0 && name.toLowerCase().includes(t);
}

export const loadingProgress = tweened<number>(0, { duration: 300, easing: cubicOut });
export const loadingMessage = writable<string>('');
export const errorMessage = writable<string>('');

export type BoundingBoxDimensions = { x: number; y: number; z: number } | null;
export const boundingBoxDimensions = writable<BoundingBoxDimensions>(null);

// Total FEA element/node counts of the loaded mesh (summed across objects).
export type MeshStats = { elements: number; nodes: number } | null;
export const meshStats = writable<MeshStats>(null);
