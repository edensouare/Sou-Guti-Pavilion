// A narrow desktop window should still work with a mouse and keyboard.
export const uprightTouchScreen = window.matchMedia(
  '(orientation: portrait) and (pointer: coarse)'
);
