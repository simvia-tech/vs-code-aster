import { describe, it, expect } from 'vitest';
import { nextGroupKey } from './groupArrowKeys';

const ORDER = ['m::A::face', 'm::B::face', 'm::C::edge'];

describe('nextGroupKey', () => {
  it('moves down and up in sidebar order', () => {
    expect(nextGroupKey(ORDER, 'm::A::face', 1)).toBe('m::B::face');
    expect(nextGroupKey(ORDER, 'm::C::edge', -1)).toBe('m::B::face');
  });

  it('stops at both ends', () => {
    expect(nextGroupKey(ORDER, 'm::C::edge', 1)).toBeNull();
    expect(nextGroupKey(ORDER, 'm::A::face', -1)).toBeNull();
  });

  it('does nothing before a group was clicked, or when it left the list (filtered out)', () => {
    expect(nextGroupKey(ORDER, null, 1)).toBeNull();
    expect(nextGroupKey(ORDER, 'm::Z::node', 1)).toBeNull();
  });
});
