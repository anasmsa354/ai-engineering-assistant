import type { Review } from './schemas'

export const NO_INSTRUCTIONS_LIMITATION =
  'No assignment instructions were provided. This check only covers what is visible in the drawing. It cannot tell you whether the drawing meets your original assignment.'

/**
 * Rules the AI's answer must pass before a student sees it.
 * They stop an over-confident verdict that its own evidence does not support.
 */
export function enforceReviewRules(input: Review, hasInstructions: boolean): Review {
  const r: Review = structuredClone(input)

  if (r.status === 'cannot_review') {
    return { ...r, overall_evaluation: null, issues: [], correct_areas: [] }
  }
  if (r.overall_evaluation === null) throw new Error('A completed review needs an overall evaluation.')

  // "Appears correct" needs evidence, and cannot sit next to a well-supported issue.
  if (r.overall_evaluation === 'appears_correct') {
    if (r.correct_areas.length === 0) throw new Error('"Appears correct" was given without saying what was checked.')
    if (r.issues.some((i) => i.confidence !== 'low')) r.overall_evaluation = 'partially_correct'
  }
  // The other two verdicts must point at something specific.
  if (r.overall_evaluation !== 'appears_correct' && r.issues.length === 0) {
    throw new Error('Problems were reported without listing any issue.')
  }

  if (!hasInstructions) {
    r.limitations = [NO_INSTRUCTIONS_LIMITATION, ...r.limitations.filter((l) => !/no (assignment )?instructions/i.test(l))]
  }
  if (r.limitations.length === 0) {
    r.limitations = ['This is an AI check of an image. Small text, thin lines and exact measurements can be misread.']
  }
  // Most certain issues first, so a student starts with the best-supported one.
  const rank = { high: 0, medium: 1, low: 2 }
  r.issues.sort((a, b) => rank[a.confidence] - rank[b.confidence])
  return r
}
