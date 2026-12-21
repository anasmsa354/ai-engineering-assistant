import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { STATIC } from './lib/env'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && !STATIC && 'serviceWorker' in navigator) {
  addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
