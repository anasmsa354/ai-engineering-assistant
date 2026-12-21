import { newId } from '@/lib/id'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { LearnerState } from '@shared/schemas'
import { AppPage } from '@/components/Shell'
import { DemoTag, Notice } from '@/components/ui'
import { Comparison } from '@/features/results/ResultsPage'
import { ReviewReport } from '@/features/results/ReviewReport'
import { ChatThread, Composer, LearnerPanel } from '@/features/tutor/Chat'
import type { ChatMessage } from '@/lib/types'
import { SampleDrawing } from './SampleDrawing'
import { SAMPLES, type LineStyle, type SheetState } from './sampleSheet'
import { DEMO_INSTRUCTIONS, simulateReview } from './simulateReview'
import { answerScript, SCRIPTS, startScript, type ScriptId, type ScriptState } from './tutorScript'

const STEPS = [
  ['choose', 'Choose a drawing'],
  ['review', 'See the check'],
  ['discuss', 'Talk to the tutor'],
  ['correct', 'Correct it yourself'],
] as const
type StepId = (typeof STEPS)[number][0]

const message = (role: ChatMessage['role'], text: string, suggestions?: string[]): ChatMessage => ({
  id: newId(),
  role,
  text,
  attachments: [],
  suggestions,
  demo: true,
})

export default function DemoPage() {
  const [query] = useSearchParams()
  const first = SAMPLES.find((s) => s.id === query.get('sample'))
  const [step, setStep] = useState<StepId>(first ? 'review' : 'choose')
  const [sample, setSample] = useState<string>(first?.id ?? SAMPLES[0].id)
  /** What the student is working on now. */
  const [sheet, setSheet] = useState<SheetState>(first?.state ?? SAMPLES[0].state)
  /** What was last handed in, and how many issues the hand-in before that had. */
  const [checked, setChecked] = useState<SheetState | null>(first?.state ?? null)
  const [before, setBefore] = useState<number | null>(null)

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [learner, setLearner] = useState<LearnerState | null>(null)
  const [busy, setBusy] = useState(false)
  const script = useRef<ScriptState | null>(null)
  const timer = useRef(0)

  const result = checked && simulateReview(checked)

  const go = (s: StepId) => {
    setStep(s)
    window.scrollTo({ top: 0 })
  }

  const check = (s: SheetState, comparing: boolean) => {
    setBefore(comparing && result ? result.review.issues.length : null)
    setChecked(s)
    go('review')
  }

  const talk = useCallback((id: ScriptId) => {
    clearTimeout(timer.current)
    const { state, reply } = startScript(id)
    script.current = state
    setMessages([message('student', SCRIPTS[id].opening), message('tutor', reply.text, reply.chips)])
    setLearner(reply.learner)
    setBusy(false)
    setStep('discuss')
    window.scrollTo({ top: 0 })
  }, [])

  const say = (text: string) => {
    if (!script.current || busy) return
    const { state, reply } = answerScript(script.current, text)
    script.current = state
    setMessages((m) => [...m, message('student', text)])
    setBusy(true)
    timer.current = window.setTimeout(() => {
      setMessages((m) => [...m, message('tutor', reply.text, reply.chips)])
      setLearner(reply.learner)
      setBusy(false)
    }, 700)
  }

  // On a phone the steps scroll sideways, so bring the current one into view.
  const tabs = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const tab = tabs.current?.querySelector<HTMLElement>('[aria-current]')
    if (tab && tabs.current) tabs.current.scrollLeft = tab.offsetLeft - tabs.current.offsetLeft - 16
  }, [step])

  const canOpen: Record<StepId, boolean> = { choose: true, review: !!checked, discuss: messages.length > 0 || !!checked, correct: !!checked }
  const open = (s: StepId) => {
    if (s === 'discuss' && messages.length === 0) return talk(result?.kinds[0] ?? 'projection')
    go(s)
  }

  return (
    <AppPage title="Demo">
      <div className="border-b border-line bg-surface">
        <div className="wrap flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <DemoTag />
          <p className="min-w-0 flex-1 basis-72">Everything on this page is simulated. The check follows fixed rules and the tutor follows a script. No AI is used.</p>
        </div>
        <nav className="wrap" aria-label="Demo steps">
          <ol ref={tabs} className="-mb-px flex gap-1 overflow-x-auto">
            {STEPS.map(([id, label], i) => (
              <li key={id} className="shrink-0">
                <button
                  onClick={() => open(id)}
                  disabled={!canOpen[id]}
                  aria-current={step === id ? 'step' : undefined}
                  className="flex min-h-12 items-center gap-2 border-b-3 border-transparent px-3 font-medium text-slate enabled:hover:text-ink disabled:opacity-50 aria-[current=step]:border-blue aria-[current=step]:text-ink"
                >
                  <span className="font-display font-semibold text-link">{i + 1}</span> {label}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <div className="wrap py-8 lg:py-10">
        {step === 'choose' && (
          <section>
            <h1 className="text-4xl">Pick a drawing to hand in</h1>
            <p className="mt-3 max-w-[66ch] text-lg text-slate">
              Three students drew the same L-shaped block. The task was: “{DEMO_INSTRUCTIONS}”
            </p>
            <div className="mt-8 grid gap-5 md:grid-cols-3" role="radiogroup" aria-label="Sample drawings">
              {SAMPLES.map((s) => (
                <label key={s.id} className="card overflow-hidden outline-blue has-checked:border-blue has-checked:outline-2 has-focus-visible:outline-4">
                  <input
                    type="radio"
                    name="sample"
                    className="sr-only"
                    checked={sample === s.id}
                    onChange={() => {
                      setSample(s.id)
                      setSheet(s.state)
                      setChecked(null)
                      setBefore(null)
                      setMessages([])
                    }}
                  />
                  <SampleDrawing state={s.state} label={`Sample drawing: ${s.name}`} className="block w-full border-b border-line" />
                  <span className="block p-4">
                    <span className="block font-display text-xl font-semibold">{s.name}</span>
                    <span className="text-slate">{s.description}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button className="btn btn-primary min-h-13 px-7 text-lg" onClick={() => check(SAMPLES.find((s) => s.id === sample)!.state, false)}>
                Check this drawing
              </button>
              <button className="btn-text" onClick={() => talk('projection')}>
                Or try a tutoring conversation first
              </button>
            </div>
          </section>
        )}

        {step === 'review' && checked && result && (
          <>
            <h1 className="sr-only">Simulated results</h1>
            <ReviewReport
              key={JSON.stringify(checked)}
              review={result.review}
              tag={<DemoTag>DEMO, simulated result</DemoTag>}
              pages={[<SampleDrawing key="s" state={checked} label="The drawing that was checked" className="block w-full" />]}
              comparison={before !== null && <Comparison before={before} now={result.review.issues.length} />}
              onDiscuss={() => talk(result.kinds[0] ?? 'projection')}
              onExplain={(i) => talk(result.kinds[i]!)}
              actions={
                result.review.issues.length > 0 ? (
                  <button className="btn btn-second" onClick={() => go('correct')}>
                    Correct the drawing
                  </button>
                ) : (
                  <button className="btn btn-second" onClick={() => go('choose')}>
                    Try another drawing
                  </button>
                )
              }
            />
          </>
        )}

        {step === 'discuss' && (
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section aria-label="Scripted tutoring conversation">
              <h1 className="sr-only">Scripted tutoring conversation</h1>
              <ChatThread messages={messages} busy={busy} onSuggestion={say} />
              <div className="mt-8">
                {learner?.stage === 'complete' ? (
                  <div className="flex flex-wrap gap-3">
                    {checked && result && result.review.issues.length > 0 ? (
                      <button className="btn btn-primary" onClick={() => go('correct')}>
                        Correct the drawing
                      </button>
                    ) : (
                      <button className="btn btn-primary" onClick={() => go('choose')}>
                        Check a drawing
                      </button>
                    )}
                    {checked && (
                      <button className="btn btn-second" onClick={() => go('review')}>
                        Back to the results
                      </button>
                    )}
                  </div>
                ) : (
                  <Composer onSend={(t) => say(t)} busy={busy} allowImages={false} placeholder="Type an answer, or tap one above. Wrong answers work too." />
                )}
              </div>
            </section>
            <aside className="grid gap-8 lg:sticky lg:top-6">
              {checked && (
                <div className="hidden overflow-hidden rounded-sheet border border-line lg:block">
                  <SampleDrawing state={checked} label="The drawing you are talking about" className="block w-full" />
                </div>
              )}
              <LearnerPanel learner={learner} />
            </aside>
          </div>
        )}

        {step === 'correct' && checked && <CorrectionDesk sheet={sheet} original={checked} onChange={setSheet} onCheck={() => check(sheet, true)} />}
      </div>
    </AppPage>
  )
}

const LINES: [LineStyle, string, string][] = [
  ['visible', 'Continuous thick', ''],
  ['hidden', 'Dashed', '9 5'],
  ['centre', 'Long dash, short dash', '20 5 5 5'],
]

/** The student makes every change. Nothing snaps into place, and nothing here says whether a change is right. */
function CorrectionDesk({ sheet, original, onChange, onCheck }: { sheet: SheetState; original: SheetState; onChange: (s: SheetState) => void; onCheck: () => void }) {
  const [rays, setRays] = useState(false)
  const changed = JSON.stringify(sheet) !== JSON.stringify(original)
  const set = (part: Partial<SheetState>) => onChange({ ...sheet, ...part })
  const missingLayout = original.topDx !== 0 || !original.frontHole || !original.otherDims
  const heading = 'mb-2 font-semibold'

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div>
        <h1 className="mb-2 text-4xl">Correct the drawing</h1>
        <p className="mb-5 max-w-[62ch] text-lg text-slate">
          You are the student now. Drag the blue handles, or select one and use the arrow keys. The page won’t tell you if a change is right. Check it again to find out.
        </p>
        <div className="overflow-hidden rounded-sheet border border-line">
          <SampleDrawing
            state={sheet}
            onChange={onChange}
            handles={{ align: true, depth: true }}
            showGrid
            showProjection={rays}
            label="Your drawing. The side view can be moved and resized."
            className="block w-full"
          />
        </div>
        <label className="mt-2 flex min-h-11 items-center gap-2.5 text-slate">
          <input type="checkbox" checked={rays} onChange={(e) => setRays(e.target.checked)} className="size-5 accent-blue" />
          Show projection lines
        </label>
      </div>

      <div className="grid gap-7 rounded-card bg-surface p-5 sm:p-6">
        <fieldset>
          <legend className={heading}>Line for the step in the side view</legend>
          <div className="grid gap-2">
            {LINES.map(([id, label, dash]) => (
              <label key={id} className="flex min-h-11 items-center gap-3 rounded-control border border-line bg-paper px-3.5 has-checked:border-blue">
                <input type="radio" name="step-line" checked={sheet.stepLine === id} onChange={() => set({ stepLine: id })} className="size-4.5 accent-blue" />
                <svg viewBox="0 0 70 8" className="w-16 shrink-0" aria-hidden>
                  <path d="M0 4h70" stroke="currentColor" strokeWidth={id === 'visible' ? 3 : 1.6} strokeDasharray={dash || undefined} />
                </svg>
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="hole" className={`${heading} block`}>
            Hole size in the top view, in mm
          </label>
          <div className="flex items-center gap-2">
            <span className="text-xl" aria-hidden>
              Ø
            </span>
            <input
              id="hole"
              inputMode="numeric"
              value={sheet.holeDia ?? ''}
              onChange={(e) => {
                const n = parseInt(e.target.value.replace(/\D/g, '').slice(0, 2), 10)
                set({ holeDia: Number.isNaN(n) || n === 0 ? null : n })
              }}
              className="field max-w-28"
              placeholder="empty"
            />
          </div>
          <p className="mt-1.5 text-[16px] text-slate">Each grid square is 10 mm. The scale is 1:1.</p>
        </div>

        {missingLayout && (
          <fieldset>
            <legend className={heading}>Layout and missing details</legend>
            <label className="mb-3 block">
              Move the top view sideways
              <input type="range" min={-10} max={24} step={1} value={sheet.topDx} onChange={(e) => set({ topDx: Number(e.target.value) })} className="mt-1 h-8 w-full accent-blue" />
            </label>
            {(
              [
                ['frontHole', 'Draw the hole’s hidden edges in the front view'],
                ['otherDims', 'Add the step, depth and hole position sizes'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex min-h-11 items-center gap-3">
                <input type="checkbox" checked={sheet[k]} onChange={(e) => set({ [k]: e.target.checked })} className="size-5 shrink-0 accent-blue" />
                {label}
              </label>
            ))}
          </fieldset>
        )}

        <div className="grid gap-3">
          {!changed && <Notice>Change something first. The check looks at the drawing exactly as you leave it.</Notice>}
          <button className="btn btn-primary min-h-13 text-lg" disabled={!changed} onClick={onCheck}>
            Check my corrections
          </button>
          <button className="btn-text justify-self-start" disabled={!changed} onClick={() => onChange(original)}>
            Undo all changes
          </button>
        </div>
      </div>
    </div>
  )
}

