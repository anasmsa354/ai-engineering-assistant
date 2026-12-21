import type { AiProvider } from '../../shared/ai/types'
import type { ProviderSettings } from '../config'
import { anthropicProvider } from './anthropic'
import { geminiProvider } from './gemini'

export const createProvider = (s: ProviderSettings): AiProvider =>
  s.name === 'gemini' ? geminiProvider(s) : anthropicProvider(s)
