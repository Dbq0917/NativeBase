// Theme configuration for the SwipeableRow family.
//
// `SwipeableRow.defaultProps.actionWidth` is the total width (dp) of the
// revealed action area and the maximum swipe travel. Action buttons size
// themselves from `actionButtonWidth` (or the per-action `width`).
const SwipeableRow = {
  baseStyle: {
    width: '100%',
    bg: 'white',
    overflow: 'hidden',
    _content: {
      backgroundColor: 'white',
    },
  },
  defaultProps: {
    actionWidth: 160,
    actionButtonWidth: 80,
  },
};

function variantSolid(props: { colorScheme?: string }) {
  const colorScheme = props.colorScheme || 'gray';
  return {
    bg: `${colorScheme}.600`,
    _text: {
      color: 'white',
    },
  };
}

function variantDestructive() {
  return {
    bg: 'red.600',
    _text: {
      color: 'white',
    },
  };
}

function variantMark() {
  return {
    bg: 'blue.600',
    _text: {
      color: 'white',
    },
  };
}

const SwipeableAction = {
  baseStyle: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    px: 3,
    _text: {
      fontSize: 'sm',
      fontWeight: '600',
    },
  },
  variants: {
    solid: variantSolid as any,
    destructive: variantDestructive as any,
    mark: variantMark as any,
  },
  defaultProps: {
    variant: 'solid',
    colorScheme: 'gray',
  },
};

export { SwipeableRow, SwipeableAction };
export default { SwipeableRow, SwipeableAction };
