import * as NativeBase from '../../../../index';

describe('Swipeable public exports', () => {
  it('exports the component family and theme tokens from the library root', () => {
    expect(NativeBase.SwipeableRow).toBeTruthy();
    expect(NativeBase.Swipeable).toBe(NativeBase.SwipeableRow);
    expect(NativeBase.SwipeableGroup).toEqual(expect.any(Function));
    expect(NativeBase.SwipeableAction).toBeTruthy();
    expect(NativeBase.createSwipeableGroupRegistry).toEqual(
      expect.any(Function)
    );
    expect(NativeBase.useSwipeableGroup).toEqual(expect.any(Function));
    expect(NativeBase.theme.components.SwipeableRow).toBeTruthy();
    expect(NativeBase.theme.components.SwipeableAction).toBeTruthy();
  });
});
