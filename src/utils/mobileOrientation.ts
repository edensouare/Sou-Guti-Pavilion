import { useSyncExternalStore } from 'react';

// Keep this in sync with the touch layout in index.css.
const touch = '(pointer: coarse) and (hover: none)';
export const mobileLayout = window.matchMedia(
  `${touch} and (max-width: 820px), ${touch} and (max-height: 820px)`
);
export const uprightTouchScreen = window.matchMedia(
  `${touch} and (max-width: 820px) and (orientation: portrait)`
);

function subscribe(update: () => void) {
  mobileLayout.addEventListener('change', update);
  return () => mobileLayout.removeEventListener('change', update);
}

export function useMobileLayout() {
  return useSyncExternalStore(subscribe, () => mobileLayout.matches);
}
