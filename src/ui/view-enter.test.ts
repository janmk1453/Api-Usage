import { describe, expect, it, vi } from 'vitest';
import { playViewEnter } from './view-enter';

function fakeEl(options: { reduced?: boolean; animate?: boolean; throwAnimate?: boolean } = {}) {
  const classes = new Set<string>(['aus-view-in']);
  const events: string[] = [];
  let offsetReads = 0;
  let animateCalls = 0;
  let reduced = !!options.reduced;
  let nextAnimation = 0;
  const animations: Array<{ cancel: ReturnType<typeof vi.fn>; finished: Promise<void> }> = [];
  const el: any = {
    ownerDocument: { defaultView: { matchMedia: () => ({ matches: reduced }) } },
    classList: {
      remove: (name: string) => { classes.delete(name); events.push('remove'); },
      add: (name: string) => { classes.add(name); events.push('add'); },
      contains: (name: string) => classes.has(name),
    },
    get offsetWidth() { offsetReads += 1; events.push('read-width'); return 300; },
  };
  if (options.animate !== false) {
    el.animate = vi.fn(() => {
      animateCalls += 1;
      if (options.throwAnimate) throw new Error('animate unsupported');
      const index = ++nextAnimation;
      const animation = { cancel: vi.fn(() => events.push('cancel-' + index)), finished: new Promise<void>(() => {}) };
      animations.push(animation);
      return animation;
    });
  }
  return {
    el,
    classes,
    events,
    animations,
    get offsetReads() { return offsetReads; },
    get animateCalls() { return animateCalls; },
    setReduced(value: boolean) { reduced = value; },
  };
}

describe('playViewEnter 不靠强制布局重启入场动画', () => {
  it('支持 Element.animate 时不读取 offsetWidth，并传入淡入上浮的关键帧', () => {
    const f = fakeEl();
    playViewEnter(f.el);
    expect(f.animateCalls).toBe(1);
    expect(f.offsetReads).toBe(0);
    expect(f.events).not.toContain('read-width');
    expect(f.classes.has('aus-view-in')).toBe(false);
    expect(f.el.animate).toHaveBeenCalledWith(
      [{ opacity: 0, transform: 'translate3d(0, 6px, 0)' }, { opacity: 1, transform: 'none' }],
      { duration: 220, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)' },
    );
  });

  it('同一元素再次切入时先取消旧动画，不读布局也能从头播放', () => {
    const f = fakeEl();
    playViewEnter(f.el);
    playViewEnter(f.el);
    expect(f.animations[0].cancel).toHaveBeenCalledTimes(1);
    expect(f.animateCalls).toBe(2);
    expect(f.offsetReads).toBe(0);
  });

  it('减少动态偏好下取消旧动画、不启动新动画也不强制排版', () => {
    const f = fakeEl();
    playViewEnter(f.el);
    f.setReduced(true);
    playViewEnter(f.el);
    expect(f.animations[0].cancel).toHaveBeenCalledTimes(1);
    expect(f.animateCalls).toBe(1);
    expect(f.offsetReads).toBe(0);
    expect(f.classes.has('aus-view-in')).toBe(false);
  });

  it('不支持 Element.animate 或调用抛错时回退旧类名加一次回流', () => {
    for (const options of [{ animate: false }, { throwAnimate: true }]) {
      const f = fakeEl(options);
      playViewEnter(f.el);
      expect(f.offsetReads).toBe(1);
      expect(f.classes.has('aus-view-in')).toBe(true);
      expect(f.events.slice(-3)).toEqual(['remove', 'read-width', 'add']);
    }
  });
});
