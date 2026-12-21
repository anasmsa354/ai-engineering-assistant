import type { AiProvider, Part } from '../../shared/ai/types'
import { AppError, errors } from '../../shared/errors'
import type { ProviderSettings } from '../config'

const MAX_IMAGES = 3 // Groq's limit, and it keeps free models quick

type Content = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }

const toContent = (p: Part): Content => {
  if ('text' in p) return { type: 'text', text: p.text }
  if (p.file.mediaType === 'application/pdf') throw errors.badFile('This AI service reads images only. Save the page as JPG or PNG.')
  return { type: 'image_url', image_url: { url: `data:${p.file.mediaType};base64,${p.file.data}` } }
}

const SERVICES = { openrouter: 'https://openrouter.ai/api/v1', groq: 'https://api.groq.com/openai/v1' }

/** OpenRouter and Groq speak the same language. Both have a free plan without a bank card, and models that read images. */
export function openAiStyleProvider(s: ProviderSettings): AiProvider {
  const openRouter = s.name === 'openrouter'
  const url = `${s.baseUrl ?? SERVICES[openRouter ? 'openrouter' : 'groq']}/chat/completions`

  return {
    async generateJson({ system, turns, schema, maxTokens, signal }) {
      // Too many images: keep the first one (the drawing being discussed) and the newest.
      const images = turns.flatMap((t) => t.parts.filter((p) => 'file' in p))
      const dropped = new Set<Part>(images.length > MAX_IMAGES ? images.slice(1, images.length - (MAX_IMAGES - 1)) : [])

      const body = JSON.stringify({
        // OpenRouter tries the next model by itself when one is busy.
        ...(openRouter ? { models: s.model.split(',').map((m) => m.trim()), reasoning: { effort: 'low' } } : { model: s.model }),
        // On Groq this counts towards the free plan's limit per minute.
        max_completion_tokens: openRouter ? maxTokens : Math.min(maxTokens, 6000),
        messages: [
          // Not every free model follows the schema setting, so it is written out as well.
          { role: 'system', content: `${system}\n\nReply with one JSON object and nothing else. It must match this JSON Schema:\n${JSON.stringify(schema)}` },
          ...turns.map((t) => {
            const parts = t.parts.filter((p) => !dropped.has(p)).map(toContent)
            return { role: t.role, content: t.role === 'assistant' ? parts.map((p) => ('text' in p ? p.text : '')).join('\n') : parts }
          }),
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } },
      })

      let res: Response
      let json: { choices?: { finish_reason: string; message: { content: string | null } }[]; error?: { message?: string; code?: string | number } } | null
      try {
        res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${s.apiKey}`, 'Content-Type': 'application/json' }, body, signal })
        json = await res.json().catch(() => null)
      } catch {
        throw signal.aborted ? errors.aiTimeout() : errors.aiDown()
      }

      // OpenRouter can report a problem inside a normal answer.
      const status = res.ok && json?.error ? Number(json.error.code) || 502 : res.status
      if (status >= 400) {
        // The service's reason, with anything that looks like a key removed.
        console.error(`[ai] ${s.name}`, status, String(json?.error?.message ?? '').replace(/[A-Za-z0-9_-]{30,}/g, '***').slice(0, 300))
        if (json?.error?.code === 'json_validate_failed') throw errors.aiBadOutput()
        if ([429, 498, 503].includes(status)) throw errors.aiBusy()
        if ([401, 402, 403, 404].includes(status)) throw errors.aiKey()
        if (status === 413) throw new AppError('TOO_LONG', 413, 'This is too much for the free AI plan in one go. Start a new chat, or send a shorter message.')
        if (status === 400) throw errors.badFile('The AI could not read that. Try a clearer image or a shorter message.')
        throw errors.aiDown()
      }
      const choice = json?.choices?.[0]
      if (choice?.finish_reason === 'length' || !choice?.message.content) throw errors.aiBadOutput()
      // Some free models wrap the JSON in other text.
      const text = choice.message.content
      return text.slice(Math.max(0, text.indexOf('{')), text.lastIndexOf('}') + 1) || text
    },
  }
}
