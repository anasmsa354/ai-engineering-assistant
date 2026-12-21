import type { Region } from '@shared/schemas'

/**
 * The sample drawing used in demo mode and on the home page.
 *
 * It is a real first-angle drawing of an L-shaped block with one hole, described by a few numbers.
 * Changing the numbers produces student-like mistakes, and lets a visitor correct them by hand.
 * All sizes are millimetres on an A4 sheet, drawn at full scale.
 */
export const BLOCK = { width: 80, height: 60, depth: 50, step: 20, upright: 30, holeX: 55, holeFromBack: 20, holeDia: 20 } as const
export const SHEET = { w: 297, h: 210 } as const
export const FRONT = { x: 48, y: 30 } as const
export const SIDE = { x: 172, y: 30 } as const
export const TOP = { x: 48, y: 122 } as const

export type LineStyle = 'visible' | 'hidden' | 'centre'

export type SheetState = {
  /** How far the top view has slipped sideways. */
  topDx: number
  /** How far the side view has slipped up (-) or down (+). */
  sideDy: number
  /** Drawn width of the side view. */
  sideDepth: number
  /** Line used for the step edge in the side view. */
  stepLine: LineStyle
  /** Are the hole's hidden edges shown in the front view? */
  frontHole: boolean
  /** The size written next to the hole, if any. */
  holeDia: number | null
  /** Are the overall and position dimensions there? */
  otherDims: boolean
}

export const CLEAN_SHEET: SheetState = {
  topDx: 0,
  sideDy: 0,
  sideDepth: BLOCK.depth,
  stepLine: 'hidden',
  frontHole: true,
  holeDia: BLOCK.holeDia,
  otherDims: true,
}

export const SAMPLES = [
  {
    id: 'first-attempt',
    name: 'First attempt',
    description: 'A good start with a few common mistakes.',
    state: { ...CLEAN_SHEET, sideDy: -13, sideDepth: 40, stepLine: 'visible', holeDia: null },
  },
  {
    id: 'rushed',
    name: 'Rushed version',
    description: 'Views out of place and details missing.',
    state: { topDx: 16, sideDy: 14, sideDepth: 66, stepLine: 'visible', frontHole: false, holeDia: null, otherDims: false },
  },
  {
    id: 'finished',
    name: 'Finished version',
    description: 'What a careful student might hand in.',
    state: CLEAN_SHEET,
  },
] as const satisfies readonly { id: string; name: string; description: string; state: SheetState }[]

/** Closer than this counts as lined up. */
export const TOLERANCE = 1

export const near = (a: number, b: number) => Math.abs(a - b) <= TOLERANCE

export const toRegion = (x: number, y: number, width: number, height: number): Region => ({
  page: 1,
  x: Math.round((x / SHEET.w) * 1000),
  y: Math.round((y / SHEET.h) * 1000),
  width: Math.round((width / SHEET.w) * 1000),
  height: Math.round((height / SHEET.h) * 1000),
})
