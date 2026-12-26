import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext(null);

export const VALID_THEMES = ['light', 'dark', 'system'];
export const VALID_STYLES = ['auto', 'glass', 'material', 'metro'];
export const VALID_PALETTES = ['iris', 'shibuya', 'cobalt', 'crimson', 'system', 'purple', 'blue', 'green', 'orange', 'rose'];

export const PALETTE_LABELS = {
  iris: 'Velvet Iris',
  shibuya: 'Shibuya Berry',
  cobalt: 'Risograph Cobalt',
  crimson: 'Gallery Crimson',
  system: 'OS Accent (Monet)',
  purple: 'Amethyst',
  blue: 'Cobalt Blue',
  green: 'Emerald',
  orange: 'Amber',
  rose: 'Crimson Rose'
};

export const DARK_THEME_BG = {
  iris: '#0A0A10',
  shibuya: '#0B0912',
  cobalt: '#111017',
  crimson: '#0F0A0C',
  blue: '#10141a',
  green: '#101613',
  purple: '#131118',
  rose: '#161113',
  orange: '#141210'
};

export const LIGHT_THEME_BG = {
  iris: '#EFEFF7',
  shibuya: '#F2EFF9',
  cobalt: '#F7F1E5',
  crimson: '#F4EFEA',
  system: '#f8fafc'
};

function safeGet(key) {
  if (typeof window === 'undefined') return null;
  try { return localStorage.getItem(key); } catch { return null; }
}

function safeSet(key, val) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(key, val); } catch {}
}

export function getLuminance(r, g, b) {
  const [rs, gs, bs] = [r, g, b].map(c => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function clampMonetRgbForTheme(r, g, b, isDark) {
  let prR = r;
  let prG = g;
  let prB = b;

  if (!isDark) {
    const lum = getLuminance(prR, prG, prB);
    if (lum > 0.15) {
      const scale = Math.min(0.75, Math.max(0.45, Math.sqrt(0.3 / Math.max(lum, 0.001))));
      prR = Math.max(0, Math.min(255, Math.floor(r * scale)));
      prG = Math.max(0, Math.min(255, Math.floor(g * scale)));
      prB = Math.max(0, Math.min(255, Math.floor(b * scale)));
      while (getLuminance(prR, prG, prB) > 0.15 && (prR > 0 || prG > 0 || prB > 0)) {
        prR = Math.floor(prR * 0.94);
        prG = Math.floor(prG * 0.94);
        prB = Math.floor(prB * 0.94);
      }
    }
    return { prR, prG, prB, onPrimary: '#ffffff', onPrimarySubtle: 'rgba(255, 255, 255, 0.88)' };
  }

  let safety = 0;
  while (getLuminance(prR, prG, prB) < 0.36 && safety < 24) {
    prR = Math.min(255, Math.ceil(prR + (255 - prR) * 0.25));
    prG = Math.min(255, Math.ceil(prG + (255 - prG) * 0.25));
    prB = Math.min(255, Math.ceil(prB + (255 - prB) * 0.25));
    safety++;
  }
  const adjLum = getLuminance(prR, prG, prB);
  const onPrimary = adjLum > 0.35 ? '#082f49' : '#ffffff';
  return {
    prR,
    prG,
    prB,
    onPrimary,
    onPrimarySubtle: adjLum > 0.35 ? 'rgba(8, 47, 73, 0.85)' : 'rgba(255, 255, 255, 0.88)'
  };
}

export function updateStatusBarTheme(isDark, effectiveStyle, currentPalette, defaultPalette = 'iris') {
  if (typeof document === 'undefined') return DARK_THEME_BG[defaultPalette] || '#0A0A10';
  let color = DARK_THEME_BG[defaultPalette] || '#0A0A10';

  if (isDark) {
    if (effectiveStyle === 'metro') {
      color = '#0c0c0c';
    } else if (currentPalette === 'system') {
      const monetPrimary = document.documentElement.style.getPropertyValue('--monet-primary');
      const m = monetPrimary && monetPrimary.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
      if (m) {
        const r = Math.min(255, Math.round(18 * 0.92 + parseInt(m[1], 10) * 0.08));
        const g = Math.min(255, Math.round(18 * 0.92 + parseInt(m[2], 10) * 0.08));
        const b = Math.min(255, Math.round(22 * 0.92 + parseInt(m[3], 10) * 0.08));
        color = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
      } else {
        color = '#121418';
      }
    } else {
      color = DARK_THEME_BG[currentPalette] || DARK_THEME_BG[defaultPalette] || '#0A0A10';
    }
  } else if (effectiveStyle === 'metro') {
    color = '#ffffff';
  } else {
    color = LIGHT_THEME_BG[currentPalette] || '#ffffff';
  }

  const metas = document.querySelectorAll('meta[name="theme-color"]');
  if (metas.length === 0) {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    meta.setAttribute('content', color);
    document.head.appendChild(meta);
  } else {
    metas.forEach(m => m.setAttribute('content', color));
  }
  return color;
}

function applyM3Baseline(isDark) {
  if (typeof document === 'undefined') return;
  const s = document.documentElement.style;
  if (!isDark) {
    s.setProperty('--monet-primary', '#0284c7');
    s.setProperty('--monet-primary-hover', '#0369a1');
    s.setProperty('--monet-on-primary', '#ffffff');
    s.setProperty('--monet-on-primary-subtle', 'rgba(255, 255, 255, 0.88)');
    s.setProperty('--monet-primary-container', 'rgba(2, 132, 199, 0.14)');
    s.setProperty('--monet-primary-container-subtle', 'rgba(2, 132, 199, 0.07)');
    s.setProperty('--monet-primary-on-container', '#075985');
    s.setProperty('--monet-primary-border', 'rgba(2, 132, 199, 0.35)');
  } else {
    s.setProperty('--monet-primary', '#38bdf8');
    s.setProperty('--monet-primary-hover', '#7dd3fc');
    s.setProperty('--monet-on-primary', '#082f49');
    s.setProperty('--monet-on-primary-subtle', 'rgba(8, 47, 73, 0.85)');
    s.setProperty('--monet-primary-container', 'rgba(56, 189, 248, 0.18)');
    s.setProperty('--monet-primary-container-subtle', 'rgba(56, 189, 248, 0.08)');
    s.setProperty('--monet-primary-on-container', '#bae6fd');
    s.setProperty('--monet-primary-border', 'rgba(56, 189, 248, 0.35)');
  }
}

function applyMonetPalette(isDark) {
  if (typeof document === 'undefined') return;
  const s = document.documentElement.style;
  try {
    const probe = document.createElement('div');
    probe.style.cssText = 'color: AccentColor !important; display: none;';
    document.documentElement.appendChild(probe);
    const computed = window.getComputedStyle(probe).color;
    document.documentElement.removeChild(probe);

    const m = computed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!m) { applyM3Baseline(isDark); return; }
    const [r, g, b] = [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)];
    if ((r > 240 && g > 240 && b > 240) || (r < 15 && g < 15 && b < 15) || (Math.abs(r - g) < 10 && Math.abs(g - b) < 10)) {
      applyM3Baseline(isDark);
      return;
    }

    const { prR, prG, prB, onPrimary, onPrimarySubtle } = clampMonetRgbForTheme(r, g, b, isDark);
    s.setProperty('--monet-primary', `rgb(${prR}, ${prG}, ${prB})`);
    s.setProperty('--monet-primary-hover', isDark
      ? `rgb(${Math.min(255, Math.round(prR * 1.15))}, ${Math.min(255, Math.round(prG * 1.15))}, ${Math.min(255, Math.round(prB * 1.15))})`
      : `rgb(${Math.round(prR * 0.85)}, ${Math.round(prG * 0.85)}, ${Math.round(prB * 0.85)})`);
    s.setProperty('--monet-on-primary', onPrimary);
    s.setProperty('--monet-on-primary-subtle', onPrimarySubtle);
    s.setProperty('--monet-primary-container', `rgba(${prR}, ${prG}, ${prB}, ${isDark ? 0.18 : 0.14})`);
    s.setProperty('--monet-primary-container-subtle', `rgba(${prR}, ${prG}, ${prB}, ${isDark ? 0.09 : 0.07})`);
    s.setProperty('--monet-primary-on-container', `rgb(${prR}, ${prG}, ${prB})`);
    s.setProperty('--monet-primary-border', `rgba(${prR}, ${prG}, ${prB}, ${isDark ? 0.38 : 0.35})`);
  } catch {
    applyM3Baseline(isDark);
  }
}

function clearMonetOverrides() {
  if (typeof document === 'undefined') return;
  const s = document.documentElement.style;
  [
    '--monet-primary', '--monet-primary-hover', '--monet-on-primary', '--monet-on-primary-subtle',
    '--monet-primary-container', '--monet-primary-container-subtle', '--monet-primary-on-container', '--monet-primary-border'
  ].forEach(p => s.removeProperty(p));
}

export function detectPlatformStyle(userAgent) {
  const hasExplicitUa = typeof userAgent === 'string';
  if (!hasExplicitUa && typeof navigator === 'undefined') return 'material';
  const ua = hasExplicitUa ? userAgent : (navigator.userAgent || '');
  if (/iPad|iPhone|iPod|Macintosh/.test(ua) && (hasExplicitUa || typeof window === 'undefined' || !window.MSStream)) return 'glass';
  if (/Windows NT/.test(ua)) return 'metro';
  return 'material';
}

export function ThemeProvider({
  children,
  storagePrefix = 'locklab',
  defaultTheme = 'system',
  defaultStyle = 'auto',
  defaultPalette = 'iris'
}) {
  const safeDefaultTheme = VALID_THEMES.includes(defaultTheme) ? defaultTheme : 'system';
  const safeDefaultStyle = VALID_STYLES.includes(defaultStyle) ? defaultStyle : 'auto';
  const safeDefaultPalette = VALID_PALETTES.includes(defaultPalette) ? defaultPalette : 'iris';

  const themeKey = `${storagePrefix}_theme`;
  const styleKey = `${storagePrefix}_style`;
  const paletteKey = `${storagePrefix}_palette`;

  const [theme, setThemeState] = useState(() => {
    const saved = safeGet(themeKey);
    return saved && VALID_THEMES.includes(saved) ? saved : safeDefaultTheme;
  });

  const [style, setStyleState] = useState(() => {
    const saved = safeGet(styleKey);
    return saved && VALID_STYLES.includes(saved) ? saved : safeDefaultStyle;
  });

  const [palette, setPaletteState] = useState(() => {
    const saved = safeGet(paletteKey);
    if (saved && VALID_PALETTES.includes(saved)) return saved;
    if (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '')) return 'system';
    return safeDefaultPalette;
  });

  const [resolvedTheme, setResolvedTheme] = useState(() => {
    if (typeof window === 'undefined') return 'dark';
    const saved = safeGet(themeKey);
    const activeTheme = saved && VALID_THEMES.includes(saved) ? saved : safeDefaultTheme;
    if (activeTheme === 'light' || activeTheme === 'dark') return activeTheme;
    try { return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch { return 'dark'; }
  });

  const [resolvedStyle, setResolvedStyle] = useState(() => {
    const saved = safeGet(styleKey);
    if (saved === 'glass' || saved === 'material' || saved === 'metro') return saved;
    if (safeDefaultStyle !== 'auto') return safeDefaultStyle;
    return detectPlatformStyle();
  });

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const isDark = theme === 'system' ? window.matchMedia('(prefers-color-scheme: dark)').matches : theme === 'dark';
      setResolvedTheme(isDark ? 'dark' : 'light');
      root.style.colorScheme = isDark ? 'dark' : 'light';
      root.classList.toggle('dark', isDark);
      root.classList.toggle('light', !isDark);
      updateStatusBarTheme(isDark, resolvedStyle, palette, safeDefaultPalette);
    };
    apply();
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    return undefined;
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    const effective = style === 'auto' ? detectPlatformStyle() : style;
    setResolvedStyle(effective);
    root.classList.remove('style-glass', 'style-material', 'style-metro');
    root.classList.add(`style-${effective}`);
    updateStatusBarTheme(resolvedTheme === 'dark', effective, palette, safeDefaultPalette);
  }, [style, resolvedTheme, palette, safeDefaultPalette]);

  useEffect(() => {
    const root = document.documentElement;
    Array.from(root.classList).filter(c => c.startsWith('palette-')).forEach(c => root.classList.remove(c));
    root.classList.add(`palette-${palette}`);
    if (palette === 'system') {
      root.classList.add('material-you');
      applyMonetPalette(resolvedTheme === 'dark');
    } else {
      root.classList.remove('material-you');
      clearMonetOverrides();
    }
    updateStatusBarTheme(resolvedTheme === 'dark', resolvedStyle, palette, safeDefaultPalette);
  }, [palette, resolvedTheme, resolvedStyle, safeDefaultPalette]);

  const setTheme = next => {
    const safe = VALID_THEMES.includes(next) ? next : safeDefaultTheme;
    setThemeState(safe);
    safeSet(themeKey, safe);
  };

  const setStyle = next => {
    const safe = VALID_STYLES.includes(next) ? next : safeDefaultStyle;
    setStyleState(safe);
    safeSet(styleKey, safe);
  };

  const setPalette = next => {
    const safe = VALID_PALETTES.includes(next) ? next : safeDefaultPalette;
    setPaletteState(safe);
    safeSet(paletteKey, safe);
  };

  const toggleTheme = () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        setTheme,
        toggleTheme,
        style,
        resolvedStyle,
        setStyle,
        palette,
        setPalette,
        paletteLabel: PALETTE_LABELS[palette] || palette
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
