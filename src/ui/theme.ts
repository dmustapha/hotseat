// File: src/ui/theme.ts
// Two palettes live in index.css (marked-script paper by default, dark lamp as the opt-in). The choice is a per-browser convenience, never a setting that leaves the machine.
export type Theme = 'dark' | 'paper'

export const THEME_KEY = 'hotseat.v1.theme'

/** A stored choice always wins. With none, the paper script: the look is the product's signature and the demo video must not change with the recording machine's display setting. */
export function resolveTheme(stored: string | null, _prefersLight?: boolean): Theme {
  return stored === 'dark' || stored === 'paper' ? stored : 'paper'
}

function readStored(): string | null {
  try {
    return localStorage.getItem(THEME_KEY)
  } catch {
    return null
  }
}

export function currentTheme(): Theme {
  const light = typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches
  return resolveTheme(readStored(), light)
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
}

export function chooseTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Private mode: the choice lasts for this page view only.
  }
  applyTheme(theme)
}
