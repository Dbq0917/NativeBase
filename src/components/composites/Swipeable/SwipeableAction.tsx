import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Text from '../../primitives/Text';
import { Pressable } from '../../primitives/Pressable';
import { useThemeProps } from '../../../hooks';
import type { ISwipeableActionProps } from './types';

const styles = StyleSheet.create({
  iconSpacing: {
    marginEnd: 4,
  },
});

/**
 * A single revealed action button (Delete / Mark / ...). Its colors and
 * typography come from the `SwipeableAction` theme component and can be
 * overridden per action via `colorScheme`, `variant` and `style`.
 */
const SwipeableAction = ({
  action,
  width,
  disabled,
  onPress,
}: ISwipeableActionProps) => {
  const resolvedProps = useThemeProps('SwipeableAction', {
    colorScheme: action.colorScheme,
    variant: action.variant,
    isDisabled: disabled,
  } as any);

  const { _text, ...buttonProps } = resolvedProps as any;

  return (
    <Pressable
      testID={action.testID ?? `swipeable-action-${action.key}`}
      accessibilityRole="button"
      accessibilityLabel={action.accessibilityLabel ?? action.label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={(event) => onPress(action, event)}
      style={[{ width }, action.style]}
      {...buttonProps}
    >
      {action.icon ? (
        <>
          <View style={styles.iconSpacing}>{action.icon}</View>
        </>
      ) : null}
      <Text {..._text} style={action.labelStyle}>
        {action.label}
      </Text>
    </Pressable>
  );
};

export default memo(SwipeableAction);
