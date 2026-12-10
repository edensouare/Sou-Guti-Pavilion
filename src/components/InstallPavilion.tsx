import { useEffect, useState } from 'react';

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// The browser can offer installation while the visitor is inside a gallery.
let pending: InstallPrompt | null = null;
const changed = new EventTarget();
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  pending = event as InstallPrompt;
  changed.dispatchEvent(new Event('change'));
});
window.addEventListener('appinstalled', () => {
  pending = null;
  changed.dispatchEvent(new Event('change'));
});

export function InstallPavilion() {
  const [available, setAvailable] = useState(Boolean(pending));
  useEffect(() => {
    const sync = () => setAvailable(Boolean(pending));
    changed.addEventListener('change', sync);
    sync();
    return () => changed.removeEventListener('change', sync);
  }, []);
  if (!available) return null;
  return (
    <button type="button" className="ml-2 min-h-11 rounded-lg border border-white/25 bg-stone-950/75 px-3 text-xs text-white"
      onClick={async () => {
        const offer = pending;
        if (!offer) return;
        pending = null;
        setAvailable(false);
        try {
          await offer.prompt();
          await offer.userChoice;
        } catch { /* The browser may withdraw the offer before the tap. */ }
      }}>
      Install app
    </button>
  );
}
