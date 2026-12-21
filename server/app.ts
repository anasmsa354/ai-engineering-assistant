import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import express, { type NextFunction, type Request, type Response } from 'express'
import helmet from 'helmet'
import type { ZodType } from 'zod'
import { MAX_IMAGES_PER_CHAT_REQUEST } from '../shared/limits'
import { reviewRequest, tutorRequest, type Health } from '../shared/schemas'
import { runReview, runTutor } from '../shared/ai/tasks'
import type { AiProvider } from '../shared/ai/types'
import { createProvider } from './ai/provider'
import type { Config } from './config'
import { AppError, errors } from '../shared/errors'
import { checkFile } from './security/files'
import { dailyCap, originGuard, perMinute, signInGuard } from './security/guards'

const AI_TIMEOUT_MS = 100_000

const parse = <T>(schema: ZodType<T>, body: unknown): T => {
  const r = schema.safeParse(body)
  if (r.success) return r.data
  const first = r.error.issues[0]
  throw errors.badRequest(`The request was not valid (${first?.path.join('.') || 'body'}: ${first?.message}).`)
}

/** Stops paying for an answer when the student leaves the page, or it takes too long. */
const requestSignal = (res: Response) => {
  const gone = new AbortController()
  res.on('close', () => !res.writableEnded && gone.abort())
  return AbortSignal.any([gone.signal, AbortSignal.timeout(AI_TIMEOUT_MS)])
}

export function createApp(config: Config, options: { provider?: AiProvider; staticDir?: string } = {}) {
  const ai = options.provider ?? (config.provider ? createProvider(config.provider) : null)
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', config.trustProxy)

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'blob:', 'data:'],
          fontSrc: ["'self'", 'data:'],
          workerSrc: ["'self'", 'blob:'],
          connectSrc: ["'self'", ...(config.supabase ? [config.supabase.url, config.supabase.url.replace(/^http/, 'ws')] : [])],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: null, // keeps http://localhost working
        },
      },
    }),
  )

  const api = express.Router()
  api.use(originGuard(config))
  api.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })

  api.get('/health', (_req, res) => {
    const body: Health = {
      ok: true,
      ai: { configured: ai !== null, provider: config.provider?.name ?? null, model: config.provider?.model ?? null, readsPdf: !['openrouter', 'groq'].includes(config.provider?.name ?? '') },
      signInRequired: config.requireSignIn,
    }
    res.json(body)
  })

  const cap = dailyCap(config.dailyLimit)
  const needsAi = (_req: Request, _res: Response, next: NextFunction) => next(ai ? undefined : errors.notConfigured())
  // The order matters: cheap refusals come first, large bodies are read last.
  const guarded = (limit: number) => [perMinute(limit), needsAi, signInGuard(config), express.json({ limit: '15mb' })]

  // Uploaded work is only ever held in memory for the length of one request. Nothing is written to disk or logged.
  api.post('/review', ...guarded(8), async (req, res, next) => {
    const body = parse(reviewRequest, req.body)
    checkFile(body.file)
    cap(req, res, (e?: unknown) => {
      if (e) return next(e)
      runReview(ai!, body, requestSignal(res)).then((r) => res.json(r), next)
    })
  })

  api.post('/tutor', ...guarded(24), async (req, res, next) => {
    const body = parse(tutorRequest, req.body)
    const images = body.messages.flatMap((m) => m.images)
    if (images.length > MAX_IMAGES_PER_CHAT_REQUEST) throw errors.badRequest('Too many images in one request.')
    images.forEach((f) => checkFile(f, { allowPdf: false }))
    if (body.context?.drawing) checkFile(body.context.drawing)
    cap(req, res, (e?: unknown) => {
      if (e) return next(e)
      runTutor(ai!, body, requestSignal(res)).then((r) => res.json(r), next)
    })
  })

  api.use((_req, _res, next) => next(new AppError('NOT_FOUND', 404, 'There is nothing at this address.')))
  app.use('/api', api)

  const dir = resolve(options.staticDir ?? 'dist')
  if (existsSync(resolve(dir, 'index.html'))) {
    app.use(
      express.static(dir, {
        index: 'index.html',
        // Files in /assets have a fingerprint in their name. Everything else must be checked for updates.
        setHeaders: (res, path) => void res.setHeader('Cache-Control', /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache'),
      }),
    )
    app.get('/{*path}', (_req, res) => res.sendFile(resolve(dir, 'index.html')))
  }

  app.use((e: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent || res.destroyed) return
    let err: AppError
    if (e instanceof AppError) err = e
    else if ((e as { type?: string }).type === 'entity.too.large') err = errors.tooLarge()
    else if ((e as { type?: string }).type === 'entity.parse.failed') err = errors.badRequest('The request was not valid JSON.')
    else {
      // Log what kind of error it was, never what the student sent.
      console.error('[server]', e instanceof Error ? `${e.name}: ${e.message.slice(0, 200)}` : 'unknown error')
      err = new AppError('SERVER_ERROR', 500, 'Something went wrong on the server. Try again.')
    }
    res.status(err.status).json({ error: { code: err.code, message: err.message } })
  })

  return app
}
