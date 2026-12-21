import { z } from 'zod'
import {
  DRAWING_CATEGORIES,
  FILE_TYPES,
  MAX_INSTRUCTIONS,
  MAX_MESSAGE,
  MAX_MESSAGES,
} from './limits'

const text = (max: number) => z.string().trim().min(1).max(max)
/** Models sometimes change the case of enum values, so compare in lower case. */
const lowerEnum = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess((v) => (typeof v === 'string' ? v.trim().toLowerCase() : v), z.enum(values))

/* ------------------------------------------------------------------ files */

export const filePayload = z.object({
  mediaType: z.enum(FILE_TYPES),
  /** Base64 without the "data:" prefix. */
  data: z.string().min(16).max(14_500_000),
})
export type FilePayload = z.infer<typeof filePayload>

/* -------------------------------------------------------- drawing reviewer */

export const confidence = lowerEnum(['low', 'medium', 'high'])
export type Confidence = z.infer<typeof confidence>

/** Approximate box on the page, each value from 0 to 1000. */
export const region = z
  .object({
    page: z.number().int().min(1).max(50),
    x: z.number().min(0).max(1000),
    y: z.number().min(0).max(1000),
    width: z.number().min(1).max(1000),
    height: z.number().min(1).max(1000),
  })
  .nullable()
  .catch(null)
export type Region = z.infer<typeof region>

export const reviewIssue = z.object({
  title: text(160),
  location: text(240),
  explanation: text(1200),
  why_it_matters: text(1200),
  what_to_review: text(800),
  hint: text(800),
  confidence,
  region,
})
export type ReviewIssue = z.infer<typeof reviewIssue>

export const correctArea = z.object({ title: text(160), explanation: text(1200) })

export const evaluation = lowerEnum(['appears_correct', 'partially_correct', 'appears_incorrect'])
export type Evaluation = z.infer<typeof evaluation>

export const review = z.object({
  status: lowerEnum(['review_completed', 'cannot_review']),
  overall_evaluation: evaluation.nullable(),
  summary: text(1500),
  correct_areas: z.array(correctArea).max(20),
  issues: z.array(reviewIssue).max(20),
  limitations: z.array(text(600)).max(12),
})
export type Review = z.infer<typeof review>

export const reviewRequest = z.object({
  file: filePayload,
  category: z.enum(DRAWING_CATEGORIES),
  instructions: z.string().trim().max(MAX_INSTRUCTIONS).default(''),
  /** Titles from the last check, sent when a student uploads a corrected drawing. */
  previousIssues: z.array(z.string().max(160)).max(20).default([]),
})
export type ReviewRequest = z.input<typeof reviewRequest>

/* ------------------------------------------------------------------ tutor */

export const STAGES = ['understand', 'diagnose', 'explain', 'practice', 'evaluate', 'complete'] as const
export type Stage = (typeof STAGES)[number]

export const learnerState = z.object({
  stage: lowerEnum(STAGES),
  concept: z.string().trim().max(120),
  known: z.array(z.string().trim().max(200)).max(8),
  gap: z.string().trim().max(240).nullable(),
})
export type LearnerState = z.infer<typeof learnerState>

export const tutorReply = learnerState.extend({
  message: text(4000),
  suggested_replies: z.array(z.string().trim().min(1).max(120)).max(6),
  /** The model checks its own message. "true" makes the server ask again. */
  reveals_assignment_answer: z.boolean(),
})
export type TutorReply = z.infer<typeof tutorReply>

export const chatTurn = z.object({
  role: z.enum(['student', 'tutor']),
  text: z.string().max(MAX_MESSAGE * 2),
  images: z.array(filePayload).max(3).default([]),
})

export const tutorContext = z.object({
  category: z.string().max(60),
  instructions: z.string().max(MAX_INSTRUCTIONS),
  review,
  /** Which issue the student asked about, or null to talk about all results. */
  focusIssue: z.number().int().min(0).max(19).nullable(),
  drawing: filePayload.nullable(),
})
export type TutorContext = z.infer<typeof tutorContext>

export const tutorRequest = z
  .object({
    messages: z.array(chatTurn).min(1).max(MAX_MESSAGES),
    learner: learnerState.nullable().default(null),
    context: tutorContext.nullable().default(null),
  })
  .refine((r) => r.messages.at(-1)?.role === 'student', {
    message: 'The last message must come from the student.',
  })
export type TutorRequest = z.input<typeof tutorRequest>

/* ------------------------------------------------------------- app status */

export const health = z.object({
  ok: z.literal(true),
  ai: z.object({
    configured: z.boolean(),
    provider: z.string().nullable(),
    model: z.string().nullable(),
    /** Some AI services read images only. The browser then turns a PDF page into an image. */
    readsPdf: z.boolean().default(true),
  }),
  signInRequired: z.boolean(),
})
export type Health = z.infer<typeof health>

export const apiError = z.object({ error: z.object({ code: z.string(), message: z.string() }) })
