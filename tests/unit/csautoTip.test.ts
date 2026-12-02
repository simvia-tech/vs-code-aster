import { describe, it, expect } from 'vitest';
import { shouldSuggestCsauto, type TipState } from '../../src/csautoTip';

const DAY = 24 * 3600 * 1000;
const base: TipState = {
  csautoInstalled: false,
  dismissed: false,
  shownCount: 0,
  lastShown: 0,
  distinctStudies: 3,
  now: 100 * DAY,
};

describe('shouldSuggestCsauto', () => {
  it('suggests once three different studies have been run', () => {
    expect(shouldSuggestCsauto(base)).toBe(true);
    expect(shouldSuggestCsauto({ ...base, distinctStudies: 2 })).toBe(false);
  });

  it('never suggests when csauto is installed or after "Don\'t show again"', () => {
    expect(shouldSuggestCsauto({ ...base, csautoInstalled: true })).toBe(false);
    expect(shouldSuggestCsauto({ ...base, dismissed: true })).toBe(false);
  });

  it('waits 30 days between suggestions and stops after three', () => {
    expect(shouldSuggestCsauto({ ...base, shownCount: 1, lastShown: base.now - 29 * DAY })).toBe(
      false
    );
    expect(shouldSuggestCsauto({ ...base, shownCount: 1, lastShown: base.now - 30 * DAY })).toBe(
      true
    );
    expect(shouldSuggestCsauto({ ...base, shownCount: 3 })).toBe(false);
  });
});
