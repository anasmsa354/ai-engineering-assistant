import type { NextFunction, Request, Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import type { Config } from '../config'
import { errors } from '../../shared/errors'

/** Refuses browser requests that come from other websites. */
export const originGuard = (config: Config) => (req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin
  if (!origin) return next() // not a cross-site browser request
  let host: string
  try {
    host = new URL(origin).host
  } catch {
    return next(errors.origin())
  }
  if (host === req.headers.host) return next()
  if (!config.allowedOrigins.includes(origin)) return next(errors.origin())
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Vary', 'Origin')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST')
  if (req.method === 'OPTIONS') return void res.status(204).end()
  next()
}

export const perMinute = (limit: number) =>
  rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(errors.tooFast()),
  })

/** One counter for the whole site, so a shared key cannot be drained in a day. */
export function dailyCap(limit: number) {
  let day = ''
  let used = 0
  return (_req: Request, _res: Response, next: NextFunction) => {
    const today = new Date().toISOString().slice(0, 10)
    if (today !== day) [day, used] = [today, 0]
    if (used >= limit) return next(errors.dailyLimit())
    used += 1
    next()
  }
}

/** When accounts are required, asks Supabase whether the visitor's token is real. */
export const signInGuard = (config: Config) => async (req: Request, _res: Response, next: NextFunction) => {
  if (!config.requireSignIn || !config.supabase) return next()
  const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  if (!token) return next(errors.signIn())
  try {
    const r = await fetch(`${config.supabase.url}/auth/v1/user`, {
      headers: { apikey: config.supabase.anonKey, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    })
    next(r.ok ? undefined : errors.signIn())
  } catch {
    next(errors.signIn())
  }
}
