/**
 * 页面切换入场动画：优先走 Web Animations API。
 *
 * 旧实现移除并重新添加 CSS class 后读 offsetWidth，靠强制同步排版重启动画；
 * 每次切页都会因此在主线程里多做一轮样式/布局。WAAPI 不需要读布局，
 * 且同一元素再次切入时取消旧动画即可从头播放。
 * 只读 CSS 动画 class 保留给不支持 Element.animate 的旧内核兜底。
 */
const running = new WeakMap<Element, { cancel?: () => void }>();
const ENTER_KEYFRAMES: Keyframe[] = [
  { opacity: 0, transform: 'translate3d(0, 6px, 0)' },
  { opacity: 1, transform: 'none' },
];
const ENTER_TIMING: KeyframeAnimationOptions = {
  duration: 220,
  easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
};

export function playViewEnter(el: HTMLElement | null): void {
  if (!el) return;
  const previous = running.get(el);
  if (previous) {
    running.delete(el);
    try { previous.cancel?.(); } catch {}
  }
  try {
    const view = el.ownerDocument?.defaultView;
    if (view && typeof view.matchMedia === 'function' && view.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.classList.remove('aus-view-in');
      return;
    }
    let animation: any = null;
    try {
      if (typeof (el as any).animate === 'function') animation = (el as any).animate(ENTER_KEYFRAMES, ENTER_TIMING);
    } catch { animation = null; }
    // 移除旧兜底类，避免 CSS 动画与 WAAPI 同时驱动同一个元素。
    try { el.classList.remove('aus-view-in'); } catch {}
    if (animation) {
      running.set(el, animation);
      const done = () => { if (running.get(el) === animation) running.delete(el); };
      try {
        if (animation.finished && typeof animation.finished.then === 'function') animation.finished.then(done, done);
      } catch {}
      return;
    }
    // 旧内核不支持 Element.animate：保留原 CSS class + 强制回流兜底。
    el.classList.remove('aus-view-in');
    void el.offsetWidth;
    el.classList.add('aus-view-in');
  } catch {}
}
