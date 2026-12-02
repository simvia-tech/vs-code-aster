/**
 * ↑/↓ browse the sidebar's groups one at a time (issue #54): after a group is clicked,
 * the arrow keys turn it off and highlight the previous or next one, in the order the
 * sidebar shows them (sorting, search and filters included).
 */
import { get, writable } from 'svelte/store';
import { VisibilityManager } from '../commands/VisibilityManager';
import { settings } from '../state';

/** Key (`object::group::kind`) of the group last clicked or reached with the keys. */
export const currentGroup = writable<string | null>(null);

/** The group after (`step` 1) or before (`step` -1) `current`, or null at either end. */
export function nextGroupKey(order: string[], current: string | null, step: 1 | -1): string | null {
  if (current === null) {
    return null;
  }
  const index = order.indexOf(current);
  if (index < 0) {
    return null;
  }
  return order[index + step] ?? null;
}

/** Window keydown handler. */
export function onGroupArrowKey(e: KeyboardEvent): void {
  if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !get(settings).groupArrowKeys) {
    return;
  }
  // Leave the keys to text fields (group search) and to other modified shortcuts.
  const target = e.target as HTMLElement | null;
  if (
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    target?.closest('input, textarea, select, [contenteditable="true"]')
  ) {
    return;
  }
  const buttons = Array.from(document.querySelectorAll<HTMLElement>('[data-group-key]'));
  const order = buttons.map((b) => b.dataset.groupKey!);
  const current = get(currentGroup);
  const next = nextGroupKey(order, current, e.key === 'ArrowDown' ? 1 : -1);
  if (!next) {
    return;
  }
  e.preventDefault();
  VisibilityManager.Instance.setVisibility(current!, false);
  VisibilityManager.Instance.setVisibility(next, true);
  currentGroup.set(next);
  const button = buttons[order.indexOf(next)];
  button.scrollIntoView({ block: 'nearest' });
  button.focus({ preventScroll: true });
}
