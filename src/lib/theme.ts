import { useState } from 'react'

export type Theme = 'light' | 'dark' | 'auto'
type W = { applyTheme?: () => void; __theme?: string | null }

const read = (): Theme => {
  let v: string | null | undefined
  try {
    v = localStorage.getItem('theme')
  } catch {
    v = (window as W).__theme
  }
  return v === 'light' || v === 'dark' ? v : 'auto'
}

/** public/theme.js does the work, so the choice is already applied when the page appears. */
export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState(read)
  return [
    theme,
    (t) => {
      const value = t === 'auto' ? null : t
      ;(window as W).__theme = value
      try {
        if (value) localStorage.setItem('theme', value)
        else localStorage.removeItem('theme')
      } catch {
        /* kept in memory until the page closes */
      }
      ;(window as W).applyTheme?.()
      setTheme(t)
    },
  ]
}
