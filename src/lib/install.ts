import { useEffect, useState } from 'react'
import { hostUse, STATIC } from './env'

type PromptEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
type Desktop = {
  install?: { state(): Promise<string>; request(): Promise<string>; open?(): Promise<string> }
  app?: { dock: { setIcon(png: string): Promise<unknown> } }
}

// The browser can offer installation before React has started, so listen straight away.
let offered: PromptEvent | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  offered = e as PromptEvent
  tell()
})
addEventListener('appinstalled', () => {
  offered = null
  tell()
})

/** The app's own icon, for the installed window. */
function drawIcon() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.scale(8, 8)
  g.fillStyle = '#0b2145'
  g.fillRect(0, 0, 32, 32)
  g.lineWidth = 2.2
  g.lineJoin = g.lineCap = 'round'
  g.strokeStyle = '#fff'
  g.stroke(new Path2D('M8 7h7v10h9v8H8z'))
  g.strokeStyle = '#6ea0ff'
  g.stroke(new Path2D('M19 7h6M19 11h6'))
  return c.toDataURL('image/png')
}

/** A label and an action when this device can install the app. Otherwise null, and no button is shown. */
export function useInstall(): { label: string; run: () => void } | null {
  const [action, setAction] = useState<{ label: string; run: () => void } | null>(null)
  useEffect(() => {
    let live = true
    if (STATIC) {
      void hostUse('desktop').then(async (d) => {
        const desktop = d as Desktop | null
        desktop?.app?.dock.setIcon(drawIcon()).catch(() => {})
        const install = desktop?.install
        if (!install || desktop.app) return
        const refresh = async () => {
          const state = await install.state().catch(() => 'unavailable')
          if (!live) return
          if (state === 'available') setAction({ label: 'Install app', run: () => void install.request().then(refresh, () => {}) })
          else if (state === 'installed' && install.open) setAction({ label: 'Open installed app', run: () => void install.open!().catch(() => {}) })
          else setAction(null)
        }
        await refresh()
      })
      return () => {
        live = false
      }
    }
    const update = () =>
      setAction(
        offered && {
          label: 'Install app',
          run: () => {
            const e = offered
            offered = null
            void e?.prompt().then(update, update)
          },
        },
      )
    update()
    listeners.add(update)
    return () => void listeners.delete(update)
  }, [])
  return action
}
