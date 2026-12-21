import { newId } from '@/lib/id'
import { useCallback, useEffect, useRef, useState } from 'react'
import { MAX_IMAGES_PER_CHAT_REQUEST, MAX_MESSAGES } from '@shared/limits'
import type { TutorRequest } from '@shared/schemas'
import { ApiError, askTutor } from '@/lib/api'
import { useApp } from '@/lib/app'
import { toPayload, type PreparedFile } from '@/lib/files'
import { files, type History } from '@/lib/store'
import type { ChatMessage, Conversation } from '@/lib/types'

export const newConversation = (context: Conversation['context'] = null): Conversation => ({
  id: newId(),
  title: 'New conversation',
  messages: [],
  learner: null,
  context,
  updatedAt: new Date().toISOString(),
})

/** Everything the tutor needs to continue: recent messages, recent images, its own notes, and the drawing if there is one. */
async function buildRequest(c: Conversation, history: History): Promise<TutorRequest> {
  const recent = c.messages.slice(-(MAX_MESSAGES - 1))
  const images = new Set(recent.flatMap((m) => m.attachments.map((a) => a.id)).slice(-(c.context ? MAX_IMAGES_PER_CHAT_REQUEST - 1 : MAX_IMAGES_PER_CHAT_REQUEST)))
  const messages = await Promise.all(
    recent.map(async (m) => {
      const found = await Promise.all(m.attachments.filter((a) => images.has(a.id)).map((a) => files.get(a.id)))
      const missing = m.attachments.length > 0 && !found.some(Boolean)
      return {
        role: m.role,
        text: missing ? `${m.text}\n(The student sent an image here earlier.)` : m.text,
        images: await Promise.all(found.flatMap((f) => (f ? [toPayload(f.blob, f.mediaType)] : []))),
      }
    }),
  )
  let context: TutorRequest['context'] = null
  if (c.context) {
    const r = await history.get('reviews', c.context.reviewId)
    if (r) {
      const f = await files.get(r.file.id)
      context = {
        category: r.category,
        instructions: r.instructions,
        review: r.review,
        focusIssue: c.context.focusIssue,
        drawing: f ? await toPayload(f.blob, f.mediaType) : null,
      }
    }
  }
  return { messages, learner: c.learner, context }
}

export function useTutor(id: string | undefined, onCreated: (id: string) => void) {
  const { history, ready, owner } = useApp()
  const [chat, setChat] = useState<Conversation>(newConversation)
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>(id ? 'loading' : 'ready')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const current = useRef(chat)
  const request = useRef<AbortController | null>(null)

  const show = (c: Conversation) => {
    current.current = c
    setChat(c)
  }
  const stop = useCallback(() => {
    request.current?.abort()
    request.current = null
    setBusy(false)
  }, [])

  // Open the conversation in the address, or an empty one.
  useEffect(() => {
    if (!ready || id === current.current.id) return
    stop()
    setError(null)
    if (!id) {
      show(newConversation())
      setStatus('ready')
      return
    }
    let live = true
    setStatus('loading')
    history.get('conversations', id).then(
      (c) => {
        if (!live) return
        if (c) show(c)
        setStatus(c ? 'ready' : 'missing')
      },
      () => live && setStatus('missing'),
    )
    return () => {
      live = false
    }
  }, [id, ready, history, stop])

  useEffect(() => () => request.current?.abort(), [])

  const ask = useCallback(async () => {
    const c = current.current
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError(null)
    try {
      const r = await askTutor(await buildRequest(c, history), controller.signal)
      const message: ChatMessage = { id: newId(), role: 'tutor', text: r.message, attachments: [], suggestions: r.suggested_replies }
      const next: Conversation = {
        ...c,
        messages: [...c.messages, message],
        learner: { stage: r.stage, concept: r.concept, known: r.known, gap: r.gap },
        updatedAt: new Date().toISOString(),
      }
      show(next)
      await history.save('conversations', next)
    } catch (e) {
      if (controller.signal.aborted) return
      setError(e instanceof ApiError ? e.message : 'The answer arrived, but it could not be saved. Check your connection or free some space in your browser.')
    } finally {
      if (request.current === controller) {
        request.current = null
        setBusy(false)
      }
    }
  }, [history])

  const send = useCallback(
    async (text: string, image: PreparedFile | null = null, startWith?: Conversation) => {
      if (request.current) return
      const base = startWith ?? current.current
      const attachments = image ? [await files.add(image.blob, image.name, image.mediaType, owner)] : []
      const message: ChatMessage = { id: newId(), role: 'student', text, attachments }
      const next: Conversation = {
        ...base,
        title: base.messages.length ? base.title : (text || image?.name || 'Image').slice(0, 80),
        messages: [...base.messages, message],
        updatedAt: new Date().toISOString(),
      }
      show(next)
      setStatus('ready')
      if (!base.messages.length) onCreated(next.id)
      await history.save('conversations', next).catch(() => {})
      await ask()
    },
    [ask, history, onCreated, owner],
  )

  return { chat, status, busy, error, send, stop, retry: ask }
}
