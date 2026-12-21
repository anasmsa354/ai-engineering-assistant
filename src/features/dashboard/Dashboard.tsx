import { MessageCircle, ScanSearch, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AppPage } from '@/components/Shell'
import { AiOff } from '@/components/AiOff'
import { Dialog, Notice } from '@/components/ui'
import { verdictLabel, verdictLook } from '@/features/results/ReviewReport'
import { useApp } from '@/lib/app'
import { removeWithFiles, type Kind } from '@/lib/store'
import { TOPICS } from '@/lib/topics'
import type { Conversation, ReviewRecord } from '@/lib/types'

export const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Dashboard() {
  const { ai, history, ready, account } = useApp()
  const [chats, setChats] = useState<Conversation[] | null>(null)
  const [checks, setChecks] = useState<ReviewRecord[] | null>(null)
  const [error, setError] = useState('')
  const [toDelete, setToDelete] = useState<{ kind: Kind; id: string; name: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const [c, r] = await Promise.all([history.list('conversations'), history.list('reviews')])
      setChats(c)
      setChecks(r)
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }, [history])
  useEffect(() => {
    if (ready) void load()
  }, [ready, load])

  const remove = async () => {
    if (!toDelete) return
    setToDelete(null)
    try {
      await removeWithFiles(history, toDelete.kind, toDelete.id)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const returning = !!(chats?.length || checks?.length)
  const row = 'flex min-h-14 items-center gap-2 border-b border-line last:border-0'
  const del = 'grid size-11 shrink-0 place-items-center rounded-control text-slate hover:bg-surface hover:text-bad'

  return (
    <AppPage title="Your work">
      <div className="wrap grid gap-12 py-10 lg:py-14">
        <div>
          <h1 className="text-4xl sm:text-5xl">{returning ? 'Welcome back' : 'Welcome'}</h1>
          <p className="mt-3 text-lg text-slate">
            {returning ? 'Pick up where you left off, or start something new.' : 'Stuck on a topic, or ready to check a finished drawing?'}
          </p>
          {ai === 'off' && (
            <div className="mt-5 max-w-3xl">
              <AiOff what="The AI" />
            </div>
          )}
          {error && (
            <div className="mt-5 max-w-3xl">
              <Notice tone="bad">
                {error}{' '}
                <button className="font-medium underline" onClick={load}>
                  Try again
                </button>
              </Notice>
            </div>
          )}
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Link to="/" className="group grid content-between gap-8 rounded-card bg-navy p-6 text-white transition-colors hover:bg-navy-deep sm:p-8">
            <MessageCircle className="size-9 text-[#8db4ff]" aria-hidden />
            <span>
              <span className="block font-display text-3xl font-semibold leading-tight">Start a tutoring session</span>
              <span className="mt-2 block text-white/80">Say what is confusing. Work through it one step at a time.</span>
            </span>
          </Link>
          <Link to="/check" className="group grid content-between gap-8 rounded-card border border-line bg-surface p-6 transition-colors hover:border-blue sm:p-8">
            <ScanSearch className="size-9 text-link" aria-hidden />
            <span>
              <span className="block font-display text-3xl font-semibold leading-tight">Check a drawing</span>
              <span className="mt-2 block text-slate">Upload finished work as JPG, PNG or PDF and see what to review.</span>
            </span>
          </Link>
        </div>

        <div className="grid items-start gap-10 lg:grid-cols-2">
          <section>
            <h2 className="mb-2 text-2xl">Recent conversations</h2>
            {chats?.length === 0 && <p className="text-slate">Nothing yet. Your tutoring sessions will be listed here.</p>}
            <ul>
              {chats?.slice(0, 6).map((c) => (
                <li key={c.id} className={row}>
                  <Link to={`/tutor/${c.id}`} className="min-w-0 flex-1 py-2.5 hover:text-link-strong">
                    <span className="block truncate font-medium">{c.title}</span>
                    <span className="text-[15px] text-slate">{when(c.updatedAt)}</span>
                  </Link>
                  <button className={del} aria-label={`Delete conversation: ${c.title}`} onClick={() => setToDelete({ kind: 'conversations', id: c.id, name: c.title })}>
                    <Trash2 className="size-5" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="mb-2 text-2xl">Recent drawing checks</h2>
            {checks?.length === 0 && <p className="text-slate">Nothing yet. Drawings you check will be listed here.</p>}
            <ul>
              {checks?.slice(0, 6).map((r) => (
                <li key={r.id} className={row}>
                  <Link to={`/results/${r.id}`} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 py-2.5 hover:text-link-strong">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{r.fileName}</span>
                      <span className="text-[15px] text-slate">
                        {r.category}, {when(r.updatedAt)}
                      </span>
                    </span>
                    <span className={`rounded-md px-2 py-0.5 text-[15px] font-semibold ${verdictLook(r.review)}`}>{verdictLabel(r.review)}</span>
                  </Link>
                  <button className={del} aria-label={`Delete check: ${r.fileName}`} onClick={() => setToDelete({ kind: 'reviews', id: r.id, name: r.fileName })}>
                    <Trash2 className="size-5" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section>
          <h2 className="mb-4 text-2xl">Topics students often ask about</h2>
          <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {TOPICS.map((t) => (
              <li key={t.title} className="border-t border-line">
                <Link to={`/?start=${encodeURIComponent(t.start)}`} className="block py-4 hover:text-link-strong">
                  <span className="block font-display text-xl font-semibold">{t.title}</span>
                  <span className="text-slate">{t.about}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <p className="max-w-[72ch] text-[16px] text-slate">
          {account
            ? 'Your conversations and results are saved to your account. Drawings stay on this device and are removed from it when you sign out.'
            : 'Your history and drawings are kept only in this browser. A drawing is sent to the AI service when you check it. This site does not keep a copy.'}
        </p>
      </div>

      <Dialog open={!!toDelete} title="Delete this?" onClose={() => setToDelete(null)}>
        <p className="[overflow-wrap:anywhere]">
          “{toDelete?.name}” and its files will be removed. You can’t undo this.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button className="btn bg-bad-solid text-white" onClick={remove}>
            Delete
          </button>
          <button className="btn btn-second" onClick={() => setToDelete(null)}>
            Keep it
          </button>
        </div>
      </Dialog>
    </AppPage>
  )
}
