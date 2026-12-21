import { newId } from '@/lib/id'
import { FileUp, LoaderCircle, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { DRAWING_CATEGORIES, MAX_INSTRUCTIONS, MAX_PDF_PAGES, type DrawingCategory } from '@shared/limits'
import { useFilePages } from '@/components/FilePages'
import { AppPage } from '@/components/Shell'
import { AiOff } from '@/components/AiOff'
import { Notice } from '@/components/ui'
import { ApiError, checkDrawing } from '@/lib/api'
import { useApp } from '@/lib/app'
import { FileProblem, prepareFile, toPayload, type PreparedFile } from '@/lib/files'
import { files } from '@/lib/store'
import type { ReviewRecord } from '@/lib/types'

export default function CheckerPage() {
  const { ai, history, ready, owner, signInRequired, readsPdf, account } = useApp()
  const navigate = useNavigate()
  const [query] = useSearchParams()
  const again = query.get('again')
  const [previous, setPrevious] = useState<ReviewRecord | null>(null)
  const [file, setFile] = useState<PreparedFile | null>(null)
  const [category, setCategory] = useState<DrawingCategory | ''>('')
  const [instructions, setInstructions] = useState('')
  const [problem, setProblem] = useState('')
  const [reading, setReading] = useState(false)
  const [over, setOver] = useState(false)
  const [seconds, setSeconds] = useState<number | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  const request = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!again || !ready) return setPrevious(null)
    history.get('reviews', again).then(
      (r) => {
        if (!r) return
        setPrevious(r)
        setCategory(r.category)
        setInstructions(r.instructions)
      },
      () => {},
    )
  }, [again, history, ready])

  const shown = useMemo(() => (file ? { ...file, url: URL.createObjectURL(file.blob) } : null), [file])
  useEffect(() => () => void (shown && URL.revokeObjectURL(shown.url)), [shown])
  const preview = useFilePages(shown, 'Your drawing')

  const checking = seconds !== null
  useEffect(() => {
    if (!checking) return
    const t = setInterval(() => setSeconds((s) => (s ?? 0) + 1), 1000)
    return () => clearInterval(t)
  }, [checking])
  useEffect(() => () => request.current?.abort(), [])

  const choose = async (f: File | undefined) => {
    if (!f) return
    setProblem('')
    setReading(true)
    try {
      setFile(await prepareFile(f, { pdfAsImage: !readsPdf }))
    } catch (e) {
      setFile(null)
      setProblem(e instanceof FileProblem ? e.message : 'That file could not be opened. Try another one.')
    } finally {
      setReading(false)
    }
  }
  const drop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    if (!checking) void choose(e.dataTransfer.files[0])
  }

  const needsAccount = signInRequired && ready && !account
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!file) return setProblem('Choose a drawing first.')
    if (!category) return setProblem('Choose what kind of drawing it is.')
    setProblem('')
    setSeconds(0)
    const controller = new AbortController()
    request.current = controller
    try {
      const review = await checkDrawing(
        {
          file: await toPayload(file.blob, file.mediaType),
          category,
          instructions,
          previousIssues: previous?.review.issues.map((i) => i.title) ?? [],
        },
        controller.signal,
      )
      const record: ReviewRecord = {
        id: newId(),
        fileName: file.name,
        category,
        instructions,
        file: await files.add(file.blob, file.name, file.mediaType, owner),
        review,
        previousId: previous?.id ?? null,
        updatedAt: new Date().toISOString(),
      }
      await history.save('reviews', record)
      navigate(`/results/${record.id}`)
    } catch (e) {
      if (!controller.signal.aborted) setProblem(e instanceof ApiError ? e.message : 'The result could not be saved. Check your connection or free some space in your browser.')
    } finally {
      setSeconds(null)
      request.current = null
    }
  }

  return (
    <AppPage title="Check a drawing">
      <form onSubmit={submit} className="wrap py-10 lg:py-14" noValidate>
        <h1 className="text-4xl sm:text-5xl">{previous ? 'Check your corrected drawing' : 'Check a finished drawing'}</h1>
        <p className="mt-3 max-w-[62ch] text-lg text-slate">
          {previous
            ? 'Upload the new version. The checker looks at the earlier issues again, and at the rest of the drawing.'
            : 'Upload work you have completed. You’ll see what appears right, what to review, and why. Nothing is redrawn for you.'}
        </p>

        <div className="mt-6 grid max-w-3xl gap-3">
          {ai === 'off' && <AiOff what="The drawing checker" />}
          {ai !== 'off' && needsAccount && (
            <Notice title="Sign in to check a drawing">
              <Link to="/account" className="font-medium text-link underline">
                Sign in or create an account
              </Link>
            </Notice>
          )}
        </div>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div>
            <input
              ref={picker}
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
              className="hidden"
              aria-label="Choose a drawing"
              onChange={(e) => {
                void choose(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            {file ? (
              <div className="overflow-hidden rounded-card border border-line">
                <div className="flex items-center gap-3 border-b border-line px-4 py-2">
                  <p className="min-w-0 flex-1 truncate font-medium">{file.name}</p>
                  <button type="button" className="btn-text" disabled={checking} onClick={() => picker.current?.click()}>
                    Replace
                  </button>
                  <button
                    type="button"
                    className="grid size-11 place-items-center rounded-control text-slate hover:bg-surface hover:text-bad"
                    disabled={checking}
                    onClick={() => setFile(null)}
                    aria-label="Remove file"
                  >
                    <Trash2 className="size-5" />
                  </button>
                </div>
                <div className="grid max-h-[70dvh] gap-4 overflow-auto bg-surface p-4">
                  {preview.pages.map((p, i) => (
                    <div key={i} className="rounded-sheet bg-sheet shadow-[0_1px_4px_rgb(11_33_69/0.18)]">
                      {p}
                    </div>
                  ))}
                  {preview.problem && <p className="text-bad">{preview.problem}</p>}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => picker.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault()
                  setOver(true)
                }}
                onDragLeave={() => setOver(false)}
                onDrop={drop}
                className={`grid min-h-[340px] w-full content-center justify-items-center gap-3 rounded-card border-2 border-dashed px-6 text-center transition-colors ${over ? 'border-blue bg-blue-tint' : 'border-line bg-surface hover:border-blue'}`}
              >
                {reading ? <LoaderCircle className="size-10 animate-spin text-link" aria-hidden /> : <FileUp className="size-10 text-link" aria-hidden />}
                <span className="font-display text-2xl font-semibold">{reading ? 'Opening your file' : 'Drop your drawing here, or choose a file'}</span>
                <span className="text-slate">JPG, PNG or PDF, up to 10 MB. PDFs can have up to {MAX_PDF_PAGES} pages.</span>
              </button>
            )}
            <p className="mt-3 text-[16px] text-slate">For photos: lay the sheet flat, use even light, and get the whole page in the picture.</p>
          </div>

          <div className="grid gap-6">
            <fieldset>
              <legend className="mb-2 font-semibold">What kind of drawing is it?</legend>
              <div className="grid gap-2">
                {DRAWING_CATEGORIES.map((c) => (
                  <label key={c} className="flex min-h-11 items-center gap-3 rounded-control border border-line px-4 has-checked:border-blue has-checked:bg-blue-tint">
                    <input type="radio" name="category" value={c} checked={category === c} disabled={checking} onChange={() => setCategory(c)} className="size-4.5 accent-blue" />
                    {c}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="instructions" className="mb-1 block font-semibold">
                Assignment instructions or rubric (optional)
              </label>
              <p id="instructions-help" className="mb-2 text-[16px] text-slate">
                Without them, the check covers only what is visible. It can’t tell you if the drawing meets the assignment.
              </p>
              <textarea
                id="instructions"
                aria-describedby="instructions-help"
                rows={5}
                maxLength={MAX_INSTRUCTIONS}
                disabled={checking}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="field"
                placeholder="Paste what your instructor asked for"
              />
            </div>
            {problem && <Notice tone="bad">{problem}</Notice>}
            {checking ? (
              <div className="grid gap-3 rounded-card bg-surface p-5" role="status">
                <p className="flex items-center gap-3 font-semibold">
                  <LoaderCircle className="size-5 animate-spin text-link" aria-hidden /> The AI is checking your drawing
                </p>
                <p className="text-slate">
                  {seconds < 45 ? 'It compares the views, lines and dimensions. Keep this page open.' : 'Detailed drawings can take longer. Still working.'}{' '}
                  <span aria-hidden>({seconds} s)</span>
                </p>
                <button type="button" className="btn btn-second" onClick={() => request.current?.abort()}>
                  Cancel
                </button>
              </div>
            ) : (
              <button className="btn btn-primary min-h-13 text-lg" disabled={ai !== 'ready' || needsAccount || reading}>
                Analyze drawing
              </button>
            )}
          </div>
        </div>
      </form>
    </AppPage>
  )
}
