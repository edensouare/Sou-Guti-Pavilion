import { useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useMobileLayout } from '../utils/mobileOrientation';
import desktop from '../images/controls/desktop.webp';
import mobile from '../images/controls/mobile.webp';
import walkthrough from '../images/controls/walkthrough.webp';
import './ControlsGuide.css';

const hidden = new Set<string>();

export function ControlsGuide({ mode }: { mode: 'free_roam' | 'guided_walkthrough' }) {
  const touch = useMobileLayout();
  const tour = mode === 'guided_walkthrough';
  const key = 'pavilion.controls.' + mode;
  const dialog = useRef<HTMLDialogElement>(null);
  const [remember, setRemember] = useState(false);
  const [open, setOpen] = useState(() => {
    if (hidden.has(key)) return false;
    try { return localStorage.getItem(key) !== 'hidden'; }
    catch { return true; }
  });

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    element.showModal();
    return () => element.close();
  }, [open]);

  function dismiss() {
    if (remember) {
      hidden.add(key);
      try { localStorage.setItem(key, 'hidden'); }
      catch { /* Keep the preference in memory when storage is blocked. */ }
    }
    setOpen(false);
  }

  if (!open) return null;
  const look = 'Drag to look around the gallery.';
  return (
    <dialog ref={dialog} className="controls-guide"
      aria-label={tour ? 'Walkthrough controls' : 'Free roam controls'}
      onKeyDown={event => event.stopPropagation()}
      onCancel={event => { event.preventDefault(); dismiss(); }}>
      <button type="button" aria-label="Close controls guide" onClick={dismiss}>
        <X size={24} aria-hidden="true" />
      </button>
      <img draggable={false} src={tour ? walkthrough : touch ? mobile : desktop}
        alt={tour ? look : look + (touch ? ' Use the directional pad to move.' : ' Use WASD or the arrow keys to move.')} />
      <label>
        <input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} />
        Don't show again
      </label>
    </dialog>
  );
}
