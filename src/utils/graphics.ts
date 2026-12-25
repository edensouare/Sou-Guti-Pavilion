export const presets = ['Auto', 'Performance', 'Balanced', 'High'] as const;
export type Preset = typeof presets[number];
const key = 'pavilion.graphics';
function read(): Preset {
  try {
    const saved = localStorage.getItem(key);
    return presets.find(value => value === saved) ?? 'Auto';
  } catch { return 'Auto'; }
}
export let quality = read();
export function chooseQuality(value: Preset) {
  quality = value;
  try { localStorage.setItem(key, value); } catch { /* Session only */ }
}

// Hysteresis keeps render targets from reallocating on every short frame spike.
export class Resolution {
  private samples = 0;
  private total = 0;
  private fast = 0;
  private cap: number;
  constructor(private compact: boolean, private mobile = false) {
    this.cap = mobile ? 1.35 : compact ? 1 : 1.25;
  }
  sample(ms: number) {
    if (ms <= 0 || ms > 250 || quality !== 'Auto') return;
    this.samples++;
    this.total += ms;
    if (this.total < 1200) return;
    const average = this.total / this.samples;
    this.fast = average < 19 ? this.fast + 1 : 0;
    if (average > (this.compact ? 36 : 26)) this.cap = Math.max(this.mobile ? 1.1 : 0.7, this.cap - 0.15);
    if (this.fast >= 3) {
      this.cap = Math.min(this.mobile ? 1.6 : this.compact ? 1.25 : 1.5, this.cap + 0.1);
      this.fast = 0;
    }
    this.total = this.samples = 0;
  }
  ratio(dpr: number, moving: boolean, area = 0) {
    // Keep motion at CSS resolution. Spend spare pixels on still views,
    // with a ceiling for large tablets and high-density laptops.
    if (quality === 'Performance') {
      const budget = area > 0 ? Math.max(1, Math.sqrt(1150000 / area)) : 1.5;
      return Math.min(dpr, moving ? 1 : this.compact ? 1.5 : 1.25, budget);
    }
    if (this.mobile) {
      // Restore inspection detail independently of slow frames during navigation.
      const scale = quality === 'High' ? 2.5 : quality === 'Balanced' ? 1.65
        : moving ? this.cap : 2;
      const pixels = quality === 'High' ? 2400000 : moving && quality === 'Auto' ? 1000000 : 1600000;
      const ceiling = area > 0 ? Math.max(1, Math.sqrt(pixels / area)) : scale;
      return Math.min(dpr, scale, ceiling);
    }
    const fixed = { High: 1.5, Balanced: 1.1 };
    const limit = quality === 'Auto'
      ? this.cap + (moving ? 0 : 0.15)
      : fixed[quality];
    return Math.min(dpr, limit, 1.5);
  }
}

function enabled(name: string) {
  try { return localStorage.getItem(key + '.' + name) === '1'; }
  catch { return false; }
}
export const limits = { capFrames: enabled('capFrames'), noShadows: enabled('noShadows') };
export function setLimit(name: keyof typeof limits, value: boolean) {
  limits[name] = value;
  try { localStorage.setItem(key + '.' + name, value ? '1' : '0'); }
  catch { /* Session only */ }
}
