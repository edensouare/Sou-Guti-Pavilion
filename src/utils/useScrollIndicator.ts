import { useLayoutEffect, useRef } from 'react';

// Mobile browsers often hide native scrollbars between gestures.
export function useScrollIndicator<T extends HTMLElement>(
  enabled: boolean,
  axis: 'x' | 'y',
  page = 0
) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    const horizontal = axis === 'x';
    function update() {
      if (!el) return;
      const visible = horizontal ? el.clientWidth : el.clientHeight;
      const total = horizontal ? el.scrollWidth : el.scrollHeight;
      const offset = horizontal ? el.scrollLeft : el.scrollTop;
      const range = total - visible;
      if (range <= 1 || !visible) {
        delete el.dataset.scrollAxis;
        return;
      }
      const track = Math.max(0, visible - 20);
      const size = Math.min(track, Math.max(18, track * visible / total));
      const progress = Math.min(1, Math.max(0, offset / range));
      el.style.setProperty('--thumb-size', size + 'px');
      el.style.setProperty('--thumb-start', (10 + progress * (track - size)) + 'px');
      el.dataset.scrollAxis = axis;
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    for (const child of Array.from(el.children)) observer.observe(child);
    el.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', update);
      delete el.dataset.scrollAxis;
      el.style.removeProperty('--thumb-start');
      el.style.removeProperty('--thumb-size');
    };
  }, [enabled, axis, page]);
  return ref;
}
