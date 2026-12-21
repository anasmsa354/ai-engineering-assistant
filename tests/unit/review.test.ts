import { describe, expect, it } from 'vitest'
import { enforceReviewRules, NO_INSTRUCTIONS_LIMITATION } from '@shared/reviewRules'
import { review, type Review } from '@shared/schemas'

const issue = {
  title: 'Possible missing dimension',
  location: 'Lower right',
  explanation: 'A feature has no size.',
  why_it_matters: 'It cannot be made.',
  what_to_review: 'Dimensioning',
  hint: 'What would the workshop ask?',
  confidence: 'medium',
  region: null,
}
const base = {
  status: 'review_completed',
  overall_evaluation: 'appears_correct',
  summary: 'Looks consistent.',
  correct_areas: [{ title: 'Front view', explanation: 'Aligned.' }],
  issues: [],
  limitations: ['Small text was hard to read.'],
}
const make = (o: object = {}): Review => review.parse({ ...base, ...o })

describe('review validation', () => {
  it('accepts enum values in a different case', () => {
    expect(make({ overall_evaluation: 'Partially_Correct' }).overall_evaluation).toBe('partially_correct')
  })
  it('drops an impossible region instead of failing the review', () => {
    expect(make({ issues: [{ ...issue, region: { page: 1, x: -5, y: 0, width: 9999, height: 1 } }] }).issues[0]!.region).toBeNull()
  })
  it('rejects a missing field', () => {
    const { hint: _hint, ...broken } = issue
    expect(review.safeParse({ ...base, issues: [broken] }).success).toBe(false)
  })
})

describe('review rules', () => {
  it('never lets "appears correct" stand next to a well-supported issue', () => {
    expect(enforceReviewRules(make({ issues: [issue] }), true).overall_evaluation).toBe('partially_correct')
  })
  it('allows "appears correct" with only a low-confidence remark', () => {
    expect(enforceReviewRules(make({ issues: [{ ...issue, confidence: 'low' }] }), true).overall_evaluation).toBe('appears_correct')
  })
  it('rejects "appears correct" without evidence', () => {
    expect(() => enforceReviewRules(make({ correct_areas: [] }), true)).toThrow()
  })
  it('rejects "appears incorrect" without any issue', () => {
    expect(() => enforceReviewRules(make({ overall_evaluation: 'appears_incorrect' }), true)).toThrow()
  })
  it('always says so when there were no assignment instructions', () => {
    expect(enforceReviewRules(make(), false).limitations[0]).toBe(NO_INSTRUCTIONS_LIMITATION)
    expect(enforceReviewRules(make(), true).limitations).not.toContain(NO_INSTRUCTIONS_LIMITATION)
  })
  it('gives no verdict when the file could not be reviewed', () => {
    const r = enforceReviewRules(make({ status: 'cannot_review', overall_evaluation: 'appears_correct' }), true)
    expect(r.overall_evaluation).toBeNull()
  })
  it('puts the most certain issue first', () => {
    const r = enforceReviewRules(make({ overall_evaluation: 'partially_correct', issues: [{ ...issue, confidence: 'low' }, { ...issue, confidence: 'high' }] }), true)
    expect(r.issues.map((i) => i.confidence)).toEqual(['high', 'low'])
  })
})
