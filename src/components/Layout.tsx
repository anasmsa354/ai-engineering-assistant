import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Mark, ThemeSwitch } from './Shell'

/** The frame of the public “About” page. App pages use Shell instead. */
export function SitePage({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = title
    window.scrollTo(0, 0)
  }, [title])
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-paper">
        <div className="wrap flex h-16 items-center justify-between gap-3">
          <Link to="/" className="flex min-w-0 items-center gap-2.5 font-display text-xl font-semibold leading-none">
            <Mark className="size-9" />
            <span className="hidden sm:inline">AI Engineering Assistant</span>
          </Link>
          <div className="flex items-center gap-3">
            <ThemeSwitch />
            <Link to="/" className="btn btn-primary whitespace-nowrap">
              Open the app
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t border-line bg-surface">
        <p className="wrap py-10 text-[16px] text-slate">
          <span className="block max-w-[66ch]">
            A CS100 university project. The AI can make mistakes, so treat its feedback as a study aid and follow your instructor’s rules about using AI. It is
            not an official grade.
          </span>
        </p>
      </footer>
    </div>
  )
}
