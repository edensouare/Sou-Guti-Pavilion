import { useEffect, useRef, type RefObject } from 'react';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';

import { uprightTouchScreen } from '../utils/mobileOrientation';

const directions = [
  ['forward', ArrowUp],
  ['left', ArrowLeft],
  ['back', ArrowDown],
  ['right', ArrowRight],
] as const;

export type WalkDirection = typeof directions[number][0];

export interface WalkInput {
  held: Set<WalkDirection>;
  taps: Set<WalkDirection>;
}

export function WalkPad({ input }: { input: RefObject<WalkInput> }) {
  const pointers = useRef(new Map<number, WalkDirection>());
  const pad = useRef<HTMLDivElement>(null);

  function release(pointerId: number, cancelled = false) {
    const direction = pointers.current.get(pointerId);
    pointers.current.delete(pointerId);
    if (direction && !Array.from(pointers.current.values()).includes(direction)) {
      input.current.held.delete(direction);
      if (cancelled) input.current.taps.delete(direction);
      pad.current?.querySelector(`[data-direction="${direction}"]`)?.removeAttribute('data-held');
    }
  }

  useEffect(() => {
    function reset() {
      pointers.current.clear();
      input.current.held.clear();
      input.current.taps.clear();
      pad.current?.querySelectorAll('[data-held]').forEach(button => button.removeAttribute('data-held'));
    }
    uprightTouchScreen.addEventListener('change', reset);
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', reset);
    return () => {
      reset();
      uprightTouchScreen.removeEventListener('change', reset);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', reset);
    };
  }, [input]);

  return (
    <div className="walk-pad" ref={pad} role="group" aria-label="Walking controls">
      {directions.map(([direction, Icon]) => (
        <button
          key={direction}
          type="button"
          aria-label={`Move ${direction}`}
          data-direction={direction}
          onContextMenu={event => event.preventDefault()}
          onPointerDown={event => {
            if (event.button !== 0) return;
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            pointers.current.set(event.pointerId, direction);
            input.current.held.add(direction);
            // Even a tap between two rendered frames should take a step.
            input.current.taps.add(direction);
            event.currentTarget.setAttribute('data-held', '');
          }}
          onPointerUp={event => release(event.pointerId)}
          onPointerCancel={event => release(event.pointerId, true)}
          onLostPointerCapture={event => release(event.pointerId, true)}
          onKeyDown={event => {
            if (event.key === ' ' || event.key === 'Enter') {
              event.preventDefault();
              input.current.held.add(direction);
            }
          }}
          onKeyUp={event => {
            if (event.key === ' ' || event.key === 'Enter') input.current.held.delete(direction);
          }}
          onBlur={() => {
            if (!Array.from(pointers.current.values()).includes(direction)) input.current.held.delete(direction);
          }}
        >
          <Icon size={22} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
