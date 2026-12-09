import React from 'react';
import { Dimensions } from 'react-native';
import TestRenderer from 'react-test-renderer';
import { act, renderHook } from '@testing-library/react-hooks';
import { useBreakpointValue } from '../../hooks/useBreakpointValue';
import { NativeBaseProvider } from '../../core/NativeBaseProvider';
import { theme as defaultTheme } from '../../theme';

describe('useBreakpointValue', () => {
  const wrapper = ({ children }: any) => (
    <NativeBaseProvider
      initialWindowMetrics={{
        frame: { x: 0, y: 0, width: 0, height: 0 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      {children}
    </NativeBaseProvider>
  );
  test('Empty array', () => {
    const { result } = renderHook(() => useBreakpointValue([]), {
      wrapper,
    });
    expect(result.current).toEqual([]);
  });
  test('Empty object', () => {
    const { result } = renderHook(() => useBreakpointValue({}), {
      wrapper,
    });
    expect(result.current).toEqual(undefined);
  });
  test('Basic array', () => {
    const { result } = renderHook(() => useBreakpointValue([1, 2, 3]), {
      wrapper,
    });
    expect(result.current).toEqual(2);
  });
  test('Basic Object', () => {
    const { result } = renderHook(
      () => useBreakpointValue({ base: 0, sm: 1, md: 2 }),
      {
        wrapper,
      }
    );
    expect(result.current).toEqual(1);
  });
});

const zeroInsets = { top: 0, left: 0, right: 0, bottom: 0 };
const testWindowMetrics = {
  frame: { x: 0, y: 0, width: 0, height: 0 },
  insets: zeroInsets,
};

const createWrapper = (theme?: any) => ({ children }: any) => (
  <NativeBaseProvider theme={theme} initialWindowMetrics={testWindowMetrics}>
    {children}
  </NativeBaseProvider>
);

// jest runs in the `node` environment, so Dimensions is the real RN module
// initialised with the mocked DeviceInfo constants (width 750). We drive
// resize events through Dimensions.set the same way native updates arrive.
function resizeWindowTo(width: number, height = 900) {
  act(() => {
    Dimensions.set({
      window: { width, height, scale: 2, fontScale: 1 },
      screen: { width, height, scale: 2, fontScale: 1 },
    });
  });
}

function renderBreakpointHook(values: any, theme?: any) {
  let renderCount = 0;
  const hook = renderHook(
    () => {
      renderCount += 1;
      return useBreakpointValue(values);
    },
    { wrapper: createWrapper(theme) }
  );
  return { ...hook, getRenderCount: () => renderCount };
}

describe('useBreakpointValue breakpoint update performance', () => {
  test('array syntax: no re-render inside a band, exact values at boundaries', () => {
    resizeWindowTo(375);
    const values = [8, 16, 24, 32, 40, 48];
    const { result, getRenderCount } = renderBreakpointHook(values);

    expect(result.current).toBe(8);
    expect(getRenderCount()).toBe(1);

    // Several pixel-sized drag steps inside the base band [0, 480).
    resizeWindowTo(380);
    resizeWindowTo(420);
    resizeWindowTo(479);
    expect(result.current).toBe(8);
    expect(getRenderCount()).toBe(1);

    // Crossing the sm boundary (width exactly on the breakpoint).
    resizeWindowTo(480);
    expect(result.current).toBe(16);
    expect(getRenderCount()).toBe(2);

    // Dragging inside the sm band [480, 768).
    resizeWindowTo(500);
    resizeWindowTo(700);
    resizeWindowTo(767);
    expect(result.current).toBe(16);
    expect(getRenderCount()).toBe(2);

    // Crossing the md boundary.
    resizeWindowTo(768);
    expect(result.current).toBe(24);
    expect(getRenderCount()).toBe(3);

    // Crossing back into sm must re-render once with the previous value.
    resizeWindowTo(767);
    expect(result.current).toBe(16);
    expect(getRenderCount()).toBe(4);

    // A 5px nudge inside the same band must not render again.
    resizeWindowTo(762);
    expect(result.current).toBe(16);
    expect(getRenderCount()).toBe(4);
  });

  test('custom breakpoints: object syntax follows the custom scale', () => {
    const customTheme = {
      ...defaultTheme,
      breakpoints: { base: 0, compact: 360, tablet: 768, desktop: 1280 },
    };
    resizeWindowTo(320);
    const values = { base: 4, compact: 8, tablet: 16, desktop: 32 };
    const { result, getRenderCount } = renderBreakpointHook(
      values,
      customTheme
    );

    expect(result.current).toBe(4);
    expect(getRenderCount()).toBe(1);

    // Inside the custom base band [0, 360).
    resizeWindowTo(330);
    resizeWindowTo(359);
    expect(result.current).toBe(4);
    expect(getRenderCount()).toBe(1);

    // Crossing the custom `compact` breakpoint.
    resizeWindowTo(360);
    expect(result.current).toBe(8);
    expect(getRenderCount()).toBe(2);

    // Inside [360, 768) every pixel move stays on `compact`.
    resizeWindowTo(500);
    resizeWindowTo(767);
    expect(result.current).toBe(8);
    expect(getRenderCount()).toBe(2);

    // Crossing the custom `tablet` breakpoint.
    resizeWindowTo(768);
    expect(result.current).toBe(16);
    expect(getRenderCount()).toBe(3);

    // Still inside the tablet band [768, 1280).
    resizeWindowTo(1279);
    expect(result.current).toBe(16);
    expect(getRenderCount()).toBe(3);

    // Crossing the custom `desktop` breakpoint and clamping past the end.
    resizeWindowTo(1280);
    expect(result.current).toBe(32);
    expect(getRenderCount()).toBe(4);
    resizeWindowTo(1920);
    expect(result.current).toBe(32);
    expect(getRenderCount()).toBe(4);
  });

  test('base fallback: missing keys resolve to the nearest lower value', () => {
    // Default scale: base 0, sm 480, md 768, lg 992, xl 1280, 2xl 1536.
    resizeWindowTo(700); // current index is `sm`, which has no explicit value
    const values = { base: '12px', md: '20px', lg: '28px' };
    const { result, getRenderCount } = renderBreakpointHook(values);

    expect(result.current).toBe('12px');
    expect(getRenderCount()).toBe(1);

    // Same sm band nudges keep the base fallback and skip re-renders.
    resizeWindowTo(710);
    resizeWindowTo(767);
    expect(result.current).toBe('12px');
    expect(getRenderCount()).toBe(1);

    // Landing exactly on `md` uses the explicit md value.
    resizeWindowTo(768);
    expect(result.current).toBe('20px');
    expect(getRenderCount()).toBe(2);

    // Inside the md band.
    resizeWindowTo(900);
    expect(result.current).toBe('20px');
    expect(getRenderCount()).toBe(2);

    // Crossing `lg`.
    resizeWindowTo(992);
    expect(result.current).toBe('28px');
    expect(getRenderCount()).toBe(3);

    // At `xl` there is no xl/2xl value; the nearest defined lower key is lg.
    resizeWindowTo(1300);
    expect(result.current).toBe('28px');
    expect(getRenderCount()).toBe(4);

    // Resizing back into the sm band falls back to base again.
    resizeWindowTo(600);
    expect(result.current).toBe('12px');
    expect(getRenderCount()).toBe(5);

    // Same-band 5px nudge after returning must not render.
    resizeWindowTo(605);
    expect(result.current).toBe('12px');
    expect(getRenderCount()).toBe(5);
  });

  test('300 cards share one size listener and skip in-band redraws', () => {
    resizeWindowTo(400);
    const addEventListenerSpy = jest.spyOn(Dimensions, 'addEventListener');

    const cardRenderCount = { current: 0 };
    const resolvedSpacing: number[] = [];
    const cardValues = [10, 20, 30, 40, 50, 60];
    const cardCount = 300;

    const Card = ({ index }: { index: number }) => {
      cardRenderCount.current += 1;
      resolvedSpacing[index] = useBreakpointValue(cardValues);
      return null;
    };

    let renderer: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      renderer = TestRenderer.create(
        <NativeBaseProvider initialWindowMetrics={testWindowMetrics}>
          {Array.from({ length: cardCount }, (_, index) => (
            <Card key={index} index={index} />
          ))}
        </NativeBaseProvider>
      );
    });

    expect(cardRenderCount.current).toBe(cardCount);
    expect(resolvedSpacing.every((spacing) => spacing === 10)).toBe(true);

    const changeListenerRegistrations = addEventListenerSpy.mock.calls.filter(
      ([eventName]) => eventName === 'change'
    ).length;
    // Previously every card (plus the provider) attached its own listener,
    // i.e. 301 registrations. The shared store collapses them to a handful.
    expect(changeListenerRegistrations).toBeLessThanOrEqual(3);

    // Dragging inside the base band must not redraw any card.
    resizeWindowTo(405);
    resizeWindowTo(410);
    resizeWindowTo(450);
    expect(cardRenderCount.current).toBe(cardCount);

    // Crossing into md (index 2) redraws every card once with the new spacing.
    resizeWindowTo(800);
    expect(cardRenderCount.current).toBe(cardCount * 2);
    expect(resolvedSpacing.every((spacing) => spacing === 30)).toBe(true);

    // Further moves inside the md band stay quiet.
    resizeWindowTo(805);
    resizeWindowTo(900);
    expect(cardRenderCount.current).toBe(cardCount * 2);

    act(() => {
      renderer?.unmount();
    });
    addEventListenerSpy.mockRestore();
  });
});
