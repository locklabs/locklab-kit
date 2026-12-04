import React from 'react';
import { Sun, Moon, Monitor, Sparkles, Layers, Square, Palette } from 'lucide-react';
import { useTheme } from '@locklabs/theme';

const COLOR_MODES = [
  { id: 'system', label: 'System', icon: Monitor },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon }
];

const DESIGN_STYLES = [
  { id: 'auto', label: 'Auto (OS)', icon: Monitor },
  { id: 'glass', label: 'Liquid Glass', icon: Sparkles },
  { id: 'material', label: 'Material 3', icon: Layers },
  { id: 'metro', label: 'Metro', icon: Square }
];

const DEFAULT_PALETTES = [
  { id: 'iris', label: 'Velvet Iris', swatch: '#5B21B6' },
  { id: 'shibuya', label: 'Shibuya Berry', swatch: '#9D174D' },
  { id: 'cobalt', label: 'Risograph Cobalt', swatch: '#1D4ED8' },
  { id: 'crimson', label: 'Gallery Crimson', swatch: '#BE123C' },
  { id: 'system', label: 'OS Accent (Monet)', swatch: '#0284c7' },
  { id: 'blue', label: 'Cobalt Blue', swatch: '#0369a1' },
  { id: 'green', label: 'Emerald', swatch: '#047857' },
  { id: 'orange', label: 'Amber', swatch: '#c2410c' },
  { id: 'purple', label: 'Amethyst', swatch: '#6d28d9' },
  { id: 'rose', label: 'Sunset Coral', swatch: '#be123c' }
];

export function AppearanceControlsSection({ palettes = DEFAULT_PALETTES }) {
  const { theme, resolvedTheme, setTheme, style, resolvedStyle, setStyle, palette, setPalette } = useTheme();

  return (
    <section aria-label="Dynamic platform appearance settings" className="surface-card border border-slate-200 dark:border-slate-800 p-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Palette className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>3-Axis Dynamic Platform Theming</span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Active: <strong>{resolvedTheme}</strong> · <strong>{resolvedStyle}</strong> · <strong>{palette}</strong>
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">1. Color Mode</p>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Color mode">
          {COLOR_MODES.map(m => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setTheme(m.id)}
                aria-pressed={theme === m.id}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition ${
                  theme === m.id ? 'btn-accent' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">2. Platform Design Language</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Platform design style">
          {DESIGN_STYLES.map(s => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStyle(s.id)}
                aria-pressed={style === s.id}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition ${
                  style === s.id ? 'btn-accent' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">3. Accent Palette</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Accent color palette">
          {palettes.map(p => (
            <button
              key={p.id}
              type="button"
              data-palette-swatch={p.id}
              onClick={() => setPalette(p.id)}
              aria-pressed={palette === p.id}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border transition ${
                palette === p.id ? 'border-accent badge-accent' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              <span className="locklab-circle w-3.5 h-3.5 shrink-0" style={{ backgroundColor: p.swatch }} aria-hidden="true" />
              <span className="truncate">{p.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default AppearanceControlsSection;
