import React from 'react';
import { Dimensions } from 'react-native';
import { getClosestBreakpoint } from '../theme/tools';

type Breakpoints = Record<string, number>;

type WidthListener = (width: number) => void;

type DimensionsChangeEvent = {
  window?: {
    width?: number;
  };
};

/**
 * Shared window-width subscription for breakpoint aware hooks.
 *
 * Every consumer (for example a long list of cards using
 * `useBreakpointValue`) subscribes to this store instead of attaching its own
 * `Dimensions.addEventListener('change', ...)` listener. The underlying
 * Dimensions listener is attached once while at least one consumer is mounted
 * and removed again when the last consumer unmounts.
 */
const widthListeners = new Set<WidthListener>();
let dimensionsChangeHandler:
  | ((event: DimensionsChangeEvent) => void)
  | null = null;

function getCurrentWindowWidth(): number {
  try {
    const width = Dimensions.get('window')?.width;
    return typeof width === 'number' ? width : 0;
  } catch {
    // Dimensions are not available (e.g. SSR); fall back to the base width.
    return 0;
  }
}

function handleDimensionsChange(event: DimensionsChangeEvent) {
  const width = event?.window?.width;
  if (typeof width !== 'number') {
    return;
  }

  widthListeners.forEach((listener) => {
    listener(width);
  });
}

function ensureDimensionsSubscription() {
  if (dimensionsChangeHandler) {
    return;
  }
  dimensionsChangeHandler = handleDimensionsChange;
  Dimensions.addEventListener('change', dimensionsChangeHandler);
}

function removeDimensionsSubscriptionIfIdle() {
  if (widthListeners.size === 0 && dimensionsChangeHandler) {
    Dimensions.removeEventListener('change', dimensionsChangeHandler);
    dimensionsChangeHandler = null;
  }
}

/**
 * Subscribes a listener to window width changes. The returned unsubscribe
 * function tears down the shared Dimensions listener when no listeners remain.
 */
export function subscribeToWindowWidth(listener: WidthListener): () => void {
  widthListeners.add(listener);
  ensureDimensionsSubscription();

  return () => {
    widthListeners.delete(listener);
    removeDimensionsSubscriptionIfIdle();
  };
}

/**
 * Returns the index of the breakpoint that matches the current window width.
 *
 * The returned index only changes when the width actually crosses a
 * breakpoint boundary. Resizing within the same breakpoint band keeps the same
 * state value, so React bails out and consumers do not re-render. All calls
 * share a single underlying Dimensions change listener.
 */
export function useBreakpointIndex(breakpoints: Breakpoints): number {
  const [breakpointIndex, setBreakpointIndex] = React.useState(() =>
    getClosestBreakpoint(breakpoints, getCurrentWindowWidth())
  );

  const breakpointsRef = React.useRef(breakpoints);
  breakpointsRef.current = breakpoints;
  const appliedBreakpointIndexRef = React.useRef(breakpointIndex);

  const applyBreakpointIndex = React.useCallback(
    (nextBreakpointIndex: number) => {
      // Never dispatch a state update while the breakpoint band is unchanged;
      // this keeps every consumer from re-rendering on pixel-sized drags.
      if (nextBreakpointIndex !== appliedBreakpointIndexRef.current) {
        appliedBreakpointIndexRef.current = nextBreakpointIndex;
        setBreakpointIndex(nextBreakpointIndex);
      }
    },
    []
  );

  React.useEffect(() => {
    const updateBreakpointIndex = (width: number) => {
      const nextBreakpointIndex = getClosestBreakpoint(
        breakpointsRef.current,
        width
      );
      applyBreakpointIndex(nextBreakpointIndex);
    };

    // Catch updates that happened between the initial render and subscribing,
    // mirroring the catch-up check in React Native's useWindowDimensions.
    updateBreakpointIndex(getCurrentWindowWidth());

    return subscribeToWindowWidth(updateBreakpointIndex);
  }, [breakpoints, applyBreakpointIndex]);

  return breakpointIndex;
}
