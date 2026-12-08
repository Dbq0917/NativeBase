import { createSwipeableGroupRegistry } from '../Context';
import type { SwipeableRowController } from '../Context';

function createController(
  id: string,
  close: jest.Mock
): SwipeableRowController {
  return {
    id,
    open: jest.fn(),
    close,
    toggle: jest.fn(),
  };
}

describe('SwipeableGroupRegistry', () => {
  it('closes only the previously active row when a new row opens', () => {
    const registry = createSwipeableGroupRegistry();
    const closes = [jest.fn(), jest.fn(), jest.fn()];
    const controllers = [
      createController('row-0', closes[0]),
      createController('row-1', closes[1]),
      createController('row-2', closes[2]),
    ];
    controllers.forEach((controller) => registry.register(controller));

    registry.requestOpen(controllers[0]);
    registry.requestOpen(controllers[1]);

    expect(closes[0]).toHaveBeenCalledTimes(1);
    expect(closes[1]).not.toHaveBeenCalled();
    expect(closes[2]).not.toHaveBeenCalled();

    registry.requestOpen(controllers[2]);
    expect(closes[1]).toHaveBeenCalledTimes(1);
    expect(closes[0]).toHaveBeenCalledTimes(1);
  });

  it('evicts the active controller in O(1) without scanning the group', () => {
    const registry = createSwipeableGroupRegistry();
    const size = 1000;
    const closeMocks = Array.from({ length: size }, () => jest.fn());
    const controllers = closeMocks.map((close, index) =>
      createController(`row-${index}`, close)
    );
    const unregisters = controllers.map((controller) =>
      registry.register(controller)
    );

    registry.requestOpen(controllers[0]);
    const start = Date.now();
    registry.requestOpen(controllers[size - 1]);
    const elapsed = Date.now() - start;

    expect(closeMocks[0]).toHaveBeenCalledTimes(1);
    expect(closeMocks[size - 1]).not.toHaveBeenCalled();
    // Every other registered row is untouched by the open transition.
    for (let index = 1; index < size - 1; index += 1) {
      expect(closeMocks[index]).not.toHaveBeenCalled();
    }
    expect(elapsed).toBeLessThan(100);

    unregisters[size - 1]();
  });

  it('clears the active reference when the open row closes or unmounts', () => {
    const onActiveChange = jest.fn();
    const registry = createSwipeableGroupRegistry(onActiveChange);
    const close = jest.fn();
    const controller = createController('row-0', close);
    const unregister = registry.register(controller);

    registry.requestOpen(controller);
    expect(onActiveChange.mock.calls.at(-1)).toEqual(['row-0']);

    registry.notifyClosed(controller);
    expect(onActiveChange.mock.calls.at(-1)).toEqual([null]);

    registry.requestOpen(controller);
    unregister();
    expect(onActiveChange.mock.calls.at(-1)).toEqual([null]);
  });
});
