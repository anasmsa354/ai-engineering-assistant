import { ApiError, GoogleGenAI, type Part as GeminiPart } from '@google/genai'
import type { ProviderSettings } from '../config'
import { AppError, errors } from '../../shared/errors'
import type { AiProvider, Part } from '../../shared/ai/types'

const toPart = (p: Part): GeminiPart =>
  'text' in p ? { text: p.text } : { inlineData: { mimeType: p.file.mediaType, data: p.file.data } }

export function geminiProvider(s: ProviderSettings): AiProvider {
  const client = new GoogleGenAI({
    apiKey: s.apiKey,
    httpOptions: { ...(s.baseUrl ? { baseUrl: s.baseUrl } : {}), retryOptions: { attempts: 3 } },
  })
  return {
    async generateJson({ system, turns, schema, maxTokens, signal }) {
      try {
        const res = await client.models.generateContent({
          model: s.model,
          contents: turns.map((t) => ({ role: t.role === 'user' ? 'user' : 'model', parts: t.parts.map(toPart) })),
          config: {
            systemInstruction: system,
            responseMimeType: 'application/json',
            responseJsonSchema: schema,
            maxOutputTokens: maxTokens,
            abortSignal: signal,
          },
        })
        const finish = String(res.candidates?.[0]?.finishReason ?? '')
        if (res.promptFeedback?.blockReason || ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST'].includes(finish)) {
          throw errors.aiDeclined()
        }
        if (finish === 'MAX_TOKENS' || !res.text) throw errors.aiBadOutput()
        return res.text
      } catch (e) {
        if (e instanceof AppError) throw e
        if (signal.aborted) throw errors.aiTimeout()
        if (e instanceof ApiError) {
          if (e.status === 429) throw errors.aiBusy()
          const badKey = e.status === 400 && /api key/i.test(e.message)
          if (badKey || [401, 403, 404].includes(e.status)) throw errors.aiKey()
          console.error('[ai] gemini error', e.status)
          if (e.status === 400) throw errors.badFile('The AI could not open that file. Export it again, or take a clearer photo.')
        }
        throw errors.aiDown()
      }
    },
  }
}
