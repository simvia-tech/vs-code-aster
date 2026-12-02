import { describe, it, expect, vi } from 'vitest';

vi.mock('../core/VtkApp', () => ({ VtkApp: { Instance: {} } }));
const { framesPerSecond } = await import('./frameRate');

describe('framesPerSecond', () => {
  it('converts a frame count over a period to frames per second', () => {
    expect(framesPerSecond(30, 500)).toBe(60);
    expect(framesPerSecond(72, 500)).toBe(144);
    expect(framesPerSecond(7, 480)).toBe(15);
  });

  it('is null when nothing was drawn (idle view)', () => {
    expect(framesPerSecond(0, 500)).toBeNull();
    expect(framesPerSecond(5, 0)).toBeNull();
  });
});
