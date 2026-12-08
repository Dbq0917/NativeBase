import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  Pressable as RNPressable,
  StyleSheet,
  View,
} from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import Box from '../../primitives/Box';
import { useThemeProps } from '../../../hooks';
import { useSwipeableGroup } from './Context';
import type { SwipeableRowController } from './Context';
import SwipeableAction from './SwipeableAction';
import {
  DEFAULT_ACTION_BUTTON_WIDTH,
  DEFAULT_ACTION_WIDTH,
  SETTLE_DURATION,
  clamp,
  decideAxis,
  nextProgress,
  progressToTranslate,
  resolveIsRtl,
  resolveReleaseCommit,
  updateVelocity,
} from './gesture';
import type { GestureAxis } from './gesture';
import type {
  ISwipeableAction,
  ISwipeableRowProps,
  ISwipeableRowRef,
} from './types';

let swipeRowSequence = 0;

interface GestureRuntime {
  axis: GestureAxis | null;
  startPageX: number;
  startPageY: number;
  startProgress: number;
  progress: number;
  velocity: number;
  lastProgress: number;
  lastTimestamp: number;
  granted: boolean;
}

const createGestureRuntime = (initialProgress: number): GestureRuntime => ({
  axis: null,
  startPageX: 0,
  startPageY: 0,
  startProgress: initialProgress,
  progress: initialProgress,
  velocity: 0,
  lastProgress: initialProgress,
  lastTimestamp: 0,
  granted: false,
});

function readAnimatedValue(value: Animated.Value): number {
  const candidate = (value as unknown) as {
    __getValue?: () => number;
    _value?: number;
  };
  if (typeof candidate.__getValue === 'function') {
    return candidate.__getValue();
  }
  return candidate._value ?? 0;
}

/**
 * A row that reveals trailing action buttons (Delete, Mark, ...) with a
 * horizontal swipe.
 *
 * Gesture arbitration:
 * - Vertical movement is never claimed: once the dominant axis is vertical
 *   the responder request returns `false` on the first qualifying move, so
 *   the enclosing vertical `ScrollView`/`FlatList` keeps scrolling with no
 *   extra frame of latency.
 * - Horizontal movement past the touch slop is claimed and tracked directly
 *   through an `Animated.Value` (`setValue` per move, no React render).
 * - Release commits by midpoint or fling velocity; every commit (including a
 *   release that keeps the same open state) runs the settle animation.
 *
 * Open state can be controlled externally (`isOpen` + `onOpenChange`), and
 * an accessibility-only toggle exposes the same action to screen readers
 * with `accessibilityState.expanded`.
 */
const SwipeableRow = forwardRef<ISwipeableRowRef, ISwipeableRowProps>(
  (props, ref) => {
    const {
      children,
      actions,
      actionWidth: actionWidthProp,
      actionButtonWidth: actionButtonWidthProp,
      isOpen: isOpenProp,
      defaultIsOpen = false,
      onOpenChange,
      isDisabled: isDisabledProp,
      disabled: disabledProp,
      enabled: enabledProp,
      direction,
      onSwipeOpen,
      onSwipeClose,
      accessibilityLabel,
      openAccessibilityLabel = 'Show actions',
      closeAccessibilityLabel = 'Hide actions',
      contentStyle,
      actionContainerStyle,
      style,
      testID,
    } = props;

    const group = useSwipeableGroup();
    const resolvedTheme = useThemeProps('SwipeableRow', {}) as any;

    const themeActionWidth = resolvedTheme?.actionWidth;
    const themeActionButtonWidth = resolvedTheme?.actionButtonWidth;
    const themeContentStyle = resolvedTheme?._content;
    const themeActionContainerStyle = resolvedTheme?._actionContainer;
    const rootThemeProps = { ...(resolvedTheme ?? {}) };
    delete rootThemeProps.actionWidth;
    delete rootThemeProps.actionButtonWidth;
    delete rootThemeProps._content;
    delete rootThemeProps._actionContainer;

    const isRtl = resolveIsRtl(direction);
    const disabled = Boolean(
      isDisabledProp ??
        disabledProp ??
        (enabledProp === false ? true : undefined)
    );
    const hasActions = Array.isArray(actions) && actions.length > 0;
    const isControlled = isOpenProp !== undefined;

    const configuredActionWidth =
      typeof actionWidthProp === 'number'
        ? actionWidthProp
        : typeof themeActionWidth === 'number'
        ? themeActionWidth
        : DEFAULT_ACTION_WIDTH;

    const defaultButtonWidth =
      typeof actionButtonWidthProp === 'number'
        ? actionButtonWidthProp
        : typeof themeActionButtonWidth === 'number'
        ? themeActionButtonWidth
        : DEFAULT_ACTION_BUTTON_WIDTH;

    const buttonsTotalWidth = actions.reduce(
      (total, action) => total + (action.width ?? defaultButtonWidth),
      0
    );
    const actionWidth =
      typeof actionWidthProp === 'number' ||
      typeof themeActionWidth === 'number'
        ? configuredActionWidth
        : buttonsTotalWidth;

    const initialOpen = isControlled ? Boolean(isOpenProp) : defaultIsOpen;
    const [internalOpen, setInternalOpen] = useState<boolean>(initialOpen);
    const open = isControlled ? Boolean(isOpenProp) : internalOpen;

    const translate = useRef<Animated.Value>(
      new Animated.Value(
        progressToTranslate(initialOpen ? actionWidth : 0, isRtl)
      )
    ).current;
    const progressRef = useRef<number>(initialOpen ? actionWidth : 0);
    const openRef = useRef<boolean>(open);
    openRef.current = open;

    const gestureRef = useRef<GestureRuntime>(
      createGestureRuntime(initialOpen ? actionWidth : 0)
    );
    const animationRef = useRef<Animated.CompositeAnimation | null>(null);

    const rowId = useRef<string>(`swipeable-row-${++swipeRowSequence}`).current;
    const requestOpenStateRef = useRef<(next: boolean) => void>(() => {});

    const controllerRef = useRef<SwipeableRowController | null>(null);
    if (controllerRef.current === null) {
      controllerRef.current = {
        id: rowId,
        open: () => requestOpenStateRef.current(true),
        close: () => requestOpenStateRef.current(false),
        toggle: () => requestOpenStateRef.current(!openRef.current),
      };
    }
    const controller = controllerRef.current as SwipeableRowController;

    const settleTo = useCallback(
      (nextOpen: boolean) => {
        animationRef.current?.stop();
        const targetTranslate = progressToTranslate(
          nextOpen ? actionWidth : 0,
          isRtl
        );
        const animation = Animated.timing(translate, {
          toValue: targetTranslate,
          duration: SETTLE_DURATION,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        });
        animationRef.current = animation;
        animation.start((result) => {
          if (result.finished) {
            progressRef.current = nextOpen ? actionWidth : 0;
          }
        });
      },
      [actionWidth, isRtl, translate]
    );

    /**
     * Single transition entry point: animates to the resting position,
     * updates controlled/uncontrolled state, emits `onOpenChange`, and
     * coordinates the exclusive group registry.
     */
    const requestOpenState = useCallback(
      (next: boolean) => {
        const wasOpen = openRef.current;
        settleTo(next);
        if (!isControlled) {
          setInternalOpen(next);
        }
        onOpenChange?.(next);
        if (next) {
          group?.registry.requestOpen(controller);
        } else {
          group?.registry.notifyClosed(controller);
        }
        if (next && !wasOpen) {
          onSwipeOpen?.();
        } else if (!next && wasOpen) {
          onSwipeClose?.();
        }
      },
      [
        settleTo,
        isControlled,
        onOpenChange,
        group,
        controller,
        onSwipeOpen,
        onSwipeClose,
      ]
    );
    requestOpenStateRef.current = requestOpenState;

    useEffect(() => {
      if (!group) {
        return undefined;
      }
      return group.registry.register(controller);
    }, [group, controller]);

    useImperativeHandle(
      ref,
      () => ({
        open: () => requestOpenStateRef.current(true),
        close: () => requestOpenStateRef.current(false),
        toggle: () => requestOpenStateRef.current(!openRef.current),
      }),
      []
    );

    // Stop any running settle animation on unmount.
    useEffect(() => {
      return () => {
        animationRef.current?.stop();
      };
    }, []);

    // An external disable switch forces the row back to its closed state and
    // blocks every gesture/action path below.
    useEffect(() => {
      if (disabled) {
        requestOpenStateRef.current(false);
      }
    }, [disabled]);

    // Follow external controlled `isOpen` changes that did not originate
    // from this row's own interaction.
    const previousControlledOpenRef = useRef<boolean | undefined>(isOpenProp);
    useEffect(() => {
      if (isControlled && isOpenProp !== previousControlledOpenRef.current) {
        previousControlledOpenRef.current = isOpenProp;
        settleTo(Boolean(isOpenProp));
      }
    }, [isControlled, isOpenProp, settleTo]);

    const beginGesture = useCallback(
      (event: GestureResponderEvent) => {
        const nativeEvent = event.nativeEvent;
        animationRef.current?.stop();
        translate.stopAnimation();
        const visualProgress = clamp(
          Math.abs(readAnimatedValue(translate)),
          0,
          actionWidth
        );
        gestureRef.current = createGestureRuntime(visualProgress);
        const runtime = gestureRef.current;
        runtime.startPageX = nativeEvent.pageX ?? 0;
        runtime.startPageY = nativeEvent.pageY ?? 0;
        runtime.lastTimestamp = nativeEvent.timestamp ?? Date.now();
      },
      [actionWidth, translate]
    );

    const applyMove = useCallback(
      (event: GestureResponderEvent) => {
        const nativeEvent = event.nativeEvent;
        const runtime = gestureRef.current;
        const pageX = nativeEvent.pageX ?? runtime.startPageX;
        const timestamp = nativeEvent.timestamp ?? runtime.lastTimestamp;
        const deltaX = pageX - runtime.startPageX;
        const progress = nextProgress(
          runtime.startProgress,
          deltaX,
          isRtl,
          actionWidth
        );
        runtime.progress = progress;
        runtime.velocity = updateVelocity(
          runtime.velocity,
          progress,
          runtime.lastProgress,
          timestamp,
          runtime.lastTimestamp
        );
        runtime.lastProgress = progress;
        runtime.lastTimestamp = timestamp;
        progressRef.current = progress;
        translate.setValue(progressToTranslate(progress, isRtl));
      },
      [actionWidth, isRtl, translate]
    );

    const handleStartShouldSetResponder = useCallback(
      (event: GestureResponderEvent): boolean => {
        if (disabled || !hasActions) {
          return false;
        }
        beginGesture(event);
        // Never claim the initial touch: taps stay with the row content and
        // the outer list keeps its own start negotiation.
        return false;
      },
      [disabled, hasActions, beginGesture]
    );

    const handleMoveShouldSetResponder = useCallback(
      (event: GestureResponderEvent): boolean => {
        if (disabled || !hasActions) {
          return false;
        }
        const runtime = gestureRef.current;
        const nativeEvent = event.nativeEvent;
        if (runtime.lastTimestamp === 0) {
          beginGesture(event);
        }
        const pageX = nativeEvent.pageX ?? runtime.startPageX;
        const pageY = nativeEvent.pageY ?? runtime.startPageY;
        const deltaX = pageX - runtime.startPageX;
        const deltaY = pageY - runtime.startPageY;

        if (runtime.axis === null) {
          const axis = decideAxis(deltaX, deltaY);
          if (axis === null) {
            return false;
          }
          runtime.axis = axis;
          if (axis === 'vertical') {
            // Release on the very first qualifying move so the vertical
            // list starts following the finger without extra frames.
            return false;
          }
        }
        if (runtime.axis === 'vertical') {
          return false;
        }
        applyMove(event);
        return true;
      },
      [disabled, hasActions, beginGesture, applyMove]
    );

    const handleResponderGrant = useCallback(() => {
      gestureRef.current.granted = true;
    }, []);

    const handleResponderMove = useCallback(
      (event: GestureResponderEvent) => {
        if (gestureRef.current.axis === 'horizontal') {
          applyMove(event);
        }
      },
      [applyMove]
    );

    const handleResponderRelease = useCallback(() => {
      const runtime = gestureRef.current;
      runtime.granted = false;
      if (runtime.axis !== 'horizontal') {
        return;
      }
      const decision = resolveReleaseCommit({
        progress: runtime.progress,
        actionWidth,
        velocityProgress: runtime.velocity,
      });
      requestOpenState(decision === 'open');
    }, [actionWidth, requestOpenState]);

    const handleResponderTerminate = useCallback(() => {
      const runtime = gestureRef.current;
      runtime.granted = false;
      if (runtime.axis === 'horizontal') {
        // The gesture was taken over by the outer list/system: settle back
        // to the last committed state instead of leaving the row half-open.
        requestOpenState(openRef.current);
      }
    }, [requestOpenState]);

    const handleResponderTerminationRequest = useCallback((): boolean => {
      return !gestureRef.current.granted;
    }, []);

    const handleActionPress = useCallback(
      (action: ISwipeableAction, event: GestureResponderEvent) => {
        if (disabled || action.disabled) {
          return;
        }
        action.onPress?.(event);
        // Any action tap dismisses the revealed area.
        requestOpenState(false);
      },
      [disabled, requestOpenState]
    );

    const handleTogglePress = useCallback(() => {
      if (disabled) {
        return;
      }
      requestOpenState(!openRef.current);
    }, [disabled, requestOpenState]);

    const rowTestID = testID ?? 'swipeable-row';

    // The responder props are spread as a bag so the platform-specific
    // `onShouldBlockNativeResponder` hook stays accepted across RN typings.
    const gestureHandlers = {
      onStartShouldSetResponder: handleStartShouldSetResponder,
      onMoveShouldSetResponder: handleMoveShouldSetResponder,
      onResponderGrant: handleResponderGrant,
      onResponderMove: handleResponderMove,
      onResponderRelease: handleResponderRelease,
      onResponderTerminate: handleResponderTerminate,
      onResponderTerminationRequest: handleResponderTerminationRequest,
      onShouldBlockNativeResponder: () => true,
    } as any;

    return (
      <Box testID={rowTestID} style={[styles.root, style]} {...rootThemeProps}>
        <RNPressable
          testID={`${rowTestID}-toggle`}
          accessibilityRole="button"
          accessibilityLabel={
            open ? closeAccessibilityLabel : openAccessibilityLabel
          }
          accessibilityState={{ expanded: open, disabled }}
          disabled={disabled}
          onPress={handleTogglePress}
          style={styles.accessibilityToggle}
        />

        <View
          testID={`${rowTestID}-actions`}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          style={[
            styles.actionLayer,
            isRtl ? styles.actionLayerRtl : styles.actionLayerLtr,
            { width: actionWidth },
            themeActionContainerStyle,
            actionContainerStyle,
          ]}
        >
          {hasActions
            ? actions.map((action) => (
                <SwipeableAction
                  key={action.key}
                  action={action}
                  width={action.width ?? defaultButtonWidth}
                  disabled={disabled || Boolean(action.disabled)}
                  isRtl={isRtl}
                  onPress={handleActionPress}
                />
              ))
            : null}
        </View>

        <Animated.View
          testID={`${rowTestID}-content`}
          accessibilityLabel={accessibilityLabel}
          style={[
            styles.content,
            { transform: [{ translateX: translate }] },
            themeContentStyle,
            contentStyle,
          ]}
          {...gestureHandlers}
        >
          {children}
        </Animated.View>
      </Box>
    );
  }
);

SwipeableRow.displayName = 'SwipeableRow';

const styles = StyleSheet.create({
  root: {
    position: 'relative',
    width: '100%',
    overflow: 'hidden',
  },
  content: {
    width: '100%',
  },
  actionLayer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
  },
  actionLayerLtr: {
    right: 0,
    flexDirection: 'row-reverse',
  },
  actionLayerRtl: {
    left: 0,
    flexDirection: 'row',
  },
  accessibilityToggle: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 1,
    height: 1,
    opacity: 0,
  },
});

export default SwipeableRow;
