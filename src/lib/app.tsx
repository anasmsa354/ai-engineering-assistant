import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getHealth } from './api'
import { NO_SERVER } from './env'
import { accountHistory, files, guestHistory, type History } from './store'
import { accountsEnabled, supabase } from './supabase'

type AiStatus = 'checking' | 'ready' | 'off'
export type Account = { id: string; email: string }

type AppState = {
  ai: AiStatus
  signInRequired: boolean
  /** false when a PDF has to be sent as an image. */
  readsPdf: boolean
  account: Account | null
  /** false until we know whether someone is signed in. */
  ready: boolean
  history: History
  /** Marks files on this device as belonging to a guest or to an account. */
  owner: string
  signOut: () => Promise<void>
}

const Ctx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [ai, setAi] = useState<AiStatus>('checking')
  const [signInRequired, setSignInRequired] = useState(false)
  const [readsPdf, setReadsPdf] = useState(true)
  const [account, setAccount] = useState<Account | null>(null)
  const [history, setHistory] = useState<History>(guestHistory)
  const [ready, setReady] = useState(!accountsEnabled)

  useEffect(() => {
    if (NO_SERVER) {
      import('./browserAi').then((m) => m.browserAiReady()).then((ok) => setAi(ok ? 'ready' : 'off'), () => setAi('off'))
      return
    }
    getHealth().then(
      (h) => {
        setAi(h.ai.configured ? 'ready' : 'off')
        setSignInRequired(h.signInRequired)
        setReadsPdf(h.ai.readsPdf)
      },
      () => setAi('off'),
    )
  }, [])

  useEffect(() => {
    if (!accountsEnabled) return
    let stop = () => {}
    let cancelled = false
    let current: string | null = null
    supabase().then(
      (db) => {
        if (cancelled) return
        const { data } = db.auth.onAuthStateChange((_event, session) => {
          const user = session?.user
          setAccount((old) => (user ? (old?.id === user.id ? old : { id: user.id, email: user.email ?? '' }) : null))
          // Token refreshes also land here. Only a different person means a different history.
          if ((user?.id ?? null) !== current) {
            current = user?.id ?? null
            setHistory(user ? accountHistory(db, user.id) : guestHistory)
          }
          setReady(true)
        })
        stop = () => data.subscription.unsubscribe()
      },
      () => setReady(true),
    )
    return () => {
      cancelled = true
      stop()
    }
  }, [])

  const signOut = useCallback(async () => {
    // Leave nothing behind on a shared computer.
    if (account) await files.removeOwnedBy(account.id)
    await (await supabase()).auth.signOut()
  }, [account])

  const value = useMemo(
    () => ({ ai, signInRequired, readsPdf, account, ready, history, owner: account?.id ?? 'guest', signOut }),
    [ai, signInRequired, readsPdf, account, ready, history, signOut],
  )
  return <Ctx value={value}>{children}</Ctx>
}

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp must be used inside AppProvider')
  return v
}

/** Object URL for a stored file. Cleans up after itself. */
export function useStoredFile(id: string | null | undefined) {
  const [state, setState] = useState<{ blob: Blob; url: string; mediaType: string } | null | undefined>(undefined)
  useEffect(() => {
    let url = ''
    let live = true
    setState(undefined)
    if (!id) return setState(null)
    files.get(id).then((f) => {
      if (!live) return
      if (!f) return setState(null)
      url = URL.createObjectURL(f.blob)
      setState({ blob: f.blob, url, mediaType: f.mediaType })
    })
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])
  return state
}
