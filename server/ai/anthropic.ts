import Anthropic, { APIConnectionTimeoutError, APIError, APIUserAbortError } from '@anthropic-ai/sdk'
import type { ProviderSettings } from '../config'
import { errors } from '../../shared/errors'
import type { AiProvider, Part } from '../../shared/ai/types'

const toBlock = (p: Part): Anthropic.ContentBlockParam => {
  if ('text' in p) return { type: 'text', text: p.text }
  const { mediaType, data } = p.file
  return mediaType === 'application/pdf'
    ? { type: 'document', source: { type: 'base64', media_type: mediaType, data } }
    : { type: 'image', source: { type: 'base64', media_type: mediaType, data } }
}

export function anthropicProvider(s: ProviderSettings): AiProvider {
  const client = new Anthropic({ apiKey: s.apiKey, baseURL: s.baseUrl, maxRetries: 2 })
  return {
    async generateJson({ system, turns, schema, maxTokens, signal }) {
      try {
        const res = await client.messages.create(
          {
            model: s.model,
            max_tokens: maxTokens,
            system,
            messages: turns.map((t) => ({ role: t.role, content: t.parts.map(toBlock) })),
            output_config: { format: { type: 'json_schema', schema } },
          },
          { signal },
        )
        if (res.stop_reason === 'refusal') throw errors.aiDeclined()
        if (res.stop_reason === 'max_tokens') throw errors.aiBadOutput()
        return res.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
      } catch (e) {
        if (e instanceof APIUserAbortError || e instanceof APIConnectionTimeoutError) throw errors.aiTimeout()
        if (e instanceof APIError) {
          if (e.status === 429 || e.status === 529) throw errors.aiBusy()
          if (e.status === 401 || e.status === 403 || e.status === 404) throw errors.aiKey()
          console.error('[ai] anthropic error', e.status, e.name)
          if (e.status === 400) throw errors.badFile('The AI could not open that file. Export it again, or take a clearer photo.')
          throw errors.aiDown()
        }
        throw e
      }
    },
  }
}
