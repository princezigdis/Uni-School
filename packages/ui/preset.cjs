/** Shared Tailwind preset. Colours come from CSS variables injected at runtime from site_settings. */
module.exports = {
  theme: {
    extend: {
      colors: {
        primary: 'var(--color-primary)',
        'primary-hover': 'var(--color-primary-hover)',
        accent: 'var(--color-accent)',
        'accent-soft': 'var(--color-accent-soft)',
        gold: '#D97706',
        success: '#15803D', 'success-soft': '#DCFCE7',
        warning: '#B45309', 'warning-soft': '#FEF3C7',
        danger: '#DC2626', 'danger-soft': '#FEE2E2',
        canvas: '#F8FAFC', surface: '#FFFFFF', line: '#E2E8F0',
        ink: '#0F172A', muted: '#475569',
      },
      fontFamily: {
        heading: ['var(--font-heading)', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: { card: '12px', ctl: '8px' },
    },
  },
};
