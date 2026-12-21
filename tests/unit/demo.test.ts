import { describe, expect, it } from 'vitest'
import { review } from '@shared/schemas'
import { CLEAN_SHEET, SAMPLES } from '@/features/demo/sampleSheet'
import { simulateReview } from '@/features/demo/simulateReview'
import { answerScript, SCRIPTS, startScript, type ScriptId } from '@/features/demo/tutorScript'

const sample = (id: string) => simulateReview(SAMPLES.find((s) => s.id === id)!.state)
const ids = Object.keys(SCRIPTS) as ScriptId[]

describe('simulated review', () => {
  it('covers all three results', () => {
    expect(sample('first-attempt').review.overall_evaluation).toBe('partially_correct')
    expect(sample('rushed').review.overall_evaluation).toBe('appears_incorrect')
    expect(sample('finished').review.overall_evaluation).toBe('appears_correct')
  })
  it('has the same shape as a real AI review and says it is simulated', () => {
    for (const s of SAMPLES) {
      const r = simulateReview(s.state).review
      expect(() => review.parse(r)).not.toThrow()
      expect(r.limitations.join(' ')).toMatch(/simulated/)
    }
  })
  it('links every issue to the right script', () => {
    const r = sample('rushed')
    r.review.issues.forEach((issue, i) => expect(SCRIPTS[r.kinds[i]!].opening).toContain(issue.title))
  })
  it('reacts to a wrong hole size', () => {
    expect(simulateReview({ ...CLEAN_SHEET, holeDia: 10 }).kinds).toEqual(['holeConflict'])
  })
  it('does not reveal corrected sizes', () => {
    for (const s of SAMPLES) for (const i of simulateReview(s.state).review.issues) expect(`${i.explanation} ${i.hint} ${i.what_to_review}`).not.toMatch(/\b(50|20) ?mm|Ø20/)
  })
})

describe('scripted tutor', () => {
  it.each(ids)('%s: the first quick reply always leads to the end', (id) => {
    let { state, reply } = startScript(id)
    for (let i = 0; i < 10 && !state.done; i++) {
      expect(reply.chips.length).toBeGreaterThan(0)
      ;({ state, reply } = answerScript(state, reply.chips[0]!))
    }
    expect(state.done).toBe(true)
    expect(reply.learner.stage).toBe('complete')
  })
  it.each(ids)('%s: "I don’t know" and wrong answers get help, never the answer', (id) => {
    let { state, reply } = startScript(id)
    while (!state.done) {
      const step = SCRIPTS[id].steps[state.step]!
      if (step.right !== 'any') {
        for (const stuck of ['I don’t know', 'I don\'t really know', 'idk', 'just give me the answer', 'purple elephants']) {
          const r = answerScript(state, stuck)
          expect(r.state.step, `"${stuck}" at step ${state.step}`).toBe(state.step)
          expect(r.reply.text).not.toContain(step.praise)
        }
        for (const wrong of step.chips.slice(1)) {
          const r = answerScript(state, wrong)
          if (r.state.step === state.step && !r.state.done) expect(r.reply.text).not.toContain(step.praise)
        }
      }
      ;({ state, reply } = answerScript(state, reply.chips[0]!))
    }
  })
  it('refuses to give the answer', () => {
    const { state } = startScript('depth')
    expect(answerScript(state, 'Just tell me the answer please').reply.text).toMatch(/won’t give you the answer/)
  })
})
