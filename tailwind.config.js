/**
 * @type {import('tailwindcss').Config}
 * Tailwind v4 通过 src/index.css 的 @config 加载此文件。
 * 默认主题完整保留，页面可直接使用 p-4、rounded-2xl、border-slate-200 等工具类。
 */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // 语义化设计 Token（与 index.css :root CSS 变量对应）
      colors: {
        primary: 'var(--color-primary)',
        'primary-light': 'var(--color-primary-light)',
        'primary-dark': 'var(--color-primary-dark)',
        'primary-bg': 'var(--color-primary-bg)',
        info: 'var(--color-info)',
        success: 'var(--color-success)',
        warning: 'var(--color-warning)',
        error: 'var(--color-error)',
      },
      textColor: {
        primary: 'var(--color-primary)',
        'primary-light': 'var(--color-primary-light)',
        info: 'var(--color-info)',
        success: 'var(--color-success)',
        warning: 'var(--color-warning)',
        error: 'var(--color-error)',
        base: 'var(--color-text-primary)',
        muted: 'var(--color-text-secondary)',
        faint: 'var(--color-text-tertiary)',
        dim: 'var(--color-text-quaternary)',
      },
      backgroundColor: {
        base: 'var(--color-bg-base)',
        surface: 'var(--color-bg-container)',
        elevated: 'var(--color-bg-elevated)',
        layout: 'var(--color-bg-layout)',
        fill: 'var(--color-fill-light)',
        'fill-light': 'var(--color-fill-lighter)',
        'primary-bg': 'var(--color-primary-bg)',
      },
      borderColor: {
        base: 'var(--color-border)',
        subtle: 'var(--color-border-secondary)',
      },
      fontFamily: {
        sans: ['Fira Sans', 'Noto Sans SC', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Microsoft YaHei', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Consolas', 'monospace'],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        DEFAULT: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
      },
      spacing: {
        section: '24px',
        page: '32px',
      },
    },
  },
  plugins: [],
};
