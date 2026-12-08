import {
  FLING_VELOCITY,
  decideAxis,
  nextProgress,
  progressToTranslate,
  resolveIsRtl,
  resolveReleaseCommit,
  revealSign,
  updateVelocity,
  clamp,
} from '../gesture';

describe('Swipeable gesture geometry', () => {
  it('maps direction sign correctly for LTR and RTL', () => {
    expect(revealSign(false)).toBe(-1);
    expect(revealSign(true)).toBe(1);
    expect(progressToTranslate(80, false)).toBe(-80);
    expect(progressToTranslate(80, true)).toBe(80);
  });

  it('resolves direction prop with I18n fallback', () => {
    expect(resolveIsRtl('ltr')).toBe(false);
    expect(resolveIsRtl('rtl')).toBe(true);
    expect(resolveIsRtl(undefined)).toBe(false);
    expect(resolveIsRtl('auto')).toBe(false);
  });

  it('clamps progress to the action width', () => {
    expect(clamp(-10, 0, 160)).toBe(0);
    expect(clamp(200, 0, 160)).toBe(160);
    expect(clamp(80, 0, 160)).toBe(80);
  });

  it('locks the dominant axis only after the slop', () => {
    expect(decideAxis(4, 2)).toBeNull();
    expect(decideAxis(-9, 1)).toBe('horizontal');
    expect(decideAxis(2, -12)).toBe('vertical');
    expect(decideAxis(10, 10)).toBe('horizontal');
  });

  it('maps screen deltas to reveal progress in both directions', () => {
    expect(nextProgress(0, -100, false, 160)).toBe(100);
    expect(nextProgress(160, 60, false, 160)).toBe(100);
    expect(nextProgress(0, 100, true, 160)).toBe(100);
    expect(nextProgress(160, -60, true, 160)).toBe(100);
    expect(nextProgress(0, -500, false, 160)).toBe(160);
  });

  it('opens past the midpoint and closes before it', () => {
    expect(
      resolveReleaseCommit({
        progress: 81,
        actionWidth: 160,
        velocityProgress: 0,
      })
    ).toBe('open');
    expect(
      resolveReleaseCommit({
        progress: 80,
        actionWidth: 160,
        velocityProgress: 0,
      })
    ).toBe('open');
    expect(
      resolveReleaseCommit({
        progress: 79,
        actionWidth: 160,
        velocityProgress: 0,
      })
    ).toBe('closed');
  });

  it('lets a fast flick commit against the midpoint rule', () => {
    expect(
      resolveReleaseCommit({
        progress: 20,
        actionWidth: 160,
        velocityProgress: FLING_VELOCITY + 0.5,
      })
    ).toBe('open');
    expect(
      resolveReleaseCommit({
        progress: 140,
        actionWidth: 160,
        velocityProgress: -(FLING_VELOCITY + 0.5),
      })
    ).toBe('closed');
    expect(
      resolveReleaseCommit({
        progress: 20,
        actionWidth: 160,
        velocityProgress: FLING_VELOCITY - 0.01,
      })
    ).toBe('closed');
  });

  it('smooths velocity without exploding on equal timestamps', () => {
    const velocity = updateVelocity(0, 50, 0, 1016, 1000);
    expect(velocity).toBeGreaterThan(0);
    expect(updateVelocity(velocity, 60, 50, 1016, 1016)).toBe(velocity);
  });
});
