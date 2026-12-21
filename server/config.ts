import { z } from 'zod'

const bool = z
  .string()
  .optional()
  .transform((v) => v === 'true' || v === '1')

const env = z.object({
  AI_PROVIDER: z.string().trim().toLowerCase().optional(),
  OPENROUTER_API_KEY: z.string().trim().optional(),
  OPENROUTER_MODEL: z.string().trim().optional(),
  OPENROUTER_BASE_URL: z.string().trim().optional(),
  GROQ_API_KEY: z.string().trim().optional(),
  GROQ_MODEL: z.string().trim().optional(),
  GROQ_BASE_URL: z.string().trim().optional(),
  GEMINI_API_KEY: z.string().trim().optional(),
  GEMINI_MODEL: z.string().trim().optional(),
  GEMINI_FALLBACK_MODEL: z.string().trim().optional(),
  GEMINI_BASE_URL: z.string().trim().optional(),
  ANTHROPIC_API_KEY: z.string().trim().optional(),
  ANTHROPIC_MODEL: z.string().trim().optional(),
  ANTHROPIC_BASE_URL: z.string().trim().optional(),
  PORT: z.coerce.number().int().default(8787),
  DAILY_AI_REQUEST_LIMIT: z.coerce.number().int().positive().default(300),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  ALLOWED_ORIGINS: z.string().default(''),
  VITE_SUPABASE_URL: z.string().trim().optional(),
  VITE_SUPABASE_ANON_KEY: z.string().trim().optional(),
  REQUIRE_SIGN_IN: bool,
})

export type ProviderSettings = { name: 'openrouter' | 'groq' | 'gemini' | 'anthropic'; apiKey: string; model: string; fallbackModel?: string; baseUrl?: string }

export type Config = {
  port: number
  provider: ProviderSettings | null
  dailyLimit: number
  trustProxy: number
  allowedOrigins: string[]
  supabase: { url: string; anonKey: string } | null
  requireSignIn: boolean
}

/** Free models on OpenRouter that read images, best first. */
const FREE_MODELS = 'nvidia/nemotron-3.5-super-vl:free,google/gemma-4-31b-it:free,openrouter/free'

export function loadConfig(source: NodeJS.ProcessEnv = process.env): Config {
  const e = env.parse(source)

  const openrouter: ProviderSettings | null = e.OPENROUTER_API_KEY
    ? { name: 'openrouter', apiKey: e.OPENROUTER_API_KEY, model: e.OPENROUTER_MODEL || FREE_MODELS, baseUrl: e.OPENROUTER_BASE_URL || undefined }
    : null
  const groq: ProviderSettings | null = e.GROQ_API_KEY
    ? { name: 'groq', apiKey: e.GROQ_API_KEY, model: e.GROQ_MODEL || 'qwen/qwen3.8-27b', baseUrl: e.GROQ_BASE_URL || undefined }
    : null
  const gemini: ProviderSettings | null = e.GEMINI_API_KEY
    ? { name: 'gemini', apiKey: e.GEMINI_API_KEY, model: e.GEMINI_MODEL || 'gemini-3.8-flash', fallbackModel: e.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite', baseUrl: e.GEMINI_BASE_URL || undefined }
    : null
  const anthropic: ProviderSettings | null = e.ANTHROPIC_API_KEY
    ? { name: 'anthropic', apiKey: e.ANTHROPIC_API_KEY, model: e.ANTHROPIC_MODEL || 'claude-sonnet-5-5', baseUrl: e.ANTHROPIC_BASE_URL || undefined }
    : null

  const supabase =
    e.VITE_SUPABASE_URL && e.VITE_SUPABASE_ANON_KEY
      ? { url: e.VITE_SUPABASE_URL.replace(/\/$/, ''), anonKey: e.VITE_SUPABASE_ANON_KEY }
      : null
  if (e.REQUIRE_SIGN_IN && !supabase) {
    throw new Error('REQUIRE_SIGN_IN is true, but VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are not set.')
  }

  return {
    port: e.PORT,
    // The one that was asked for, or else the first one that has a key.
    provider: [openrouter, groq, gemini, anthropic].find((p) => p?.name === e.AI_PROVIDER) ?? openrouter ?? groq ?? gemini ?? anthropic,
    dailyLimit: e.DAILY_AI_REQUEST_LIMIT,
    trustProxy: e.TRUST_PROXY,
    allowedOrigins: e.ALLOWED_ORIGINS.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean),
    supabase,
    requireSignIn: e.REQUIRE_SIGN_IN,
  }
}
