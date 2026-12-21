import type { AiProvider } from '../../shared/ai/types'
import type { ProviderSettings } from '../config'
import { anthropicProvider } from './anthropic'
import { geminiProvider } from './gemini'
import { openAiStyleProvider } from './openai'

const PROVIDERS = { openrouter: openAiStyleProvider, groq: openAiStyleProvider, gemini: geminiProvider, anthropic: anthropicProvider }

export const createProvider = (s: ProviderSettings): AiProvider => PROVIDERS[s.name](s)
