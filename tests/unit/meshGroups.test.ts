import { describe, it, expect } from 'vitest';
import { allGroupNames } from '../../src/MeshGroups';

describe('allGroupNames', () => {
  it('flattens, dedupes and sorts all group kinds', () => {
    const names = allGroupNames({
      volumes: ['SOLID'],
      surfaces: ['TOP', 'BOTTOM'],
      edges: [],
      nodes: ['SOLID'], // duplicate across kinds
    });
    expect(names).toEqual(['BOTTOM', 'SOLID', 'TOP']);
  });
});
