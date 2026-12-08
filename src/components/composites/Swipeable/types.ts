import type { ReactNode } from 'react';
import type {
  GestureResponderEvent,
  StyleProp,
  TextStyle,
  ViewStyle,
} from 'react-native';
import type { LayoutDirection } from './gesture';

export interface ISwipeableAction {
  /** Stable unique key used for React keys and accessibility. */
  key: string;
  /** Visible and spoken label of the action, e.g. `删除` / `标记`. */
  label: string;
  /** Optional icon node rendered before the label. */
  icon?: ReactNode;
  /** Called when the action is pressed. The row collapses itself afterwards. */
  onPress?: (event: GestureResponderEvent) => void;
  /** NativeBase color scheme resolved through the `SwipeableAction` theme. */
  colorScheme?: string;
  /** NativeBase variant resolved through the `SwipeableAction` theme. */
  variant?: string;
  /** Fixed width (dp) for this action. Falls back to the theme/row default. */
  width?: number;
  /** Override the spoken label; defaults to `label`. */
  accessibilityLabel?: string;
  /** Disable only this action button. The row-level `isDisabled` disables all. */
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  testID?: string;
}

export interface ISwipeableRowProps {
  children?: ReactNode;
  /** Action buttons revealed on the trailing edge (Delete, Mark, ...). */
  actions: ISwipeableAction[];
  /**
   * Total width (dp) of the revealed action area. Overrides the
   * `SwipeableRow` theme `defaultProps.actionWidth`.
   */
  actionWidth?: number;
  /**
   * Default width (dp) of a single action button when an action does not
   * provide its own `width`. Overrides the theme default.
   */
  actionButtonWidth?: number;
  /** Controlled open state. When provided the row always follows it. */
  isOpen?: boolean;
  /** Initial open state for uncontrolled usage. */
  defaultIsOpen?: boolean;
  /** Called with the next open state whenever the row opens or closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /**
   * External enable switch. When true the row cannot be swiped and none of
   * the action buttons or the accessibility toggle can be activated.
   */
  isDisabled?: boolean;
  /** Alias of `isDisabled` for React Native conventions. */
  disabled?: boolean;
  /**
   * Positive enable switch (`false` disables the row). Convenience alias
   * for callers that model the external control as an on/off switch.
   */
  enabled?: boolean;
  /** Layout direction of the action edge. `auto` follows `I18nManager`. */
  direction?: LayoutDirection;
  /** Called after the row settles into the open position. */
  onSwipeOpen?: () => void;
  /** Called after the row settles into the closed position. */
  onSwipeClose?: () => void;
  /** Accessible name for the row content. */
  accessibilityLabel?: string;
  /** Label of the screen-reader toggle while the actions are hidden. */
  openAccessibilityLabel?: string;
  /** Label of the screen-reader toggle while the actions are revealed. */
  closeAccessibilityLabel?: string;
  /** Content container style (the animated layer that carries the row body). */
  contentStyle?: StyleProp<ViewStyle>;
  /** Action area container style. */
  actionContainerStyle?: StyleProp<ViewStyle>;
  /** Root row style. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export interface ISwipeableRowRef {
  /** Reveal the action area. */
  open: () => void;
  /** Collapse the action area. */
  close: () => void;
  /** Toggle between open and closed. */
  toggle: () => void;
}

/** Short alias for the row props. */
export type ISwipeableProps = ISwipeableRowProps;

/** Short alias for the row imperative handle. */
export type ISwipeableRef = ISwipeableRowRef;

export interface ISwipeableGroupProps {
  children: ReactNode;
  /** Optional callback when the exclusive open row changes. */
  onOpenChange?: (openId: string | null) => void;
}

export interface ISwipeableActionProps {
  action: ISwipeableAction;
  width: number;
  disabled: boolean;
  isRtl: boolean;
  onPress: (action: ISwipeableAction, event: GestureResponderEvent) => void;
}
