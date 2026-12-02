/**
 * Frame rate of the 3D view, for the optional counter (setting `showFps`). Counts the
 * renders of the vtk.js window: the view is only redrawn while it changes, so the rate
 * is null (idle) when nothing moves.
 */
import { writable } from 'svelte/store';
import { VtkApp } from '../core/VtkApp';

const SAMPLE_MS = 500;

/** Frames per second over the last half second, or null when no frame was drawn. */
export const frameRate = writable<number | null>(null);

export function framesPerSecond(frames: number, elapsedMs: number): number | null {
  return frames > 0 && elapsedMs > 0 ? Math.round((frames * 1000) / elapsedMs) : null;
}

/** Starts counting; returns the function that stops it. */
export function trackFrameRate(): () => void {
  const interactor = VtkApp.Instance.getRenderWindow().getInteractor();
  let frames = 0;
  let since = performance.now();
  const sub = interactor.onRenderEvent(() => frames++);
  const timer = setInterval(() => {
    const now = performance.now();
    frameRate.set(framesPerSecond(frames, now - since));
    frames = 0;
    since = now;
  }, SAMPLE_MS);
  return () => {
    clearInterval(timer);
    sub.unsubscribe();
    frameRate.set(null);
  };
}
