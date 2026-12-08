import React, { useMemo, useRef } from 'react';
import { SwipeableGroupContext, createSwipeableGroupRegistry } from './Context';
import type { ISwipeableGroupProps } from './types';

/**
 * Groups `SwipeableRow` instances so that at most one row exposes its
 * action area at a time. Opening a row closes the previously open row via
 * a direct controller call (O(1), independent of the group size).
 *
 * Works together with a vertical `FlatList` / `ScrollView`: the group only
 * coordinates open state and never participates in touch arbitration.
 */
export function SwipeableGroup({
  children,
  onOpenChange,
}: ISwipeableGroupProps) {
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  const registry = useMemo(
    () =>
      createSwipeableGroupRegistry((activeId) => {
        onOpenChangeRef.current?.(activeId);
      }),
    []
  );

  const contextValue = useMemo(() => ({ registry }), [registry]);

  return (
    <SwipeableGroupContext.Provider value={contextValue}>
      {children}
    </SwipeableGroupContext.Provider>
  );
}

export default SwipeableGroup;
