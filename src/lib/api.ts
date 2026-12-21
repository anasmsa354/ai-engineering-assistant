import {
  apiError,
  health,
  review,
  tutorReply,
  type Health,
  type Review,
  type ReviewRequest,
  type TutorReply,
  type TutorRequest,
} from '@shared/schemas'
import type { ZodType } from 'zod'
import { NO_SERVER } from './env'
import { accessToken } from './supabase'

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

async function call<T>(path: string, schema: ZodType<T>, body?: unknown, signal?: AbortSignal): Promise<T> {
  const token = body ? await accessToken() : null
  let res: Response
  try {
    res = await fetch(`${import.meta.env.VITE_API_URL ?? ''}/api${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (e) {
    if (signal?.aborted) throw e
    throw new ApiError('OFFLINE', 'The server could not be reached. Check your connection, then try again.')
  }
  const json: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const known = apiError.safeParse(json)
    throw known.success
      ? new ApiError(known.data.error.code, known.data.error.message)
      : new ApiError('SERVER_ERROR', 'The server gave an unexpected answer. Try again in a moment.')
  }
  // Checked again in the browser: nothing malformed ever reaches the page.
  const parsed = schema.safeParse(json)
  if (!parsed.success) throw new ApiError('BAD_ANSWER', 'The answer was incomplete, so it is not shown. Try again.')
  return parsed.data
}

export const getHealth = (): Promise<Health> => call('/health', health)

/** Runs the AI in the page when there is no server, with the same kind of errors. */
async function inBrowser<T>(run: (m: typeof import('./browserAi')) => Promise<T>): Promise<T> {
  try {
    return await run(await import('./browserAi'))
  } catch (e) {
    const known = e as { code?: string; message?: string }
    throw known.code && known.message ? new ApiError(known.code, known.message) : new ApiError('SERVER_ERROR', 'Something went wrong. Try again.')
  }
}
export const askTutor = (r: TutorRequest, signal: AbortSignal): Promise<TutorReply> =>
  NO_SERVER ? inBrowser((m) => m.tutorInBrowser(r, signal)) : call('/tutor', tutorReply, r, signal)
export const checkDrawing = (r: ReviewRequest, signal: AbortSignal): Promise<Review> =>
  NO_SERVER ? inBrowser((m) => m.reviewInBrowser(r, signal)) : call('/review', review, r, signal)
