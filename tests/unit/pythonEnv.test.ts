import { describe, it, expect } from 'vitest';
import { isSupportedPython, MIN_PYTHON } from '../../src/PythonEnv';

describe('isSupportedPython', () => {
  it('accepts 3.10 and later, including 3.14 and future majors', () => {
    expect(MIN_PYTHON).toEqual([3, 10]);
    for (const v of [
      [3, 10],
      [3, 13],
      [3, 14],
      [3, 15],
      [4, 0],
    ] as [number, number][]) {
      expect(isSupportedPython(v)).toBe(true);
    }
  });

  it('rejects older versions and interpreters that did not run', () => {
    expect(isSupportedPython([3, 9])).toBe(false);
    expect(isSupportedPython([2, 7])).toBe(false);
    expect(isSupportedPython(null)).toBe(false);
  });
});
