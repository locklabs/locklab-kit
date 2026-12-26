import type * as React from 'react';

export type LockLabThemeMode = 'light' | 'dark' | 'system';
export type LockLabPlatformStyle = 'auto' | 'glass' | 'material' | 'metro';
export type LockLabPalette =
  | 'iris'
  | 'shibuya'
  | 'cobalt'
  | 'crimson'
  | 'system'
  | 'blue'
  | 'green'
  | 'orange'
  | 'purple'
  | 'rose';

export const VALID_THEMES: readonly LockLabThemeMode[];
export const VALID_STYLES: readonly LockLabPlatformStyle[];
export const VALID_PALETTES: readonly LockLabPalette[];
export const PALETTE_LABELS: Record<LockLabPalette, string>;
export const DARK_THEME_BG: Record<string, string>;
export const LIGHT_THEME_BG: Record<string, string>;

export interface ThemeContextValue {
  theme: LockLabThemeMode;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: LockLabThemeMode) => void;
  toggleTheme: () => void;
  style: LockLabPlatformStyle;
  resolvedStyle: 'glass' | 'material' | 'metro';
  setStyle: (style: LockLabPlatformStyle) => void;
  palette: LockLabPalette;
  setPalette: (palette: LockLabPalette) => void;
  paletteLabel: string;
}

export interface ThemeProviderProps {
  children?: React.ReactNode;
  storagePrefix?: string;
  defaultTheme?: LockLabThemeMode;
  defaultStyle?: LockLabPlatformStyle;
  defaultPalette?: LockLabPalette;
}

export function ThemeProvider(props: ThemeProviderProps): React.ReactElement;
export function useTheme(): ThemeContextValue;
export function getLuminance(r: number, g: number, b: number): number;
export function clampMonetRgbForTheme(
  r: number,
  g: number,
  b: number,
  isDark: boolean
): { prR: number; prG: number; prB: number; onPrimary: string; onPrimarySubtle: string };
export function updateStatusBarTheme(
  isDark: boolean,
  effectiveStyle?: string,
  currentPalette?: string,
  defaultPalette?: string
): string;
export function detectPlatformStyle(userAgent?: string): 'glass' | 'material' | 'metro';
export function buildThemeBootScript(options?: {
  storagePrefix?: string;
  defaultTheme?: LockLabThemeMode;
  defaultStyle?: LockLabPlatformStyle;
  defaultPalette?: LockLabPalette;
}): string;
