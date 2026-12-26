const locklabComponentsPlugin = {
  handler({ addComponents }) {
    addComponents({
      '.touch-target': {
        minHeight: '44px',
        minWidth: '44px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center'
      },
      '.btn-accent': {
        backgroundColor: 'var(--theme-primary)',
        backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.20), rgba(0, 0, 0, 0.08))',
        color: 'var(--theme-on-primary)',
        border: '1px solid var(--theme-primary)',
        borderRadius: 'var(--radius-control)',
        boxShadow: 'inset 0 1.5px 0 rgba(255, 255, 255, 0.44), 0 8px 20px var(--theme-primary-glow, rgba(124, 58, 237, 0.32))',
        transition: 'background-color 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
        '&:hover:not(:disabled)': {
          backgroundColor: 'var(--theme-primary-hover)'
        }
      },
      '.badge-accent': {
        backgroundColor: 'var(--theme-primary-container-strong, var(--theme-primary-container))',
        color: 'var(--theme-primary-on-container)',
        border: '1px solid var(--theme-primary-border)',
        borderRadius: 'var(--radius-pill)'
      },
      '.text-accent': {
        color: 'var(--theme-primary-on-container)'
      },
      '.border-accent': {
        borderColor: 'var(--theme-primary)'
      },
      '.surface-well': {
        backgroundColor: 'var(--theme-surface-highest, var(--theme-surface-well))',
        border: '1px solid transparent',
        borderRadius: 'var(--radius-inner)',
        boxShadow: 'inset 0 2px 6px var(--theme-well-inset, rgba(0, 0, 0, 0.25)), inset 0 -1px 0 var(--theme-specular-edge, rgba(255, 255, 255, 0.15))'
      },
      '.surface-nav': {
        transition: 'background-color 0.2s ease, border-color 0.2s ease'
      },
      '.surface-card': {
        borderRadius: 'var(--radius-card)',
        transition: 'box-shadow 0.15s ease, border-color 0.15s ease, transform 0.15s ease'
      }
    });
  },
  config: undefined
};

/** @type {import('tailwindcss').Config} */
const preset = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
          700: '#6d28d9',
          800: '#5b21b6',
          900: '#4c1d95',
          950: '#2e1065'
        }
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'Roboto', '"Segoe UI"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
      },
      borderRadius: {
        llCard: '26px',
        llInner: '18px',
        llChrome: '24px',
        llControl: '14px'
      }
    }
  },
  plugins: [locklabComponentsPlugin]
};

export default preset;
