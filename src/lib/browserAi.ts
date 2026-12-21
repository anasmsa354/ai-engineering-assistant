import { runReview, runTutor } from '@shared/ai/tasks'
import type { AiProvider } from '@shared/ai/types'
import { AppError, errors } from '@shared/errors'
import { reviewRequest, tutorRequest, type FilePayload, type ReviewRequest, type TutorRequest } from '@shared/schemas'
import { hostUse } from './env'

/**
 * Used only when the site is opened inside Claude as an artifact.
 * There is no server and no key: the visitor's own Claude account answers, after they allow it.
 * The same prompts, rules and validation as on the server apply.
 */
type Turn = { role: 'user' | 'assistant'; content: string }
type Sample = {
  json(input: Turn[], options: { cache: false; signal: AbortSignal; images?: Blob[]; modelTier: 'default' | 'complex' }): Promise<unknown>
  limits(): Promise<{ images?: { maxCount: number } }>
}

const connect = () => hostUse('sample') as Promise<Sample | null>
export const browserAiReady = async () => (await connect()) !== null

const toBlob = (f: FilePayload) => new Blob([Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0))], { type: f.mediaType })

/** Claude takes images here, so PDF pages are turned into images first. */
async function toImages(f: FilePayload): Promise<Blob[]> {
  if (f.mediaType !== 'application/pdf') return [toBlob(f)]
  const { pdfToImages } = await import('./pdf')
  return Promise.all((await pdfToImages(toBlob(f))).map((url) => fetch(url).then((r) => r.blob()).catch(() => dataUrlToBlob(url))))
}
/** Some pages may not fetch data: addresses. */
const dataUrlToBlob = (url: string) => toBlob({ mediaType: 'image/png', data: url.slice(url.indexOf(',') + 1) })

const explain = (e: unknown): never => {
  if (e instanceof AppError) throw e
  switch ((e as { code?: string }).code) {
    case 'not_granted':
      throw new AppError('NOT_ALLOWED', 403, 'This page needs your permission to use Claude. Reload it, then choose Allow when Claude asks.')
    case 'sampling_disabled':
    case 'not_declared':
    case 'capability_disabled':
    case 'capability_removed':
      throw new AppError('AI_NOT_CONFIGURED', 503, 'Claude is not available to this page for your account. Demo mode still works.')
    case 'images_unavailable':
      throw new AppError('NO_IMAGES', 503, 'Images can’t be sent from this view. Open the page in the Claude app, or describe the drawing in words.')
    case 'rate_limited':
      throw new AppError('AI_BUSY', 429, 'You have reached a Claude usage limit, or sent a lot at once. Wait a little, then try again.')
    case 'session_expired':
      throw new AppError('SIGN_IN_REQUIRED', 401, 'Your Claude session has ended. Sign in to Claude again, then reload this page.')
    case 'image_rejected':
      throw errors.badFile('Claude could not open that image. Save it again as JPG or PNG.')
    case 'refused':
      throw errors.aiDeclined()
    case 'invalid_json':
    case 'empty_completion':
      throw errors.aiBadOutput()
    default:
      throw errors.aiDown()
  }
}

const provider = (sample: Sample, modelTier: 'default' | 'complex'): AiProvider => ({
  async generateJson({ system, turns, schema, signal }) {
    const images: Blob[] = []
    const input: Turn[] = [
      {
        role: 'user',
        content: `${system}\n\nOUTPUT\nReply with one JSON object and nothing else. It must match this JSON Schema:\n${JSON.stringify(schema)}\n\nEvery image is attached to the last message, numbered in the order it was sent. The conversation starts now.`,
      },
    ]
    for (const t of turns) {
      const text: string[] = []
      for (const p of t.parts) {
        if ('text' in p) text.push(p.text)
        else
          for (const image of await toImages(p.file)) {
            images.push(image)
            text.push(`[Image ${images.length}]`)
          }
      }
      input.push({ role: t.role, content: text.join('\n') })
    }
    const max = images.length ? ((await sample.limits().catch(() => null))?.images?.maxCount ?? 0) : 0
    if (images.length > max) explain({ code: 'images_unavailable' })
    try {
      return JSON.stringify(await sample.json(input, { cache: false, signal, modelTier, ...(images.length ? { images } : {}) }))
    } catch (e) {
      return explain(e)
    }
  },
})

const ready = async () => {
  const sample = await connect()
  if (!sample) throw errors.notConfigured()
  return sample
}
export const tutorInBrowser = async (r: TutorRequest, signal: AbortSignal) => runTutor(provider(await ready(), 'default'), tutorRequest.parse(r), signal)
export const reviewInBrowser = async (r: ReviewRequest, signal: AbortSignal) => runReview(provider(await ready(), 'complex'), reviewRequest.parse(r), signal)
