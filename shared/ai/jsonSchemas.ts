import type { JsonSchema } from './types'

/**
 * The shapes we ask the model to fill in. These steer the model.
 * The answer is still validated afterwards with the Zod schemas in shared/schemas.ts.
 */
const str = (description: string) => ({ type: 'string', description })
const list = (items: object, description: string) => ({ type: 'array', items, description })
const obj = (properties: Record<string, object>, description?: string) => ({
  type: 'object',
  ...(description ? { description } : {}),
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const oneOf = (values: readonly string[], description: string) => ({ type: 'string', enum: values, description })

export const reviewJsonSchema: JsonSchema = obj({
  status: oneOf(['review_completed', 'cannot_review'], 'cannot_review if the file is not a drawing or is unreadable'),
  overall_evaluation: {
    anyOf: [oneOf(['appears_correct', 'partially_correct', 'appears_incorrect'], 'The verdict'), { type: 'null' }],
    description: 'null only when status is cannot_review',
  },
  summary: str('Two or three plain sentences for the student'),
  correct_areas: list(
    obj({ title: str('What is right'), explanation: str('What you checked and why it appears correct') }),
    'Parts that appear correct',
  ),
  issues: list(
    obj({
      title: str('Short name of the possible issue'),
      location: str('Where it is, in words, for example "side view, lower right"'),
      explanation: str('What appears wrong, as you see it on the page'),
      why_it_matters: str('Why this might be wrong: the drawing rule or principle behind it'),
      what_to_review: str('Which topic or which part of their own drawing the student should look at again'),
      hint: str('A question or a checking method. Never the corrected value, line or position'),
      confidence: oneOf(['low', 'medium', 'high'], 'How sure you are that this is a real issue'),
      region: {
        anyOf: [
          obj({
            page: { type: 'integer', description: 'Page number, starting at 1' },
            x: { type: 'number', description: 'Left edge, 0 to 1000 across the page' },
            y: { type: 'number', description: 'Top edge, 0 to 1000 down the page' },
            width: { type: 'number', description: 'Width, 0 to 1000' },
            height: { type: 'number', description: 'Height, 0 to 1000' },
          }),
          { type: 'null' },
        ],
        description: 'Approximate box around the issue, or null if you are not sure where it is',
      },
    }),
    'Possible issues, each one separate',
  ),
  limitations: list(str('One limit'), 'What you could not check, could not read, or had to assume'),
}) as JsonSchema

export const tutorJsonSchema: JsonSchema = obj({
  stage: oneOf(
    ['understand', 'diagnose', 'explain', 'practice', 'evaluate', 'complete'],
    'Where this message sits in the teaching process',
  ),
  concept: str('The one concept being worked on now, in a few words. Empty if not known yet'),
  known: list(str('One thing'), 'What the student has shown they understand so far. Only from their own words'),
  gap: {
    anyOf: [str('The exact step or idea the student is stuck on'), { type: 'null' }],
    description: 'null if you have not found it yet',
  },
  message: str('Your message to the student. Simple Markdown. Ends with one small question or task'),
  suggested_replies: list(
    str('A short reply the student could tap, written in the student’s voice'),
    'Two to four honest replies, for example "I am not sure what depth means". Never include the correct answer to your question',
  ),
  reveals_assignment_answer: {
    type: 'boolean',
    description:
      'Reread your message. true if it states a final value, position, line or view that belongs in the student’s own assignment or drawing',
  },
}) as JsonSchema
