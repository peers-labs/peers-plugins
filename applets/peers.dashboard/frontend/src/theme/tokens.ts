/**
 * Dashboard design tokens for the ReactLynx surface.
 *
 * This module is framework-free (no React/Lynx/DOM imports) so it is the
 * single visual source shared by every Lynx route and can later be consumed by
 * a React-DOM skin or generated into CSS variables.
 *
 * Values are aligned with the authoritative `@peers-touch/ui-tokens`
 * north-star light theme (peers-android/packages/ui/tokens/src/north-star-theme.ts
 * + geometry). The north-star contract is intentional: the canvas is ~95%
 * neutral paper/ash and pine `#2f6a50` is a SINGLE accent touch point, never a
 * card fill or solid green border. Semantic colors are independent of brand.
 *
 * The applet is self-contained (git-tap installs do not resolve sibling
 * workspace packages), so the token VALUES are vendored here with provenance;
 * when `@peers-touch/ui-tokens` is published, this module should re-export it.
 */

export const color = {
  canvas: '#f4f5f4',
  surface: '#ffffff',
  subtle: '#eef0f0',
  raised: '#ffffff',

  text: '#171a1c',
  secondary: '#5d6368',
  muted: '#8a9096',

  // Near-ink action capsule: dominant actions win by weight, not brand hue.
  primary: '#1a1d20',
  primaryHover: '#2b2f33',
  onPrimary: '#ffffff',
  primarySubtle: 'rgba(26,29,32,0.08)',

  border: 'rgba(22,26,24,0.10)',
  borderStrong: 'rgba(22,26,24,0.18)',

  // Pine brand accent — small touch points only.
  accent: '#2f6a50',
  accentHover: '#35775b',
  onAccent: '#ffffff',
  accentSubtle: 'rgba(47,106,80,0.12)',

  success: '#1f7d52',
  warning: '#9a5f00',
  danger: '#c0392f',
  info: '#2469a8',

  successSubtle: '#eaf7ef',
  warningSubtle: '#fff5e1',
  dangerSubtle: '#fceeee',
  infoSubtle: '#eaf3fc',

  scrim: 'rgba(17,20,18,0.40)',
  focus: 'rgba(47,106,80,0.34)',
  white: '#ffffff',
} as const;

export const space = {
  xxs: '4px',
  xs: '8px',
  sm: '12px',
  md: '16px',
  lg: '20px',
  xl: '24px',
  xxl: '32px',
} as const;

export const radius = {
  xs: '5px',
  sm: '8px',
  md: '11px',
  lg: '16px',
  xl: '20px',
  '2xl': '22px',
  full: '999px',
} as const;

export const control = {
  compact: '28px',
  normal: '36px',
  comfortable: '44px',
} as const;

export const typography = {
  fontFamily:
    'Manrope, -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Segoe UI", sans-serif',
  monoFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  body: '14px',
  small: '12px',
  caption: '11px',
  title: '16px',
  heading: '20px',
  weightRegular: '400',
  weightMedium: '500',
  weightStrong: '600',
  lineHeight: 1.5,
} as const;

export const motion = {
  fast: '100ms',
  normal: '200ms',
  overlay: '240ms',
  emphasizedEase: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

/** Semantic status tone mapping used by badges and rows. */
export const statusTone = {
  active: { bg: color.successSubtle, text: color.success },
  warn: { bg: color.warningSubtle, text: color.warning },
  danger: { bg: color.dangerSubtle, text: color.danger },
  neutral: { bg: color.subtle, text: color.secondary },
} as const;

export type DashboardTokenColor = typeof color;
