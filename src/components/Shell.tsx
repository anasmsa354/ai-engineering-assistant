import { Download, FolderClock, Info, Menu, Monitor, Moon, PanelLeft, ScanSearch, Sparkles, SquarePen, Sun, UserRound, X } from 'lucide-react'
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useApp } from '@/lib/app'
import { useInstall } from '@/lib/install'
import { onHistoryChange } from '@/lib/store'
import { accountsEnabled } from '@/lib/supabase'
import { useTheme, type Theme } from '@/lib/theme'
import type { Conversation } from '@/lib/types'

export function Mark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden>
      <rect width="32" height="32" rx="7" className="fill-navy" />
      <path d="M8 7h7v10h9v8H8z" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M19 7h6M19 11h6" stroke="#6ea0ff" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

const THEMES: [Theme, string, typeof Sun][] = [
  ['light', 'Light', Sun],
  ['dark', 'Dark', Moon],
  ['auto', 'Automatic', Monitor],
]

export function ThemeSwitch() {
  const [theme, setTheme] = useTheme()
  return (
    <div className="grid grid-cols-3 rounded-control bg-line/60 p-1" role="radiogroup" aria-label="Appearance">
      {THEMES.map(([id, label, Icon]) => (
        <button
          key={id}
          role="radio"
          aria-checked={theme === id}
          aria-label={label}
          title={label}
          onClick={() => setTheme(id)}
          className="grid h-9 min-w-10 place-items-center rounded-[7px] text-slate transition-colors hover:text-ink aria-checked:bg-paper aria-checked:text-ink aria-checked:shadow-[0_1px_2px_rgb(0_0_0/0.2)]"
        >
          <Icon className="size-4.5" aria-hidden />
        </button>
      ))}
    </div>
  )
}

const item =
  'flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-left font-medium text-ink transition-colors hover:bg-line/50 aria-[current=page]:bg-line/70'

/** One icon-only button, used when the sidebar is folded. */
function FoldedTheme() {
  const [theme, setTheme] = useTheme()
  const i = THEMES.findIndex(([id]) => id === theme)
  const [, label, Icon] = THEMES[i]!
  const next = THEMES[(i + 1) % THEMES.length]!
  return (
    <button className={`${item} justify-center px-0`} onClick={() => setTheme(next[0])} aria-label={`Appearance: ${label}. Change to ${next[1]}`} title={`Appearance: ${label}`}>
      <Icon className="size-5" aria-hidden />
    </button>
  )
}

function SidebarContent({ folded = false, onFold, onClose }: { folded?: boolean; onFold?: () => void; onClose?: () => void }) {
  const { history, ready, account } = useApp()
  const { pathname } = useLocation()
  const install = useInstall()
  const [chats, setChats] = useState<Conversation[]>([])

  useEffect(() => {
    if (!ready) return
    const load = () => history.list('conversations').then(setChats, () => {})
    void load()
    return onHistoryChange(load)
  }, [history, ready])

  const row = (icon: ReactNode, label: string) => (
    <>
      {icon}
      <span className={folded ? 'sr-only' : 'truncate'}>{label}</span>
    </>
  )
  const cls = folded ? `${item} justify-center px-0` : item
  const link = (to: string, Icon: typeof Info, label: string) => (
    <NavLink to={to} end className={cls} title={folded ? label : undefined}>
      {row(<Icon className="size-5 shrink-0" aria-hidden />, label)}
    </NavLink>
  )

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className={`flex h-16 shrink-0 items-center gap-2 px-3 ${folded ? 'justify-center' : ''}`}>
        {!folded && (
          <Link to="/" className="flex min-w-0 flex-1 items-center gap-2.5 font-display text-lg font-semibold leading-[1.05]">
            <Mark />
            <span>AI Engineering Assistant</span>
          </Link>
        )}
        <button
          className="grid size-11 shrink-0 place-items-center rounded-control text-slate hover:bg-line/50 hover:text-ink"
          onClick={onFold ?? onClose}
          aria-label={onClose ? 'Close menu' : folded ? 'Open sidebar' : 'Close sidebar'}
          title={onClose ? undefined : folded ? 'Open sidebar' : 'Close sidebar'}
        >
          {onClose ? <X className="size-5" /> : <PanelLeft className="size-5" />}
        </button>
      </div>

      <nav className="grid gap-0.5 px-2" aria-label="Main">
        {link('/', SquarePen, 'New chat')}
        {link('/check', ScanSearch, 'Check a drawing')}
        {link('/dashboard', FolderClock, 'Your work')}
        {link('/demo', Sparkles, 'Demo')}
      </nav>

      <div className="mt-5 min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {!folded && (
          <nav aria-label="Recent chats">
            <h2 className="px-3 pb-1.5 font-sans text-[15px] font-medium text-slate">Recent chats</h2>
            {chats.length === 0 && <p className="px-3 text-[15px] text-slate">Your chats will be listed here.</p>}
            <ul>
              {chats.slice(0, 40).map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/tutor/${c.id}`}
                    aria-current={pathname === `/tutor/${c.id}` ? 'page' : undefined}
                    className="block truncate rounded-control px-3 py-2 text-[16px] leading-6 hover:bg-line/50 aria-[current=page]:bg-line/70 aria-[current=page]:font-medium"
                  >
                    {c.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>

      <div className="grid shrink-0 gap-0.5 border-t border-line p-2">
        {install && (
          <button className={cls} onClick={install.run} title={folded ? install.label : undefined}>
            {row(<Download className="size-5 shrink-0" aria-hidden />, install.label)}
          </button>
        )}
        {accountsEnabled && link('/account', UserRound, account ? account.email : 'Sign in')}
        {link('/about', Info, 'About this project')}
        {folded ? (
          <FoldedTheme />
        ) : (
          <div className="px-1 pt-1.5">
            <ThemeSwitch />
          </div>
        )}
      </div>
    </div>
  )
}

const readFolded = () => {
  try {
    return localStorage.getItem('sidebar') === 'folded'
  } catch {
    return false
  }
}

/** The frame around every app page. It stays in place while pages change. */
export function Shell() {
  const [folded, setFolded] = useState(readFolded)
  const [open, setOpen] = useState(false)
  const drawer = useRef<HTMLDialogElement>(null)
  const { pathname, search } = useLocation()

  useEffect(() => setOpen(false), [pathname, search])
  useEffect(() => {
    const d = drawer.current
    if (open && !d?.open) d?.showModal()
    if (!open && d?.open) d.close()
  }, [open])

  const fold = () => {
    setFolded(!folded)
    try {
      localStorage.setItem('sidebar', folded ? 'open' : 'folded')
    } catch {
      /* not remembered */
    }
  }

  return (
    <div className="lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:bg-paper focus:px-3 focus:py-2">
        Skip to content
      </a>
      <aside className={`sticky top-0 hidden h-dvh shrink-0 border-r border-line transition-[width] duration-200 lg:block ${folded ? 'w-[68px]' : 'w-[276px]'}`}>
        <SidebarContent folded={folded} onFold={fold} />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper px-2 lg:hidden">
        <button className="grid size-11 place-items-center rounded-control hover:bg-surface" onClick={() => setOpen(true)} aria-label="Open menu">
          <Menu className="size-5.5" />
        </button>
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold">
          <Mark className="size-7" /> AI Engineering Assistant
        </Link>
        <Link to="/" className="grid size-11 place-items-center rounded-control hover:bg-surface" aria-label="New chat">
          <SquarePen className="size-5" />
        </Link>
      </header>
      <dialog
        ref={drawer}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === drawer.current && setOpen(false)}
        aria-label="Menu"
        className="m-0 h-dvh max-h-none w-[min(86vw,320px)] max-w-none text-ink backdrop:bg-navy-deep/50 open:animate-[slide_180ms_ease-out]"
      >
        {open && <SidebarContent onClose={() => setOpen(false)} />}
      </dialog>

      <div className="min-w-0 flex-1">
        <Suspense fallback={<div className="min-h-[60dvh]" />}>
          <Outlet />
        </Suspense>
      </div>
    </div>
  )
}

/** One page inside the shell. */
export function AppPage({ title, children }: { title: string; children: ReactNode }) {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = title === 'AI Engineering Assistant' ? title : `${title} | AI Engineering Assistant`
  }, [title])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <main id="main" tabIndex={-1} style={{ outline: 'none' }}>
      {children}
    </main>
  )
}
