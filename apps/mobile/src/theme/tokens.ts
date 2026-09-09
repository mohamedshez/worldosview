import { Platform } from 'react-native';

export const palette = {
  ink: '#050A14',
  navy: '#081321',
  panel: '#0D1B2C',
  panelRaised: '#12263B',
  line: '#20364B',
  lineStrong: '#31516D',
  text: '#F4F7FA',
  textMuted: '#91A5B8',
  gold: '#F5B942',
  goldSoft: '#FFD77A',
  cyan: '#4DD9F2',
  cyanSoft: '#A5EFFA',
  fire: '#FF7043',
  danger: '#FF5C6C',
  success: '#49D6A2',
  black: '#000000',
  scrim: 'rgba(5, 10, 20, 0.82)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

export const type = {
  sans: Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui' }),
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
} as const;

export const shadow = {
  shadowColor: palette.black,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.28,
  shadowRadius: 18,
  elevation: 8,
} as const;

export const OPENFREEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
