import type { z } from 'zod'
import { enforceReviewRules } from '../reviewRules'
import {
  review as reviewSchema,
  tutorReply as tutorSchema,
  type Review,
  type TutorReply,
  type reviewRequest,
  type tutorRequest,
} from '../schemas'
import { errors } from '../errors'
import { reviewJsonSchema, tutorJsonSchema } from './jsonSchemas'
import { learnerText, RETRY_NOTE, REVIEWER_PROMPT, reviewRequestText, TUTOR_PROMPT, tutorContextText } from './prompts'
import type { AiProvider, Part, Turn } from './types'

const parseJson = (raw: string): unknown => JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''))

/** Role 2. Checks submitted work. */
export async function runReview(
  ai: AiProvider,
  req: z.output<typeof reviewRequest>,
  signal: AbortSignal,
): Promise<Review> {
  const turns: Turn[] = [
    { role: 'user', parts: [{ file: req.file }, { text: reviewRequestText(req.category, req.instructions, req.previousIssues) }] },
  ]
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await ai.generateJson({ system: REVIEWER_PROMPT, turns, schema: reviewJsonSchema, maxTokens: 12_000, signal })
    try {
      return enforceReviewRules(reviewSchema.parse(parseJson(raw)), req.instructions.length > 0)
    } catch {
      console.warn('[ai] review failed validation, attempt', attempt + 1)
    }
  }
  throw errors.aiBadOutput()
}

/** Role 1. Teaches concepts. */
export async function runTutor(
  ai: AiProvider,
  req: z.output<typeof tutorRequest>,
  signal: AbortSignal,
): Promise<TutorReply> {
  let system = TUTOR_PROMPT
  if (req.context) system += tutorContextText(req.context)
  if (req.learner) system += learnerText(req.learner)

  const turns: Turn[] = []
  for (const m of req.messages) {
    const parts: Part[] = m.images.map((file) => ({ file }))
    if (m.text.trim()) parts.push({ text: m.text })
    if (parts.length === 0) continue
    const role = m.role === 'student' ? 'user' : 'assistant'
    const last = turns.at(-1)
    if (last?.role === role) last.parts.push(...parts)
    else turns.push({ role, parts })
  }
  // Models expect the student to speak first, for example after old messages were cut.
  if (turns[0]?.role === 'assistant') turns.unshift({ role: 'user', parts: [{ text: '(The conversation continues.)' }] })
  if (turns.length === 0) throw errors.badRequest('Write a message or attach an image first.')
  if (req.context?.drawing) turns[0]!.parts.unshift({ file: req.context.drawing })

  let retryNote = ''
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await ai.generateJson({ system: system + retryNote, turns, schema: tutorJsonSchema, maxTokens: 6000, signal })
    let reply: TutorReply
    try {
      reply = tutorSchema.parse(parseJson(raw))
    } catch {
      console.warn('[ai] tutor reply failed validation, attempt', attempt + 1)
      continue
    }
    if (!reply.reveals_assignment_answer) return reply
    console.warn('[ai] tutor reply gave an answer away, attempt', attempt + 1)
    retryNote = RETRY_NOTE
  }
  // Better a safe question than an answer key.
  if (retryNote) {
    return {
      stage: 'diagnose',
      concept: req.learner?.concept ?? '',
      known: req.learner?.known ?? [],
      gap: req.learner?.gap ?? null,
      message:
        'I can’t give you that part directly, because it belongs to your own work. Let’s get you there instead. **What have you tried so far, and at which step did you stop feeling sure?**',
      suggested_replies: ['I have not started this part', 'I tried, but it looks wrong', 'I am not sure how to begin'],
      reveals_assignment_answer: false,
    }
  }
  throw errors.aiBadOutput()
}
