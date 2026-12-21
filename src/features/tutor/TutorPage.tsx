import { PanelRight, PenLine, ScanSearch, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { AiOff } from '@/components/AiOff'
import { AppPage } from '@/components/Shell'
import { Dialog, Notice, Thinking } from '@/components/ui'
import { useApp } from '@/lib/app'
import { TOPICS } from '@/lib/topics'
import type { ReviewRecord } from '@/lib/types'
import { ChatThread, Composer, LearnerPanel } from './Chat'
import { newConversation, useTutor } from './useTutor'

const greeting = () => {
  const h = new Date().getHours()
  return h < 5 ? 'Working late?' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

/** The first screen of the app: a new chat, or an open one. */
export default function TutorPage() {
  const { id } = useParams()
  const [query] = useSearchParams()
  const navigate = useNavigate()
  const { ai, history, ready, signInRequired, account } = useApp()
  const onCreated = useCallback((newId: string) => navigate(`/tutor/${newId}`, { replace: true }), [navigate])
  const { chat, status, busy, error, send, stop, retry } = useTutor(id, onCreated)
  const [progress, setProgress] = useState(false)
  const [source, setSource] = useState<ReviewRecord | null>(null)
  const started = useRef('')

  const needsAccount = signInRequired && ready && !account
  const usable = ai === 'ready' && ready && !needsAccount

  // Opened from the results page or from a topic: start the conversation straight away, once.
  const reviewId = query.get('review')
  const start = query.get('start')
  const key = query.toString()
  useEffect(() => {
    if (!key) started.current = ''
    if (!usable || id || !key || started.current === key) return
    started.current = key
    if (reviewId) {
      const n = query.get('issue')
      const focusIssue = n === null ? null : Number(n)
      history.get('reviews', reviewId).then(
        (r) => {
          if (!r) return
          const issue = focusIssue === null ? null : r.review.issues[focusIssue]
          void send(
            issue ? `Help me understand this: ${issue.title}.` : 'I’d like to talk about the results of my drawing check.',
            null,
            newConversation({ reviewId, focusIssue: issue ? focusIssue : null }),
          )
        },
        () => {},
      )
    } else if (start) void send(start.slice(0, 400), null, newConversation())
  }, [usable, id, key, reviewId, start, query, history, send])

  const contextId = chat.context?.reviewId ?? (id ? null : reviewId)
  useEffect(() => {
    if (!contextId || !ready) return setSource(null)
    history.get('reviews', contextId).then(setSource, () => setSource(null))
  }, [contextId, history, ready])

  const notice =
    ai === 'off' ? (
      <AiOff what="The AI tutor" />
    ) : needsAccount ? (
      <Notice title="Sign in to use the tutor">
        <Link to="/account" className="font-medium text-link underline">
          Sign in or create an account
        </Link>
      </Notice>
    ) : null

  const composer = (autoFocus: boolean) => (
    <Composer
      onSend={send}
      onStop={stop}
      busy={busy}
      disabled={!usable || status !== 'ready'}
      autoFocus={autoFocus}
      placeholder={ai === 'checking' ? 'Connecting to the tutor' : autoFocus ? 'I don’t understand how to…' : undefined}
    />
  )
  const smallPrint = <p className="mt-2 text-center text-[15px] text-slate">The tutor guides you and can be wrong. It won’t solve your assignment.</p>
  const height = 'h-[calc(100dvh-3.5rem)] lg:h-dvh'

  if (status === 'ready' && chat.messages.length === 0) {
    const chip = 'flex min-h-11 items-center gap-2 rounded-control border border-line px-3.5 text-[16px] font-medium text-slate transition-colors enabled:hover:bg-surface enabled:hover:text-ink disabled:opacity-55'
    return (
      <AppPage title="AI Engineering Assistant">
        <div className={`flex min-h-[calc(100dvh-3.5rem)] flex-col justify-center px-4 py-8 sm:px-6 lg:min-h-dvh`}>
          <div className="mx-auto w-full max-w-[720px] lg:-mt-10">
            <h1 className="mb-7 text-center text-[clamp(2rem,5.4vw,3rem)]">
              {greeting()}
              <span className="block text-[0.62em] font-medium leading-snug text-slate">What are you stuck on?</span>
            </h1>
            {notice && <div className="mb-4">{notice}</div>}
            {composer(true)}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {TOPICS.slice(0, 5).map((t) => (
                <button key={t.title} disabled={!usable} title={t.about} onClick={() => send(t.start)} className={chip}>
                  {t.title}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-x-6">
              <Link to="/check" className="btn-text">
                <ScanSearch className="size-5" aria-hidden /> Check a finished drawing
              </Link>
              <Link to="/demo" className="btn-text">
                <Sparkles className="size-5" aria-hidden /> See the demo
              </Link>
            </div>
          </div>
        </div>
      </AppPage>
    )
  }

  return (
    <AppPage title={chat.title}>
      <div className={`flex ${height}`}>
        <section className="flex min-w-0 flex-1 flex-col" aria-label="Tutoring session">
          <div className="flex min-h-14 items-center gap-3 border-b border-line px-4 xl:hidden">
            <p className="min-w-0 flex-1 truncate font-medium">{chat.title}</p>
            <button className="btn-text shrink-0" onClick={() => setProgress(true)}>
              <PanelRight className="size-5" aria-hidden /> Progress
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[760px] px-4 py-6 sm:px-6 xl:py-10">
              {source && (
                <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-control bg-surface px-4 py-3">
                  <PenLine className="size-5 text-link" aria-hidden />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    Talking about <strong className="font-semibold">{source.fileName}</strong>
                  </span>
                  <Link className="font-medium text-link underline-offset-4 hover:underline" to={`/results/${source.id}`}>
                    See results
                  </Link>
                  <Link className="font-medium text-link underline-offset-4 hover:underline" to={`/check?again=${source.id}`}>
                    Upload corrected drawing
                  </Link>
                </div>
              )}
              {notice && <div className="mb-6">{notice}</div>}
              {status === 'loading' && <Thinking label="Opening your chat" />}
              {status === 'missing' && (
                <Notice title="This chat is not here">
                  It may have been deleted, or it was saved in a different browser.{' '}
                  <Link to="/" className="font-medium text-link underline">
                    Start a new one
                  </Link>
                </Notice>
              )}
              {status === 'ready' && (
                <>
                  <h1 className="sr-only">{chat.title}</h1>
                  <ChatThread messages={chat.messages} busy={busy} error={error ? { message: error, retry } : null} onSuggestion={(t) => send(t)} />
                </>
              )}
            </div>
          </div>

          <div className="mx-auto w-full max-w-[760px] px-4 pb-3 pt-2 sm:px-6">
            {composer(false)}
            {smallPrint}
          </div>
        </section>

        <aside className="hidden w-[288px] shrink-0 overflow-y-auto border-l border-line p-6 xl:block">
          <LearnerPanel learner={chat.learner} />
        </aside>
      </div>

      <Dialog open={progress} title="Your progress" onClose={() => setProgress(false)}>
        <LearnerPanel learner={chat.learner} />
      </Dialog>
    </AppPage>
  )
}
