// Colours and text sizes.
// Task 3 fixes: 4 text sizes (incl. Medium), one shared type scale so text is consistent,
// a dark mode, and a high-contrast mode (black + white/yellow).

export const palettes = {
  light: {
    bg: '#F4F6F9',
    card: '#FFFFFF',
    text: '#111418', // 18.5:1 on white
    subtext: '#3F4650', // 9.5:1 on white
    primary: '#0A58A0', // white text on this = 7.2:1
    primaryText: '#FFFFFF',
    border: '#C9CFD8',
    free: '#146C33',
    full: '#A8231B',
    warnBg: '#FFF1C2',
    warnText: '#4A3600',
    highlight: '#E6F0FA',
  },
  dark: {
    bg: '#101317',
    card: '#1C2127',
    text: '#F3F4F6',
    subtext: '#C9CED6',
    primary: '#6CB4F5',
    primaryText: '#08131F',
    border: '#3A424D',
    free: '#7BD99A',
    full: '#FF9A8F',
    warnBg: '#3D3200',
    warnText: '#FFE58A',
    highlight: '#18304A',
  },
  contrast: {
    bg: '#000000',
    card: '#000000',
    text: '#FFFFFF',
    subtext: '#FFFFFF',
    primary: '#FFD600',
    primaryText: '#000000',
    border: '#FFFFFF',
    free: '#FFFFFF',
    full: '#FFFFFF',
    warnBg: '#FFD600',
    warnText: '#000000',
    highlight: '#1A1A1A',
  },
};

export const TEXT_SIZES = [
  { key: 'normal', scale: 1 },
  { key: 'medium', scale: 1.15 },
  { key: 'large', scale: 1.3 },
  { key: 'xlarge', scale: 1.5 },
];

// One type scale for the whole app (smallest text is 15).
export const TYPE = { small: 15, body: 17, heading: 20, title: 26, huge: 48 };

// Text size slider range (90% to 160%)
export const MIN_SCALE = 0.9;
export const MAX_SCALE = 1.6;
export const DEFAULT_SETTINGS = {
  textScale: 1,
  textSize: 0,
  mode: 'light',
  highContrast: false,
  language: 'en',
};

export function getTheme(settings) {
  const colors = settings.highContrast ? palettes.contrast : palettes[settings.mode] || palettes.light;
    const raw = settings.textScale || (TEXT_SIZES[settings.textSize] || TEXT_SIZES[0]).scale;
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, raw));
  return {
    colors,
    scale,
    fs: (n) => Math.round(n * scale),
    isContrast: settings.highContrast,
    isDark: settings.highContrast || settings.mode === 'dark',
  };
}
