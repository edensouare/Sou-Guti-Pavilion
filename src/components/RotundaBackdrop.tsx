import { assetUrl } from '../utils/assets';

export function RotundaBackdrop() {
  return (
    <img
      src={assetUrl('/assets/rotunda/landing-background.png')}
      alt=""
      aria-hidden="true"
      fetchPriority="high"
      loading="eager"
      decoding="async"
      className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
    />
  );
}
