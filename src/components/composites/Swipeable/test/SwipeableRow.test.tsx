import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { NativeBaseProvider } from '../../../../core/NativeBaseProvider';
import { extendTheme } from '../../../../core/extendTheme';
import { theme as defaultTheme } from '../../../../theme';
import SwipeableRow from '../SwipeableRow';
import SwipeableGroup from '../SwipeableGroup';
import { SwipeableAction as SwipeableActionTheme } from '../../../../theme/components/swipeable';
import type { ISwipeableAction } from '../types';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const deleteAction = (
  overrides: Partial<ISwipeableAction> = {}
): ISwipeableAction => ({
  key: 'delete',
  label: '删除',
  variant: 'destructive',
  ...overrides,
});

const markAction = (
  overrides: Partial<ISwipeableAction> = {}
): ISwipeableAction => ({
  key: 'mark',
  label: '标记',
  variant: 'mark',
  ...overrides,
});

function Provider({
  children,
  theme,
}: {
  children: React.ReactNode;
  theme?: any;
}) {
  return (
    <NativeBaseProvider initialWindowMetrics={metrics} theme={theme}>
      {children}
    </NativeBaseProvider>
  );
}

type Point = { x: number; y: number; t: number };

function touchEvent(point: Point) {
  return {
    nativeEvent: {
      pageX: point.x,
      pageY: point.y,
      timestamp: point.t,
      touches: [],
      changedTouches: [],
    },
  } as any;
}

/**
 * Drives the same responder contract the native responder system would:
 * start -> moveShouldSet (claim triggers grant) -> responderMove -> release.
 * Calling the handler props directly keeps the test deterministic.
 */
function driveGesture(content: any, points: Point[]): { claimed: boolean } {
  const handlers = content.props;
  let claimed = false;
  act(() => {
    handlers.onStartShouldSetResponder?.(touchEvent(points[0]));
    points.forEach((point, index) => {
      if (index === 0) {
        return;
      }
      const event = touchEvent(point);
      const shouldClaim = handlers.onMoveShouldSetResponder?.(event);
      if (shouldClaim && !claimed) {
        claimed = true;
        handlers.onResponderGrant?.(event);
      } else if (claimed) {
        handlers.onResponderMove?.(event);
      }
    });
  });
  return { claimed };
}

function releaseGesture(content: any, point: Point) {
  act(() => {
    content.props.onResponderRelease?.(touchEvent(point));
  });
}

function stepPoints(
  start: Point,
  step: { x: number; y: number },
  steps: number,
  interval = 16
): Point[] {
  const points: Point[] = [start];
  for (let i = 1; i <= steps; i += 1) {
    points.push({
      x: start.x + step.x * i,
      y: start.y + step.y * i,
      t: start.t + interval * i,
    });
  }
  return points;
}

function findTranslateValue(node: any): number {
  const stack: any[] = Array.isArray(node.props.style)
    ? [...node.props.style]
    : [node.props.style];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      continue;
    }
    if (Array.isArray(item)) {
      stack.push(...item);
      continue;
    }
    if (typeof item === 'object' && Array.isArray(item.transform)) {
      for (const transform of item.transform) {
        if (
          transform &&
          typeof transform === 'object' &&
          'translateX' in transform
        ) {
          const animated = transform.translateX;
          if (typeof animated === 'number') {
            return animated;
          }
          if (typeof animated?.__getValue === 'function') {
            return animated.__getValue();
          }
          return animated?._value ?? 0;
        }
      }
    }
  }
  return Number.NaN;
}

function flushSettle() {
  act(() => {
    jest.advanceTimersByTime(500);
  });
}

describe('SwipeableRow', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders the action labels and exposes a closed expanded state', () => {
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow testID="row" actions={[deleteAction(), markAction()]}>
          <></>
        </SwipeableRow>
      </Provider>
    );

    expect(getByTestId('swipeable-action-delete')).toBeTruthy();
    expect(getByTestId('swipeable-action-mark')).toBeTruthy();

    const toggle = getByTestId('row-toggle');
    expect(toggle.props.accessibilityState.expanded).toBe(false);
    expect(toggle.props.accessibilityLabel).toBe('Show actions');

    const actionsLayer = getByTestId('row-actions');
    expect(actionsLayer.props.accessibilityElementsHidden).toBe(true);
  });

  it('opens after a slow drag past the midpoint and settles at the open offset', () => {
    const onOpenChange = jest.fn();
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow
          testID="row"
          actions={[deleteAction(), markAction()]}
          onOpenChange={onOpenChange}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );

    const content = getByTestId('row-content');
    const points = stepPoints({ x: 200, y: 400, t: 1000 }, { x: -6, y: 0 }, 14);
    const { claimed } = driveGesture(content, points);
    expect(claimed).toBe(true);
    expect(findTranslateValue(getByTestId('row-content'))).toBeCloseTo(-84, 0);

    releaseGesture(getByTestId('row-content'), points[points.length - 1]);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(getByTestId('row-toggle').props.accessibilityState.expanded).toBe(
      true
    );
    expect(getByTestId('row-actions').props.accessibilityElementsHidden).toBe(
      false
    );

    flushSettle();
    expect(findTranslateValue(getByTestId('row-content'))).toBeCloseTo(-160, 0);
  });

  it('returns closed when released before the midpoint without a flick', () => {
    const onOpenChange = jest.fn();
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow
          testID="row"
          actions={[deleteAction(), markAction()]}
          onOpenChange={onOpenChange}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );

    const points = stepPoints({ x: 200, y: 400, t: 2000 }, { x: -4, y: 0 }, 10);
    driveGesture(getByTestId('row-content'), points);
    releaseGesture(getByTestId('row-content'), points[points.length - 1]);

    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(getByTestId('row-toggle').props.accessibilityState.expanded).toBe(
      false
    );
    flushSettle();
    expect(findTranslateValue(getByTestId('row-content'))).toBeCloseTo(0, 0);
  });

  it('treats a fast fling toward the actions as an open commit', () => {
    const onOpenChange = jest.fn();
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow
          testID="row"
          actions={[deleteAction(), markAction()]}
          onOpenChange={onOpenChange}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );

    // Only ~48dp of travel (under half of 160) but ~1.5dp/ms velocity.
    const points = stepPoints(
      { x: 200, y: 400, t: 3000 },
      { x: -12, y: 0 },
      4,
      8
    );
    driveGesture(getByTestId('row-content'), points);
    releaseGesture(getByTestId('row-content'), points[points.length - 1]);

    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(getByTestId('row-toggle').props.accessibilityState.expanded).toBe(
      true
    );
  });

  it('treats a fast fling back as a close commit when already open', () => {
    const onOpenChange = jest.fn();
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow
          testID="row"
          defaultIsOpen
          actions={[deleteAction(), markAction()]}
          onOpenChange={onOpenChange}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );

    expect(findTranslateValue(getByTestId('row-content'))).toBeCloseTo(-160, 0);

    // Dragging right only ~48dp (still past the close midpoint distance)
    // with high velocity must collapse the row.
    const points = stepPoints(
      { x: 120, y: 400, t: 4000 },
      { x: 12, y: 0 },
      4,
      8
    );
    driveGesture(getByTestId('row-content'), points);
    releaseGesture(getByTestId('row-content'), points[points.length - 1]);

    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(getByTestId('row-toggle').props.accessibilityState.expanded).toBe(
      false
    );
  });

  it('yields vertical gestures to the outer list and never tracks them', () => {
    const onOpenChange = jest.fn();
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow
          testID="row"
          actions={[deleteAction(), markAction()]}
          onOpenChange={onOpenChange}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );

    const content = getByTestId('row-content');
    const points = stepPoints({ x: 200, y: 300, t: 5000 }, { x: 0, y: 14 }, 6);
    const { claimed } = driveGesture(content, points);

    expect(claimed).toBe(false);
    expect(content.props.onMoveShouldSetResponder(touchEvent(points[2]))).toBe(
      false
    );
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(findTranslateValue(getByTestId('row-content'))).toBeCloseTo(0, 0);
  });

  it('flips the action edge and translation sign in RTL', () => {
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow
          testID="row"
          direction="rtl"
          actions={[deleteAction(), markAction()]}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );

    const actionsLayer = getByTestId('row-actions');
    const layerStyle = Array.isArray(actionsLayer.props.style)
      ? actionsLayer.props.style
      : [actionsLayer.props.style];
    expect(layerStyle).toEqual(
      expect.arrayContaining([expect.objectContaining({ left: 0 })])
    );

    const points = stepPoints({ x: 120, y: 400, t: 6000 }, { x: 8, y: 0 }, 12);
    driveGesture(getByTestId('row-content'), points);
    expect(findTranslateValue(getByTestId('row-content'))).toBeGreaterThan(0);
  });

  it('toggles open and closed through the screen-reader control and announces state', () => {
    const onOpenChange = jest.fn();
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow
          testID="row"
          actions={[deleteAction(), markAction()]}
          onOpenChange={onOpenChange}
          openAccessibilityLabel="显示操作"
          closeAccessibilityLabel="收起操作"
        >
          <></>
        </SwipeableRow>
      </Provider>
    );

    const toggle = getByTestId('row-toggle');
    expect(toggle.props.accessibilityLabel).toBe('显示操作');
    fireEvent.press(toggle);

    const openToggle = getByTestId('row-toggle');
    expect(openToggle.props.accessibilityState.expanded).toBe(true);
    expect(openToggle.props.accessibilityLabel).toBe('收起操作');
    expect(onOpenChange).toHaveBeenLastCalledWith(true);

    fireEvent.press(openToggle);
    expect(getByTestId('row-toggle').props.accessibilityState.expanded).toBe(
      false
    );
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('runs the pressed action and collapses the row afterwards', () => {
    const deleteSpy = jest.fn();
    const markSpy = jest.fn();
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow
          testID="row"
          actions={[
            deleteAction({ onPress: deleteSpy }),
            markAction({ onPress: markSpy }),
          ]}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );

    fireEvent.press(getByTestId('row-toggle'));
    fireEvent.press(getByTestId('swipeable-action-delete'));

    expect(deleteSpy).toHaveBeenCalledTimes(1);
    expect(markSpy).not.toHaveBeenCalled();
    expect(getByTestId('row-toggle').props.accessibilityState.expanded).toBe(
      false
    );
  });

  it('supports controlled open state driven by an external switch', () => {
    const onOpenChange = jest.fn();
    const { rerender, getByTestId } = render(
      <Provider>
        <SwipeableRow
          testID="ctrl"
          isOpen={false}
          onOpenChange={onOpenChange}
          actions={[deleteAction(), markAction()]}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );

    expect(getByTestId('ctrl-toggle').props.accessibilityState.expanded).toBe(
      false
    );

    rerender(
      <Provider>
        <SwipeableRow
          testID="ctrl"
          isOpen
          onOpenChange={onOpenChange}
          actions={[deleteAction(), markAction()]}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );
    expect(getByTestId('ctrl-toggle').props.accessibilityState.expanded).toBe(
      true
    );

    rerender(
      <Provider>
        <SwipeableRow
          testID="ctrl"
          isOpen={false}
          onOpenChange={onOpenChange}
          actions={[deleteAction(), markAction()]}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );
    expect(getByTestId('ctrl-toggle').props.accessibilityState.expanded).toBe(
      false
    );

    const points = stepPoints({ x: 200, y: 400, t: 7000 }, { x: -8, y: 0 }, 12);
    driveGesture(getByTestId('ctrl-content'), points);
    releaseGesture(getByTestId('ctrl-content'), points[points.length - 1]);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });

  it('cannot swipe or activate controls when disabled', () => {
    const deleteSpy = jest.fn();
    const onOpenChange = jest.fn();
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow
          testID="disabled-row"
          isDisabled
          onOpenChange={onOpenChange}
          actions={[deleteAction({ onPress: deleteSpy }), markAction()]}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );

    const toggle = getByTestId('disabled-row-toggle');
    expect(toggle.props.accessibilityState.disabled).toBe(true);
    expect(
      getByTestId('swipeable-action-delete').props.accessibilityState.disabled
    ).toBe(true);

    const content = getByTestId('disabled-row-content');
    onOpenChange.mockClear();
    const points = stepPoints({ x: 200, y: 400, t: 8000 }, { x: -10, y: 0 }, 8);
    const { claimed } = driveGesture(content, points);
    expect(claimed).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();

    expect(deleteSpy).not.toHaveBeenCalled();
  });

  it('honors the positive enabled={false} switch like isDisabled', () => {
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow
          testID="enabled-row"
          enabled={false}
          actions={[deleteAction()]}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );

    expect(
      getByTestId('enabled-row-toggle').props.accessibilityState.disabled
    ).toBe(true);
    const content = getByTestId('enabled-row-content');
    const points = stepPoints({ x: 200, y: 400, t: 8500 }, { x: -10, y: 0 }, 8);
    expect(driveGesture(content, points).claimed).toBe(false);
  });

  it('reads action width and styles from the theme and accepts prop override', () => {
    const customTheme = extendTheme({
      components: {
        SwipeableRow: {
          defaultProps: { actionWidth: 220, actionButtonWidth: 110 },
        },
      },
    });
    const { getByTestId, rerender } = render(
      <Provider theme={customTheme}>
        <SwipeableRow testID="themed" actions={[deleteAction(), markAction()]}>
          <></>
        </SwipeableRow>
      </Provider>
    );

    const layerStyle = getByTestId('themed-actions').props.style;
    const styles = Array.isArray(layerStyle) ? layerStyle : [layerStyle];
    expect(styles).toEqual(
      expect.arrayContaining([expect.objectContaining({ width: 220 })])
    );

    rerender(
      <Provider theme={customTheme}>
        <SwipeableRow
          testID="themed"
          actionWidth={180}
          actions={[deleteAction(), markAction()]}
        >
          <></>
        </SwipeableRow>
      </Provider>
    );
    const overriddenStyle = getByTestId('themed-actions').props.style;
    const overridden = Array.isArray(overriddenStyle)
      ? overriddenStyle
      : [overriddenStyle];
    expect(overridden).toEqual(
      expect.arrayContaining([expect.objectContaining({ width: 180 })])
    );
  });

  it('registers the SwipeableRow theme tokens', () => {
    expect(defaultTheme.components.SwipeableRow.defaultProps.actionWidth).toBe(
      160
    );
    expect(
      defaultTheme.components.SwipeableRow.defaultProps.actionButtonWidth
    ).toBe(80);
    expect(SwipeableActionTheme.variants.destructive()).toMatchObject({
      bg: 'red.600',
    });
    expect(SwipeableActionTheme.variants.mark()).toMatchObject({
      bg: 'blue.600',
    });
    expect(
      SwipeableActionTheme.variants.solid({ colorScheme: 'success' })
    ).toMatchObject({
      bg: 'success.600',
    });
  });

  it('keeps per-move gesture work cheap', () => {
    const { getByTestId } = render(
      <Provider>
        <SwipeableRow testID="perf" actions={[deleteAction(), markAction()]}>
          <></>
        </SwipeableRow>
      </Provider>
    );
    const content = getByTestId('perf-content');
    act(() => {
      content.props.onStartShouldSetResponder?.(
        touchEvent({ x: 200, y: 400, t: 9000 })
      );
    });

    const iterations = 3000;
    const start = Date.now();
    act(() => {
      for (let i = 1; i <= iterations; i += 1) {
        content.props.onMoveShouldSetResponder?.(
          touchEvent({ x: 200 - i * 2, y: 400, t: 9000 + i * 8 })
        );
      }
    });
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(1000);
  });
});

describe('SwipeableGroup', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('opens only one row at a time and closes the previous row directly', () => {
    const onOpenChange = jest.fn();
    const rows = [0, 1, 2].map((index) => (
      <SwipeableRow
        key={index}
        testID={`group-row-${index}`}
        actions={[deleteAction(), markAction()]}
        openAccessibilityLabel={`打开操作 ${index}`}
        closeAccessibilityLabel={`收起操作 ${index}`}
      >
        <></>
      </SwipeableRow>
    ));
    const { getByTestId } = render(
      <Provider>
        <SwipeableGroup onOpenChange={onOpenChange}>{rows}</SwipeableGroup>
      </Provider>
    );

    fireEvent.press(getByTestId('group-row-0-toggle'));
    expect(
      getByTestId('group-row-0-toggle').props.accessibilityState.expanded
    ).toBe(true);
    expect(onOpenChange.mock.calls.at(-1)?.[0]).toMatch(/^swipeable-row-\d+$/);

    fireEvent.press(getByTestId('group-row-1-toggle'));
    expect(
      getByTestId('group-row-0-toggle').props.accessibilityState.expanded
    ).toBe(false);
    expect(
      getByTestId('group-row-1-toggle').props.accessibilityState.expanded
    ).toBe(true);
    expect(
      getByTestId('group-row-2-toggle').props.accessibilityState.expanded
    ).toBe(false);

    fireEvent.press(getByTestId('group-row-2-toggle'));
    expect(
      getByTestId('group-row-1-toggle').props.accessibilityState.expanded
    ).toBe(false);
    expect(
      getByTestId('group-row-2-toggle').props.accessibilityState.expanded
    ).toBe(true);
  });

  it('coordinates many rows without per-group scan cost on open', () => {
    const rowCount = 50;
    const rows = Array.from({ length: rowCount }, (_, index) => (
      <SwipeableRow
        key={index}
        testID={`many-row-${index}`}
        actions={[deleteAction(), markAction()]}
      >
        <></>
      </SwipeableRow>
    ));
    const { getByTestId } = render(
      <Provider>
        <SwipeableGroup>{rows}</SwipeableGroup>
      </Provider>
    );

    fireEvent.press(getByTestId('many-row-0-toggle'));
    fireEvent.press(getByTestId(`many-row-${rowCount - 1}-toggle`));

    expect(
      getByTestId('many-row-0-toggle').props.accessibilityState.expanded
    ).toBe(false);
    expect(
      getByTestId(`many-row-${rowCount - 1}-toggle`).props.accessibilityState
        .expanded
    ).toBe(true);
  });
});
