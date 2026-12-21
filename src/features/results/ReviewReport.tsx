import { CircleCheck, CircleDashed, CircleX, MessageCircleQuestion, SearchX } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { Confidence, Evaluation, Region, Review } from '@shared/schemas'

const VERDICT: Record<Evaluation, { label: string; look: string; icon: typeof CircleCheck }> = {
  appears_correct: { label: 'Appears correct', look: 'bg-ok-tint text-ok', icon: CircleCheck },
  partially_correct: { label: 'Partially correct', look: 'bg-warn-tint text-warn', icon: CircleDashed },
  appears_incorrect: { label: 'Appears incorrect', look: 'bg-bad-tint text-bad', icon: CircleX },
}
export const verdictLabel = (r: Review) => (r.overall_evaluation ? VERDICT[r.overall_evaluation].label : 'Could not be checked')
export const verdictLook = (r: Review) => (r.overall_evaluation ? VERDICT[r.overall_evaluation].look : 'bg-surface text-slate')

const CONFIDENCE: Record<Confidence, { bars: number; label: string; note: string }> = {
  high: { bars: 3, label: 'High confidence', note: 'Clearly visible in the drawing.' },
  medium: { bars: 2, label: 'Medium confidence', note: 'Likely, but check it yourself.' },
  low: { bars: 1, label: 'Low confidence', note: 'Might be a misreading. Worth a second look.' },
}

function ConfidenceMeter({ level }: { level: Confidence }) {
  const c = CONFIDENCE[level]
  return (
    <span className="inline-flex items-center gap-2 text-[15px] text-slate" title={c.note}>
      <span className="flex items-end gap-0.5" aria-hidden>
        {[1, 2, 3].map((n) => (
          <i key={n} className={`w-1.5 rounded-sm ${n <= c.bars ? 'bg-ink' : 'bg-line'}`} style={{ height: 4 + n * 4 }} />
        ))}
      </span>
      {c.label}
    </span>
  )
}

/** Numbered markers over the drawing. The numbers match the issue list. */
function Markers({ regions, page, active, onPick }: { regions: Region[]; page: number; active: number | null; onPick: (i: number) => void }) {
  return regions.map((r, i) =>
    r && r.page === page ? (
      <button
        key={i}
        onClick={() => onPick(i)}
        aria-label={`Show issue ${i + 1}`}
        className={`absolute rounded border-2 transition-colors ${active === i ? 'z-10 border-blue bg-blue/10' : 'border-warn/70 hover:bg-warn/10'}`}
        style={{ left: `${r.x / 10}%`, top: `${r.y / 10}%`, width: `${Math.min(r.width, 1000 - r.x) / 10}%`, height: `${Math.min(r.height, 1000 - r.y) / 10}%` }}
      >
        <span className={`absolute -left-3 -top-3 grid size-6 place-items-center rounded-full text-[14px] font-semibold text-white ${active === i ? 'bg-blue' : 'bg-warn-solid'}`}>
          {i + 1}
        </span>
      </button>
    ) : null,
  )
}

type Props = {
  review: Review
  /** One entry per page. */
  pages: ReactNode[]
  tag?: ReactNode
  comparison?: ReactNode
  onExplain: (issue: number) => void
  onDiscuss: () => void
  actions: ReactNode
}

export function ReviewReport({ review: r, pages, tag, comparison, onExplain, onDiscuss, actions }: Props) {
  const [active, setActive] = useState<number | null>(null)
  const [marks, setMarks] = useState(true)
  const v = r.overall_evaluation ? VERDICT[r.overall_evaluation] : null
  const Icon = v?.icon ?? SearchX
  const regions = r.issues.map((i) => i.region)
  const pick = (i: number) => {
    setActive(i)
    document.getElementById(`issue-${i}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div className="lg:sticky lg:top-6">
        <div className="grid max-h-[calc(100dvh-7rem)] gap-4 overflow-auto rounded-card border border-line bg-surface p-3 sm:p-4">
          {pages.map((p, i) => (
            <div key={i} className="relative rounded-sheet bg-sheet shadow-[0_1px_4px_rgb(11_33_69/0.18)]">
              {p}
              {marks && <Markers regions={regions} page={i + 1} active={active} onPick={pick} />}
            </div>
          ))}
        </div>
        {regions.some(Boolean) && (
          <label className="mt-2 flex min-h-11 items-center gap-2.5 text-slate">
            <input type="checkbox" checked={marks} onChange={(e) => setMarks(e.target.checked)} className="size-5 accent-blue" />
            Show markers. Their positions are approximate.
          </label>
        )}
      </div>

      <div className="grid gap-8">
        <section>
          {tag && <div className="mb-3">{tag}</div>}
          <div className={`flex items-center gap-3 rounded-card px-5 py-4 ${v?.look ?? 'bg-surface text-slate'}`}>
            <Icon className="size-8 shrink-0" aria-hidden />
            <h2 className="text-3xl">{v?.label ?? 'Could not be checked'}</h2>
          </div>
          <p className="mt-4 text-lg">{r.summary}</p>
          {comparison}
          <div className="mt-5 flex flex-wrap gap-3">
            {r.status === 'review_completed' && (
              <button className="btn btn-primary" onClick={onDiscuss}>
                <MessageCircleQuestion className="size-5" aria-hidden /> Discuss These Results With AI Tutor
              </button>
            )}
            {actions}
          </div>
        </section>

        {r.issues.length > 0 && (
          <section>
            <h2 className="mb-3 text-2xl">Possible issues</h2>
            <ol className="grid gap-3">
              {r.issues.map((issue, i) => (
                <li
                  key={i}
                  id={`issue-${i}`}
                  className={`card p-5 transition-colors ${active === i ? '!border-blue' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                >
                  <div className="flex gap-3">
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-warn-solid font-semibold leading-none text-white">{i + 1}</span>
                    <div className="min-w-0">
                      <h3 className="text-xl">{issue.title}</h3>
                      <p className="mt-1 text-slate">{issue.location}</p>
                    </div>
                  </div>
                  <dl className="mt-4 grid gap-3">
                    <div>
                      <dt className="font-semibold">What appears wrong</dt>
                      <dd>{issue.explanation}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold">Why it might be wrong</dt>
                      <dd>{issue.why_it_matters}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold">What to review</dt>
                      <dd>{issue.what_to_review}</dd>
                    </div>
                    <div className="rounded-control bg-blue-tint px-4 py-3">
                      <dt className="font-semibold text-link-strong">Hint</dt>
                      <dd>{issue.hint}</dd>
                    </div>
                  </dl>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4">
                    <ConfidenceMeter level={issue.confidence} />
                    <button className="btn-text" onClick={() => onExplain(i)}>
                      Help me understand this
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {r.correct_areas.length > 0 && (
          <section>
            <h2 className="mb-3 text-2xl">What appears correct</h2>
            <ul className="grid gap-4">
              {r.correct_areas.map((a) => (
                <li key={a.title} className="flex gap-3">
                  <CircleCheck className="mt-0.5 size-6 shrink-0 text-ok" aria-hidden />
                  <div>
                    <h3 className="font-sans text-[17px] leading-6">{a.title}</h3>
                    <p className="text-slate">{a.explanation}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="rounded-card bg-surface p-5">
          <h2 className="mb-2 text-xl">Limits of this check</h2>
          <ul className="grid list-disc gap-2 pl-5 text-slate">
            {r.limitations.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
