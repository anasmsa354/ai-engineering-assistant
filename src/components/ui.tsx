import { CircleAlert, X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'

export function DemoTag({ children = 'DEMO' }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md bg-navy px-2 py-0.5 text-[13px] font-semibold leading-5 text-white">{children}</span>
  )
}

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'bad'; title?: string; children: ReactNode }) {
  const look = { info: 'bg-blue-tint', warn: 'bg-warn-tint', bad: 'bg-bad-tint' }[tone]
  const icon = { info: 'text-link', warn: 'text-warn', bad: 'text-bad' }[tone]
  return (
    <div className={`flex gap-3 rounded-control px-4 py-3 ${look}`} role={tone === 'bad' ? 'alert' : undefined}>
      <CircleAlert className={`mt-0.5 size-5 shrink-0 ${icon}`} aria-hidden />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  )
}

/** Chat text. react-markdown never renders raw HTML, so model output cannot inject anything. */
export function ChatText({ children }: { children: string }) {
  return (
    <div className="prose-chat">
      <ReactMarkdown
        disallowedElements={['img', 'h1', 'h2', 'h3', 'table']}
        unwrapDisallowed
        components={{ a: ({ children: c, href }) => <a href={href} target="_blank" rel="noreferrer noopener" className="text-link underline">{c}</a> }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}

export function Thinking({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-slate" role="status">
      <span className="thinking flex gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <i key={i} className="size-2 rounded-full bg-blue" />
        ))}
      </span>
      {label}
    </div>
  )
}

export function Dialog({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (open && !d?.open) d?.showModal()
    if (!open && d?.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className="m-auto w-[min(92vw,460px)] rounded-card p-6 text-ink backdrop:bg-navy-deep/45"
    >
      <div className="mb-3 flex items-start justify-between gap-4">
        <h2 className="text-2xl">{title}</h2>
        <button className="-mr-2 -mt-1.5 grid size-11 shrink-0 place-items-center rounded-control hover:bg-surface" onClick={onClose} aria-label="Close">
          <X className="size-5" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
