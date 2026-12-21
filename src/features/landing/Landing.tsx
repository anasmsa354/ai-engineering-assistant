import { Check, CircleCheck, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { SitePage } from '@/components/Layout'
import { DemoTag } from '@/components/ui'
import { SampleDrawing } from '@/features/demo/SampleDrawing'
import { CLEAN_SHEET, near, SAMPLES, type SheetState } from '@/features/demo/sampleSheet'
import { simulateReview } from '@/features/demo/simulateReview'
import { verdictLabel, verdictLook } from '@/features/results/ReviewReport'

/** The home page opens with the product’s idea in the visitor’s own hands: a mistake only they can fix. */
function TryIt() {
  const [sheet, setSheet] = useState<SheetState>({ ...CLEAN_SHEET, sideDy: -14 })
  const [touched, setTouched] = useState(false)
  const level = near(sheet.sideDy, 0)
  return (
    <figure>
      <div className="rounded-card border border-line bg-surface p-2 sm:p-3">
        <SampleDrawing
          state={sheet}
          onChange={(s) => {
            setSheet(s)
            setTouched(true)
          }}
          handles={{ align: true }}
          showProjection
          showSheet={false}
          viewBox="26 8 216 180"
          className="block h-auto w-full rounded-lg bg-sheet"
          label="Three views of an L-shaped block. Move the side view until it is level with the front view."
        />
      </div>
      <figcaption className="mt-3 flex min-h-14 gap-3 px-1" aria-live="polite">
        {level && touched ? (
          <>
            <CircleCheck className="mt-0.5 size-6 shrink-0 text-ok" aria-hidden />
            <span>
              <strong className="font-semibold">Level. You fixed it yourself.</strong> The lines now join the same edges, because both views share the height.
            </span>
          </>
        ) : (
          <span>
            <strong className="font-semibold">Try it: drag the blue view.</strong> Its edges don’t meet the lines from the front view. Where should it sit?
          </span>
        )}
      </figcaption>
    </figure>
  )
}

const STEPS = [
  ['Say where you’re stuck', 'Talk to the tutor in your own words. It asks questions until it finds the exact step that is unclear.'],
  ['Try one small step', 'You get one idea and one task at a time. A wrong answer gets a hint, not the solution.'],
  ['Finish the drawing yourself', 'Pencil and paper or CAD. This part is always yours.'],
  ['Check it, fix it, check again', 'Upload your drawing. See what looks right and what to review, then correct it and upload it once more.'],
] as const

const BENEFITS = [
  ['You don’t have to know what to ask', 'Start with “I don’t get it”. The tutor asks the questions that find the gap.'],
  ['You learn why, not just what', 'Every possible mistake comes with the drawing rule behind it.'],
  ['You find mistakes before your instructor does', 'Missing dimensions, shifted views and wrong line types are easier to fix the night before.'],
  ['No question is too basic', 'Simple English, no judgement, and as many different explanations as you need.'],
] as const

const WILL = ['Ask what you already understand', 'Explain the idea with a different example', 'Point to the place that needs another look', 'Tell you when it isn’t sure']
const WONT = ['Solve your assignment', 'Draw or redraw anything for you', 'Give you the missing number or line', 'Promise that a drawing is 100% correct']

export function Landing() {
  return (
    <SitePage title="AI Engineering Assistant">
      <section className="wrap grid items-center gap-10 pb-16 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:pb-24 lg:pt-16">
        <div>
          <h1 className="text-[clamp(2.7rem,6vw,4.4rem)] leading-[1.02] tracking-[-0.01em]">Understand Engineering. Improve Your Work.</h1>
          <p className="mt-6 max-w-[46ch] text-xl leading-relaxed text-slate">
            Your personal AI engineering assistant. Get step-by-step guidance, understand difficult concepts, and check your completed drawings before
            submission.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/" className="btn btn-primary min-h-13 px-7 text-lg">
              Start Learning
            </Link>
            <Link to="/check" className="btn btn-second min-h-13 px-7 text-lg">
              Check My Drawing
            </Link>
          </div>
        </div>
        <TryIt />
      </section>

      <section className="bg-navy text-white">
        <div className="wrap grid gap-10 py-16 lg:grid-cols-2 lg:gap-16 lg:py-20">
          <h2 className="text-[clamp(2rem,4.2vw,3.2rem)]">We guide you through the work. We never do the work for you.</h2>
          <div className="grid gap-8 sm:grid-cols-2">
            <div>
              <h3 className="mb-3 text-xl">It will</h3>
              <ul className="grid gap-2.5">
                {WILL.map((t) => (
                  <li key={t} className="flex gap-2.5">
                    <Check className="mt-1 size-5 shrink-0 text-[#8db4ff]" aria-hidden /> {t}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-3 text-xl">It won’t</h3>
              <ul className="grid gap-2.5">
                {WONT.map((t) => (
                  <li key={t} className="flex gap-2.5">
                    <X className="mt-1 size-5 shrink-0 text-[#f2a89f]" aria-hidden /> {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="wrap py-16 lg:py-24">
        <h2 className="mb-10 text-4xl">How it works</h2>
        <ol className="grid gap-8 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="border-t-2 border-ink pt-4">
              <span className="font-display text-xl font-semibold text-link">{i + 1}</span>
              <h3 className="mb-2 mt-1 text-2xl">{title}</h3>
              <p className="text-slate">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="wrap grid gap-14 py-16 lg:py-24">
          <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
            <div>
              <h2 className="mb-4 text-4xl">A tutor that listens first</h2>
              <p className="max-w-[52ch] text-lg text-slate">
                It finds out what you already know, then explains only the part you’re missing. It remembers the conversation, reads photos of your work, and
                tries a new example when the first one doesn’t help.
              </p>
              <Link to="/" className="btn-text mt-3">
                Talk to the tutor
              </Link>
            </div>
            <div className="card grid gap-4 p-5 sm:p-6">
              <p className="ml-auto max-w-[85%] rounded-card rounded-br-sm bg-blue px-4 py-2.5 text-white">I guessed how wide the side view should be.</p>
              <p>
                <strong className="font-semibold">Tutor: </strong>Thanks for telling me. Think of a bus. From the front you see how wide it is. Walk to its
                side. Which measurement runs across your view now?
              </p>
              <p className="ml-auto max-w-[85%] rounded-card rounded-br-sm bg-blue px-4 py-2.5 text-white">How long it is, from front to back?</p>
              <p className="text-[15px] text-slate">Example conversation, written by us.</p>
            </div>
          </div>

          <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
            <div className="lg:order-2">
              <h2 className="mb-4 text-4xl">A checker that explains itself</h2>
              <p className="max-w-[52ch] text-lg text-slate">
                Upload a JPG, PNG or PDF, and add your assignment instructions if you have them. The checker compares the views, line types and dimensions. It
                tells you where to look, why it matters and how sure it is.
              </p>
              <Link to="/check" className="btn-text mt-3">
                Check a drawing
              </Link>
            </div>
            <div className="card p-5 sm:p-6">
              <h3 className="text-xl">Hole may be missing a dimension</h3>
              <p className="mt-1 text-slate">Top view, circle on the right</p>
              <p className="mt-3">Someone making this block could find where the hole goes, but not how big to drill it.</p>
              <p className="mt-3 rounded-control bg-blue-tint px-4 py-3">
                <strong className="font-semibold text-link-strong">Hint: </strong>Pretend you are in the workshop with only this sheet. What would you have to ask
                before you could make the hole?
              </p>
              <p className="mt-3 text-[15px] text-slate">Example feedback from the demo.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="wrap py-16 lg:py-24">
        <h2 className="mb-10 text-4xl">Why it helps</h2>
        <dl className="grid gap-x-16 gap-y-8 md:grid-cols-2">
          {BENEFITS.map(([t, d]) => (
            <div key={t}>
              <dt className="font-display text-2xl font-semibold leading-tight">{t}</dt>
              <dd className="mt-1.5 max-w-[52ch] text-slate">{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="wrap py-16 lg:py-24">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-[60ch]">
              <DemoTag />
              <h2 className="mb-3 mt-3 text-4xl">See a full round, without an account or a key</h2>
              <p className="text-lg text-slate">
                Pick a sample drawing, check it, discuss a mistake, correct it by hand and check it again. Everything in the demo is simulated and labelled.
              </p>
            </div>
            <Link to="/demo" className="btn btn-primary">
              Open the demo
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {SAMPLES.map((s) => {
              const { review } = simulateReview(s.state)
              return (
                <Link key={s.id} to={`/demo?sample=${s.id}`} className="card group overflow-hidden transition-colors hover:border-blue">
                  <SampleDrawing state={s.state} label={`Sample drawing: ${s.name}`} className="block w-full border-b border-line" />
                  <span className="block p-4">
                    <span className={`mb-2 inline-block rounded-md px-2 py-0.5 text-[15px] font-semibold ${verdictLook(review)}`}>{verdictLabel(review)}</span>
                    <span className="block font-display text-xl font-semibold group-hover:text-link-strong">{s.name}</span>
                    <span className="block text-slate">{s.description}</span>
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      <section className="wrap py-16">
        <h2 className="mb-3 text-3xl">Before you rely on it</h2>
        <p className="max-w-[72ch] text-slate">
          This is a study aid, not a grader. The AI can miss mistakes or point out something that is fine, and it cannot confirm that a drawing meets your
          assignment unless you give it the instructions. Your instructor and your course rules always come first. Check whether your course allows AI feedback
          before you use it on graded work.
        </p>
      </section>
    </SitePage>
  )
}
