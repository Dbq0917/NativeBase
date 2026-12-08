import { I18nManager } from 'react-native';

/**
 * Minimum touch displacement (in dp) before the gesture axis is decided.
 * Horizontal tracking is allowed to lag by a frame or two while the axis is
 * being resolved; vertical moves are released to the outer scroll list at
 * once once the axis is known.
 */
export const SWIPE_SLOP = 8;

/** Reveal progress ratio at which a released row snaps open. */
export const OPEN_THRESHOLD_RATIO = 0.5;

/**
 * Fling velocity along the reveal axis in dp/ms (~400 dp/s). A flick past
 * this speed commits to the fling direction regardless of the midpoint.
 */
export const FLING_VELOCITY = 0.4;

/** Settle animation duration in ms. */
export const SETTLE_DURATION = 240;

/** Default width (dp) of a single action button when the theme does not set one. */
export const DEFAULT_ACTION_BUTTON_WIDTH = 76;

/** Default total width (dp) of the action area for two actions. */
export const DEFAULT_ACTION_WIDTH = 152;

export type GestureAxis = 'horizontal' | 'vertical';

export type SwipeCommit = 'open' | 'closed';

export type LayoutDirection = 'auto' | 'ltr' | 'rtl';

export interface GesturePoint {
  pageX: number;
  pageY: number;
  timestamp: number;
}

/**
 * Sign that maps screen-space horizontal delta to reveal progress.
 *
 * In LTR the actions sit on the trailing (right) edge and the content is
 * dragged left, so `screenDx * -1` grows the reveal progress. In RTL the
 * action edge is on the left and the content is dragged right.
 */
export function revealSign(isRtl: boolean): 1 | -1 {
  return isRtl ? 1 : -1;
}

export function resolveIsRtl(direction: LayoutDirection | undefined): boolean {
  if (direction === 'rtl') {
    return true;
  }
  if (direction === 'ltr') {
    return false;
  }
  return I18nManager.isRTL;
}

export function clamp(value: number, min: number, max: number): number {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

/**
 * Decide the dominant axis of a gesture once it leaves the touch slop.
 * Returns `null` while the movement is still within the slop. A vertical
 * decision is reported on the first qualifying move so the outer list can
 * claim the gesture without an extra frame of latency.
 */
export function decideAxis(
  deltaX: number,
  deltaY: number,
  slop: number = SWIPE_SLOP
): GestureAxis | null {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX < slop && absY < slop) {
    return null;
  }
  return absX >= absY ? 'horizontal' : 'vertical';
}

/**
 * Map a screen delta to clamped reveal progress (`0` closed,
 * `actionWidth` fully open).
 */
export function nextProgress(
  startProgress: number,
  screenDeltaX: number,
  isRtl: boolean,
  actionWidth: number
): number {
  const sign = revealSign(isRtl);
  return clamp(startProgress + sign * screenDeltaX, 0, actionWidth);
}

/** Translate the content for a given reveal progress. */
export function progressToTranslate(progress: number, isRtl: boolean): number {
  return revealSign(isRtl) * progress;
}

/**
 * Commit the gesture on release. A fast flick wins over the midpoint rule;
 * otherwise the row opens past half of the action width and closes before.
 */
export function resolveReleaseCommit(options: {
  progress: number;
  actionWidth: number;
  velocityProgress: number;
}): SwipeCommit {
  const { progress, actionWidth, velocityProgress } = options;
  if (velocityProgress >= FLING_VELOCITY) {
    return 'open';
  }
  if (velocityProgress <= -FLING_VELOCITY) {
    return 'closed';
  }
  return progress >= actionWidth * OPEN_THRESHOLD_RATIO ? 'open' : 'closed';
}

/**
 * Smoothed velocity in reveal-progress dp/ms. Kept allocation-free and
 * branch-light so the per-move work stays well under a millisecond.
 */
export function updateVelocity(
  previousVelocity: number,
  progress: number,
  previousProgress: number,
  timestamp: number,
  previousTimestamp: number
): number {
  const deltaTime = timestamp - previousTimestamp;
  if (deltaTime <= 0) {
    return previousVelocity;
  }
  const instantaneous = (progress - previousProgress) / deltaTime;
  return previousVelocity * 0.55 + instantaneous * 0.45;
}
