import { ArrowUp, Check, Copy, ImagePlus, LoaderCircle, Plus, RotateCcw, ScanSearch, Square, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { MAX_MESSAGE } from '@shared/limits'
import type { LearnerState } from '@shared/schemas'
import { Mark } from '@/components/Shell'
import { ChatText, DemoTag, Notice, Thinking } from '@/components/ui'
import { useStoredFile } from '@/lib/app'
import { FileProblem, prepareFile, type PreparedFile } from '@/lib/files'
import type { Attachment, ChatMessage } from '@/lib/types'

function AttachedImage({ file }: { file: Attachment }) {
  const stored = useStoredFile(file.id)
  if (stored === undefined) return <div className="h-32 w-40 rounded-lg bg-surface" />
  if (!stored) return <p className="text-[15px] text-slate">{file.name} (this image is only stored on the device it was sent from)</p>
  return <img src={stored.url} alt={file.name} className="max-h-64 max-w-full rounded-lg border border-line bg-sheet" />
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => setDone(false), 1600)
    return () => clearTimeout(t)
  }, [done])
  return (
    <button
      className="-ml-2.5 mt-1 grid size-10 place-items-center rounded-control text-slate hover:bg-surface hover:text-ink"
      onClick={() => navigator.clipboard?.writeText(text).then(() => setDone(true), () => {})}
      aria-label={done ? 'Copied' : 'Copy message'}
      title={done ? 'Copied' : 'Copy'}
    >
      {done ? <Check className="size-4.5" /> : <Copy className="size-4.5" />}
    </button>
  )
}

type ThreadProps = {
  messages: ChatMessage[]
  busy: boolean
  error?: { message: string; retry: () => void } | null
  onSuggestion: (text: string) => void
}

export function ChatThread({ messages, busy, error, onSuggestion }: ThreadProps) {
  const end = useRef<HTMLDivElement>(null)
  const last = messages.at(-1)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [messages.length, busy, error])

  return (
    <div className="grid gap-6" role="log" aria-label="Conversation" aria-live="polite">
      {messages.map((m) =>
        m.role === 'student' ? (
          <div key={m.id} className="appear ml-auto grid max-w-[85%] justify-items-end gap-2">
            {m.attachments.map((a) => (
              <AttachedImage key={a.id} file={a} />
            ))}
            {m.text && (
              <p className="whitespace-pre-wrap rounded-card rounded-br-sm bg-blue-tint px-4 py-2.5 [overflow-wrap:anywhere]">
                <span className="sr-only">You: </span>
                {m.text}
              </p>
            )}
          </div>
        ) : (
          <div key={m.id} className="appear flex gap-3">
            <Mark className="mt-0.5 size-7" />
            <div className="min-w-0 max-w-[64ch] flex-1">
              {m.demo ? (
                <p className="mb-1.5">
                  <span className="sr-only">Tutor </span>
                  <DemoTag>DEMO, scripted</DemoTag>
                </p>
              ) : (
                <span className="sr-only">Tutor: </span>
              )}
              <ChatText>{m.text}</ChatText>
              {!m.demo && <CopyButton text={m.text} />}
            </div>
          </div>
        ),
      )}
      {busy && (
        <div className="flex items-center gap-3">
          <Mark className="size-7" />
          <Thinking label="Thinking about your answer" />
        </div>
      )}
      {error && (
        <Notice tone="bad">
          <p>{error.message}</p>
          <button className="btn-text" onClick={error.retry}>
            <RotateCcw className="size-4" aria-hidden /> Send again
          </button>
        </Notice>
      )}
      {!busy && !error && last?.role === 'tutor' && !!last.suggestions?.length && (
        <div className="flex flex-wrap gap-2 pl-10" aria-label="Quick replies" role="group">
          {last.suggestions.map((s) => (
            <button
              key={s}
              onClick={() => onSuggestion(s)}
              className="min-h-11 rounded-control border border-blue/40 bg-paper px-4 py-2 text-left font-medium leading-snug text-link-strong transition-colors hover:border-blue hover:bg-blue-tint"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      <div ref={end} />
    </div>
  )
}

type ComposerProps = {
  onSend: (text: string, image: PreparedFile | null) => void
  onStop?: () => void
  busy: boolean
  disabled?: boolean
  allowImages?: boolean
  placeholder?: string
  /** Put the cursor in the box when it appears, on devices with a real keyboard. */
  autoFocus?: boolean
}

export function Composer({ onSend, onStop, busy, disabled, allowImages = true, placeholder = 'Say what you tried, or where you got stuck', autoFocus }: ComposerProps) {
  const [menu, setMenu] = useState(false)
  const [over, setOver] = useState(false)
  const menuBox = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('')
  const [image, setImage] = useState<(PreparedFile & { url: string }) | null>(null)
  const [problem, setProblem] = useState('')
  const [loading, setLoading] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const picker = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`
  }, [text])
  useEffect(() => () => void (image && URL.revokeObjectURL(image.url)), [image])
  useEffect(() => {
    if (autoFocus && !disabled && matchMedia('(pointer: fine)').matches) box.current?.focus({ preventScroll: true })
  }, [autoFocus, disabled])
  useEffect(() => {
    if (!menu) return
    const close = (e: Event) => {
      if (e instanceof globalThis.KeyboardEvent ? e.key === 'Escape' : !menuBox.current?.contains(e.target as Node)) setMenu(false)
    }
    addEventListener('pointerdown', close)
    addEventListener('keydown', close)
    return () => {
      removeEventListener('pointerdown', close)
      removeEventListener('keydown', close)
    }
  }, [menu])

  const attach = async (file: File | undefined) => {
    if (!file) return
    setProblem('')
    setLoading(true)
    try {
      const p = await prepareFile(file, { allowPdf: false })
      setImage({ ...p, url: URL.createObjectURL(p.blob) })
    } catch (e) {
      setProblem(e instanceof FileProblem ? e.message : 'That image could not be opened. Try another one.')
    } finally {
      setLoading(false)
    }
  }

  const send = (e?: FormEvent) => {
    e?.preventDefault()
    if (busy || disabled || loading || (!text.trim() && !image)) return
    onSend(text.trim(), image)
    setText('')
    setImage(null)
    box.current?.focus()
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  return (
    <form
      onSubmit={send}
      onDragOver={(e) => {
        if (!allowImages || disabled) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        if (!allowImages || disabled) return
        e.preventDefault()
        setOver(false)
        void attach(e.dataTransfer.files[0])
      }}
      className={`rounded-[20px] border bg-paper p-2.5 shadow-[0_2px_12px_rgb(11_33_69/0.07)] transition-colors focus-within:border-blue ${over ? 'border-blue bg-blue-tint' : 'border-line'}`}
    >
      {image && (
        <div className="mb-2 flex items-center gap-3 rounded-lg bg-surface p-2">
          <img src={image.url} alt="" className="size-14 rounded object-cover" />
          <span className="min-w-0 flex-1 truncate">{image.name}</span>
          <button type="button" className="grid size-11 place-items-center rounded-control hover:bg-paper" onClick={() => setImage(null)} aria-label="Remove image">
            <X className="size-5" />
          </button>
        </div>
      )}
      {problem && <p className="px-2 pb-2 text-bad" role="alert">{problem}</p>}
      <textarea
        ref={box}
        rows={1}
        value={text}
        maxLength={MAX_MESSAGE}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={key}
        onPaste={(e) => {
          const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/'))
          if (f && allowImages) {
            e.preventDefault()
            void attach(f)
          }
        }}
        aria-label="Your message"
        placeholder={placeholder}
        className="block max-h-[180px] min-h-11 w-full resize-none bg-transparent px-2 py-2 leading-6 outline-none placeholder:text-slate/80 disabled:cursor-not-allowed"
      />
      <div className="flex items-center justify-between gap-2">
        {allowImages ? (
          <div className="relative" ref={menuBox}>
            <input
              ref={picker}
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              aria-label="Attach an image"
              onChange={(e) => {
                void attach(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <button
              type="button"
              disabled={disabled || loading}
              onClick={() => setMenu(!menu)}
              aria-expanded={menu}
              aria-label="Add"
              title="Add a photo or check a drawing"
              className="grid size-11 place-items-center rounded-control text-slate hover:bg-surface hover:text-ink disabled:opacity-50"
            >
              {loading ? <LoaderCircle className="size-5 animate-spin" /> : <Plus className="size-5.5" />}
            </button>
            {menu && (
              <div className="appear absolute bottom-12 left-0 z-20 grid w-72 gap-0.5 rounded-card border border-line bg-paper p-1.5 shadow-[0_8px_28px_rgb(0_0_0/0.18)]">
                <button
                  type="button"
                  className="flex min-h-12 items-center gap-3 rounded-control px-3 text-left hover:bg-surface"
                  onClick={() => {
                    setMenu(false)
                    picker.current?.click()
                  }}
                >
                  <ImagePlus className="size-5 shrink-0 text-link" aria-hidden /> Attach a photo of your work
                </button>
                <Link to="/check" className="flex min-h-12 items-center gap-3 rounded-control px-3 hover:bg-surface">
                  <ScanSearch className="size-5 shrink-0 text-link" aria-hidden /> Check a finished drawing
                </Link>
              </div>
            )}
          </div>
        ) : (
          <span />
        )}
        {busy && onStop ? (
          <button type="button" onClick={onStop} className="btn btn-second size-11 shrink-0 !px-0" aria-label="Stop">
            <Square className="size-4 fill-current" />
          </button>
        ) : (
          <button type="submit" disabled={disabled || busy || (!text.trim() && !image)} className="btn btn-primary size-11 shrink-0 !px-0" aria-label="Send">
            <ArrowUp className="size-5" />
          </button>
        )}
      </div>
    </form>
  )
}

const STAGE_LABELS = [
  ['understand', 'Find the topic'],
  ['diagnose', 'Find where you get stuck'],
  ['explain', 'Explain the idea'],
  ['practice', 'You try a step'],
  ['evaluate', 'Check your understanding'],
  ['complete', 'Use it in your own work'],
] as const

/** Shows what the tutor thinks so far. Students can see it and correct it. */
export function LearnerPanel({ learner }: { learner: LearnerState | null }) {
  const at = STAGE_LABELS.findIndex(([k]) => k === (learner?.stage ?? 'understand'))
  return (
    <div className="grid gap-6">
      <section>
        <h2 className="mb-3 text-xl">Where we are</h2>
        <ol className="relative grid gap-2.5">
          {STAGE_LABELS.map(([k, label], i) => (
            <li key={k} className="flex items-center gap-3" aria-current={i === at ? 'step' : undefined}>
              <span
                className={`size-3 shrink-0 rounded-full border-2 ${i < at ? 'border-blue bg-blue' : i === at ? 'border-blue bg-paper ring-4 ring-blue-tint' : 'border-line bg-paper'}`}
              />
              <span className={i === at ? 'font-semibold' : 'text-slate'}>{label}</span>
            </li>
          ))}
        </ol>
      </section>
      {learner?.concept && (
        <section>
          <h3 className="mb-1 text-lg">Working on</h3>
          <p>{learner.concept}</p>
        </section>
      )}
      {learner?.gap && (
        <section>
          <h3 className="mb-1 text-lg">Still tricky</h3>
          <p>{learner.gap}</p>
        </section>
      )}
      {!!learner?.known.length && (
        <section>
          <h3 className="mb-1 text-lg">You already showed</h3>
          <ul className="grid gap-1.5">
            {learner.known.map((k) => (
              <li key={k} className="border-l-2 border-ok pl-3">
                {k}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
