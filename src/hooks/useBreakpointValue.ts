import {
  hasValidBreakpointFormat,
  findLastValidBreakpoint,
} from '../theme/tools';
import { useTheme } from './../hooks/useTheme';
import type { ITheme } from '../theme/index';
import { useBreakpointIndex } from './useBreakpointDimensions';

export type UseBreakpointValueParam =
  | Array<any>
  | { [key in keyof ITheme['breakpoints']]?: any }
  | { [breakpoint: string]: any };

export function useBreakpointValue(values: UseBreakpointValueParam) {
  const theme = useTheme();
  const currentBreakpoint = useBreakpointIndex(theme.breakpoints);

  if (hasValidBreakpointFormat(values, theme.breakpoints)) {
    return findLastValidBreakpoint(
      values,
      theme.breakpoints,
      currentBreakpoint
    );
  } else {
    return values;
  }
}
