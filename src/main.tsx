import {createRoot} from 'react-dom/client';
import {useSyncExternalStore} from 'react';
import {RotateCw} from 'lucide-react';
import {uprightTouchScreen} from './utils/mobileOrientation';
import App from './App.tsx';
import './index.css';

function subscribeToOrientation(update: () => void) {
  uprightTouchScreen.addEventListener('change', update);
  return () => uprightTouchScreen.removeEventListener('change', update);
}

function Pavilion() {
  const upright = useSyncExternalStore(subscribeToOrientation, () => uprightTouchScreen.matches);
  return (
    <>
      <div inert={upright} style={{visibility: upright ? 'hidden' : 'visible'}}>
        <App />
      </div>
      {upright && (
        <main className="rotate-screen">
          <RotateCw size={36} aria-hidden="true" />
          <h1 className="font-display text-3xl">Turn your device sideways</h1>
          <p>The pavilion opens in landscape. If the view stays here, turn on screen rotation.</p>
        </main>
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Pavilion />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')
      .catch(error => console.warn('Pavilion offline setup unavailable:', error));
  });
}
