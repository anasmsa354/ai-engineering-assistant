import { enforceReviewRules } from '@shared/reviewRules'
import type { Review, ReviewIssue } from '@shared/schemas'
import { BLOCK, FRONT, near, SIDE, TOP, toRegion, type SheetState } from './sampleSheet'

/** Which tutoring script belongs to an issue. */
export type IssueKind = 'topAlign' | 'sideAlign' | 'depth' | 'frontHole' | 'lineType' | 'holeMissing' | 'holeConflict' | 'dims'

/**
 * Demo mode only. No AI is involved.
 * It compares the numbers behind the sample drawing with drawing rules and writes the feedback from templates.
 * The result has the same shape as a real AI review, so the same results page shows both.
 */
export function simulateReview(s: SheetState): { review: Review; kinds: IssueKind[] } {
  const found: { kind: IssueKind; issue: ReviewIssue }[] = []
  const add = (kind: IssueKind, issue: ReviewIssue) => found.push({ kind, issue })
  const good: Review['correct_areas'] = []

  const sideY = SIDE.y + s.sideDy

  if (near(s.topDx, 0)) {
    good.push({
      title: 'Top view sits directly below the front view',
      explanation: 'The left and right edges line up, so both views show the same width. In first-angle projection the top view belongs below the front view.',
    })
  } else {
    add('topAlign', {
      title: 'Top view is not in line with the front view',
      location: 'Top view, whole view',
      explanation: 'The left and right edges of the top view do not sit under the matching edges of the front view.',
      why_it_matters: 'These two views share the width of the block. A reader follows vertical lines from one view to the other. If the views are shifted, those lines connect the wrong edges.',
      what_to_review: 'How the front and top views are linked by vertical projection lines.',
      hint: 'Hold a ruler upright against one edge of the front view. What does it meet in the top view?',
      confidence: 'high',
      region: toRegion(TOP.x + s.topDx - 3, TOP.y - 4, BLOCK.width + 6, BLOCK.depth + 8),
    })
  }

  if (near(s.sideDy, 0)) {
    good.push({
      title: 'Side view is level with the front view',
      explanation: 'The top, the step and the base sit at the same height in both views, so the heights can be read straight across.',
    })
  } else {
    add('sideAlign', {
      title: 'Side view is not level with the front view',
      location: 'Side view, whole view',
      explanation: 'The top and bottom edges of the side view do not sit at the same height on the page as those edges in the front view.',
      why_it_matters: 'The front and side views share the height of the block. Horizontal projection lines should connect the same edges. Here they miss.',
      what_to_review: 'How the front and side views are linked by horizontal projection lines.',
      hint: 'Lay a ruler flat along the top edge of the front view. What should it touch in the side view?',
      confidence: 'high',
      region: toRegion(SIDE.x - 4, sideY - 4, s.sideDepth + 8, BLOCK.height + 8),
    })
  }

  if (near(s.sideDepth, BLOCK.depth)) {
    good.push({
      title: 'Depth agrees between the top and side views',
      explanation: 'The side view is as wide on the page as the top view is tall. Both are showing the same depth.',
    })
  } else {
    add('depth', {
      title: 'Depth does not agree between the top and side views',
      location: 'Side view, right edge',
      explanation: `The side view looks ${s.sideDepth < BLOCK.depth ? 'narrower' : 'wider'} than the depth shown in the top view.`,
      why_it_matters: 'The block has one real depth. Two views that show the same measurement must show it at the same size.',
      what_to_review: 'Transferring depth from the top view to the side view, for example with a 45° line or dividers.',
      hint: 'Which measurement of the real block runs across the side view? Find the other view where you can see it, and compare the two.',
      confidence: 'high',
      region: toRegion(SIDE.x + s.sideDepth - 8, sideY - 4, 16, BLOCK.height + 8),
    })
  }

  if (s.frontHole) {
    good.push({
      title: 'Hole is shown with hidden lines in the front view',
      explanation: 'The hole cannot be seen from the front, and its two sides are drawn as dashed lines with a centre line between them.',
    })
  } else {
    add('frontHole', {
      title: 'Hole seems to be missing from the front view',
      location: 'Front view, base on the right',
      explanation: 'The top view shows a hole, but there is no trace of it in the front view.',
      why_it_matters: 'A feature that exists in one view normally appears in the others too, even when it is behind a surface.',
      what_to_review: 'How features that you cannot see from one side are drawn.',
      hint: 'Follow the two sides of the circle straight up into the front view. What is happening inside the block there?',
      confidence: 'high',
      region: toRegion(FRONT.x + BLOCK.holeX - 14, FRONT.y + BLOCK.height - BLOCK.step - 2, 28, BLOCK.step + 4),
    })
  }

  if (s.stepLine === 'hidden') {
    good.push({
      title: 'Step in the side view uses the right kind of line',
      explanation: 'From the left, the tall part covers the step. A dashed line tells the reader that the edge is there but out of sight.',
    })
  } else {
    add('lineType', {
      title: 'Line type of the step in the side view',
      location: 'Side view, horizontal line in the lower part',
      explanation:
        s.stepLine === 'visible'
          ? 'The step edge is drawn as a continuous thick line, which means “you can see this edge from here”.'
          : 'The step edge is drawn as a centre line, which marks the middle of something round or symmetrical, not an edge.',
      why_it_matters: 'The line type tells the reader if an edge can be seen from that side. The wrong type describes a different shape.',
      what_to_review: 'When an edge counts as visible or hidden in a view.',
      hint: 'Imagine standing on the left of the block and looking at it. What is between your eyes and the step?',
      confidence: 'medium',
      region: toRegion(SIDE.x - 3, sideY + BLOCK.height - BLOCK.step - 5, s.sideDepth + 6, 10),
    })
  }

  if (s.holeDia === null) {
    add('holeMissing', {
      title: 'Hole may be missing a dimension',
      location: 'Top view, circle on the right',
      explanation: 'There is a circle with centre lines, but no size is written for it.',
      why_it_matters: 'Someone making this block could find where the hole goes, but not how big to drill it.',
      what_to_review: 'Which dimensions a round hole needs.',
      hint: 'Pretend you are in the workshop with only this sheet. What would you have to ask before you could make the hole?',
      confidence: 'medium',
      region: toRegion(TOP.x + s.topDx + BLOCK.holeX - 13, TOP.y + BLOCK.holeFromBack - 13, 26, 26),
    })
  } else if (s.holeDia !== BLOCK.holeDia) {
    add('holeConflict', {
      title: 'Written hole size does not match the drawing',
      location: 'Top view, size next to the circle',
      explanation: `The note says Ø${s.holeDia}, but at the stated scale the circle is not drawn at that size.`,
      why_it_matters: 'When a number and a drawing disagree, a reader cannot know which one to trust.',
      what_to_review: 'Checking each dimension against the scale of the drawing.',
      hint: 'The scale is 1:1. How could you check the size of the circle on the sheet yourself?',
      confidence: 'high',
      region: toRegion(TOP.x + s.topDx + BLOCK.holeX - 13, TOP.y + BLOCK.holeFromBack - 13, 60, 40),
    })
  } else {
    good.push({
      title: 'Hole has both a size and a position',
      explanation: 'The diameter is given with the Ø sign, and two dimensions place its centre.',
    })
  }

  if (s.otherDims) {
    good.push({
      title: 'Overall sizes are given once each',
      explanation: 'Width, height, depth and the step can all be read without repeating a dimension.',
    })
  } else {
    add('dims', {
      title: 'Several sizes cannot be found',
      location: 'All views',
      explanation: 'Only the overall width and height are written. The depth, the step and the position of the hole are not.',
      why_it_matters: 'Without these sizes nobody could make the block from this drawing.',
      what_to_review: 'Size dimensions and position dimensions.',
      hint: 'Go through the block one feature at a time. For each one ask: how big is it, and where is it?',
      confidence: 'high',
      region: null,
    })
  }

  const serious = !near(s.topDx, 0) || !s.frontHole || !s.otherDims
  const n = found.length
  const review = enforceReviewRules(
    {
      status: 'review_completed',
      overall_evaluation: n === 0 ? 'appears_correct' : serious ? 'appears_incorrect' : 'partially_correct',
      summary:
        n === 0
          ? 'The three views agree with each other, the line types make sense, and the sizes needed to make the block are there.'
          : serious
            ? `There are ${n} possible issues, and some affect how the views connect. Start with where the views sit, then look at the details.`
            : `The front and top views look consistent. ${n === 1 ? 'One area needs' : `${n} areas need`} another look before you hand this in.`,
      correct_areas: good,
      issues: found.map((f) => f.issue),
      limitations: [
        'This is a simulated check for demonstration. It compares the sample drawing with fixed rules. No AI looked at it.',
        'A real check reads an image, so it can misread small text, thin lines and tilted photos.',
      ],
    },
    true,
  )
  // enforceReviewRules sorts issues, so match the scripts to the sorted order.
  const kinds = review.issues.map((i) => found.find((f) => f.issue.title === i.title)!.kind)
  return { review, kinds }
}

export const DEMO_INSTRUCTIONS =
  'Draw the front, top and left side views of the L-shaped block in first-angle projection, scale 1:1. Show hidden edges and centre lines. Add all the dimensions needed to make the block.'
