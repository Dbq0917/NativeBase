import React from 'react';

/**
 * Imperative handle each `SwipeableRow` registers with its group.
 * The group only ever keeps a reference to the single currently open row,
 * so closing the previous row is O(1) regardless of group size.
 */
export interface SwipeableRowController {
  readonly id: string;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

export interface SwipeableGroupRegistry {
  register: (controller: SwipeableRowController) => () => void;
  requestOpen: (controller: SwipeableRowController) => void;
  notifyClosed: (controller: SwipeableRowController) => void;
}

export interface SwipeableGroupContextValue {
  registry: SwipeableGroupRegistry;
}

export const SwipeableGroupContext = React.createContext<SwipeableGroupContextValue | null>(
  null
);

export function useSwipeableGroup(): SwipeableGroupContextValue | null {
  return React.useContext(SwipeableGroupContext);
}

/**
 * Builds the exclusive-open registry for one group.
 *
 * Opening a row invokes `close()` on the previously active controller only;
 * the registry never iterates over registered rows.
 */
export function createSwipeableGroupRegistry(
  onActiveChange?: (activeId: string | null) => void
): SwipeableGroupRegistry {
  let activeController: SwipeableRowController | null = null;

  const emitActiveChange = () => {
    onActiveChange?.(activeController ? activeController.id : null);
  };

  return {
    register(controller) {
      return () => {
        if (activeController === controller) {
          activeController = null;
          emitActiveChange();
        }
      };
    },
    requestOpen(controller) {
      const previous = activeController;
      // Point at the new row first so the evicted row's own close callback
      // does not touch registry state. Only the previous controller is
      // invoked: no scan over the registered rows.
      activeController = controller;
      if (previous !== null && previous !== controller) {
        previous.close();
      }
      emitActiveChange();
    },
    notifyClosed(controller) {
      if (activeController === controller) {
        activeController = null;
        emitActiveChange();
      }
    },
  };
}
