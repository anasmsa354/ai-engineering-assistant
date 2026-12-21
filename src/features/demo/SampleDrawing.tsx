import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { BLOCK, FRONT, near, SHEET, SIDE, TOP, type LineStyle, type SheetState } from './sampleSheet'

const INK = '#0b2145'
const STROKE: Record<LineStyle, object> = {
  visible: { strokeWidth: 0.95 },
  hidden: { strokeWidth: 0.55, strokeDasharray: '3.2 1.5' },
  centre: { strokeWidth: 0.35, strokeDasharray: '8 1.6 1.6 1.6' },
}

type Props = {
  state: SheetState
  onChange?: (next: SheetState) => void
  /** Which parts can be moved. */
  handles?: { align?: boolean; depth?: boolean }
  showProjection?: boolean
  showSheet?: boolean
  /** 10 mm squares, for measuring by eye. */
  showGrid?: boolean
  viewBox?: string
  label: string
  className?: string
}

/** Horizontal or vertical dimension with arrowheads, in the style of ISO 129. */
function Dim({ x1, y1, x2, y2, text }: { x1: number; y1: number; x2: number; y2: number; text: string }) {
  const vertical = x1 === x2
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const head = (x: number, y: number, dir: 1 | -1) =>
    vertical
      ? `M${x} ${y}l-0.8 ${2.8 * dir}h1.6z`
      : `M${x} ${y}l${2.8 * dir} -0.8v1.6z`
  return (
    <g>
      <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke={INK} strokeWidth={0.3} />
      <path d={head(x1, y1, 1) + head(x2, y2, -1)} fill={INK} />
      <text
        x={vertical ? mx - 1.6 : mx}
        y={vertical ? my : my - 1.6}
        textAnchor="middle"
        transform={vertical ? `rotate(-90 ${mx - 1.6} ${my})` : undefined}
      >
        {text}
      </text>
    </g>
  )
}

export function SampleDrawing({
  state: s,
  onChange,
  handles = {},
  showProjection = false,
  showSheet = true,
  showGrid = false,
  viewBox = `0 0 ${SHEET.w} ${SHEET.h}`,
  label,
  className,
}: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<{ kind: 'align' | 'depth'; x: number; y: number; from: number } | null>(null)

  const { width: W, height: H, depth: D, step, upright, holeX, holeFromBack: hb, holeDia } = BLOCK
  const r = holeDia / 2
  const fy = FRONT.y
  const base = fy + H
  const stepY = base - step
  const sy = SIDE.y + s.sideDy
  const tx = TOP.x + s.topDx
  const aligned = near(s.sideDy, 0)
  const deep = near(s.sideDepth, D)
  const wide = near(s.topDx, 0)

  const toMm = (e: PointerEvent) => {
    const m = svg.current!.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return { x: p.x, y: p.y }
  }
  const setAlign = (v: number) => onChange?.({ ...s, sideDy: Math.max(-18, Math.min(24, Math.round(v))) })
  const setDepth = (v: number) => onChange?.({ ...s, sideDepth: Math.max(32, Math.min(74, Math.round(v))) })

  const grab = (kind: 'align' | 'depth') => (e: PointerEvent<SVGGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { kind, ...toMm(e), from: kind === 'align' ? s.sideDy : s.sideDepth }
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const p = toMm(e)
    if (d.kind === 'align') setAlign(d.from + p.y - d.y)
    else setDepth(d.from + p.x - d.x)
  }
  const drop = () => (drag.current = null)
  const keys = (kind: 'align' | 'depth') => (e: KeyboardEvent) => {
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]
    if (!step) return
    e.preventDefault()
    if (kind === 'align') setAlign(s.sideDy + step)
    else setDepth(s.sideDepth + step)
  }

  const ray = (ok: boolean) => ({ stroke: ok ? '#1d5bdb' : '#d07a13', strokeWidth: 0.4, strokeDasharray: ok ? undefined : '1.6 1.4' })
  const sideStepY = sy + H - step

  return (
    <svg
      ref={svg}
      viewBox={viewBox}
      className={className}
      role={onChange ? 'group' : 'img'}
      aria-label={label}
      onPointerMove={move}
      onPointerUp={drop}
      onPointerCancel={drop}
      fontFamily="'Barlow Semi Condensed', sans-serif"
      fontSize={5.4}
      fill={INK}
    >
      {showSheet && (
        <g fill="none" stroke={INK}>
          <rect x={0} y={0} width={SHEET.w} height={SHEET.h} fill="#fff" stroke="none" />
          <rect x={10} y={8} width={277} height={194} strokeWidth={0.7} />
          <path d="M187 184h100M187 193h100M187 184v18M237 184v18" strokeWidth={0.35} />
          <g fill={INK} stroke="none" fontSize={4.4}>
            <text x={190} y={190}>L-shaped block</text>
            <text x={240} y={190}>Scale 1:1, sizes in mm</text>
            <text x={190} y={199}>Sample student</text>
            <text x={240} y={199}>First-angle projection</text>
          </g>
        </g>
      )}

      {showGrid && (
        <path
          d={Array.from({ length: 27 }, (_, i) => `M${18 + i * 10} 8V202`).join('') + Array.from({ length: 19 }, (_, i) => `M10 ${12 + i * 10}H287`).join('')}
          stroke="#c9d6ea"
          strokeWidth={0.25}
          fill="none"
        />
      )}

      {showProjection && (
        <g fill="none">
          {[fy, stepY, base].map((y) => (
            <path key={y} d={`M${FRONT.x + W} ${y}H${SIDE.x + Math.max(s.sideDepth, D)}`} {...ray(aligned)} />
          ))}
          <path d={`M${SIDE.x} ${TOP.y}l54 54`} stroke="#1d5bdb" strokeWidth={0.4} />
          {[0, D].map((d) => (
            <path
              key={d}
              d={`M${tx + W} ${TOP.y + d}H${SIDE.x + d}V${sy + H}`}
              {...ray(deep || d === 0)}
            />
          ))}
          {[0, W].map((x) => (
            <path key={x} d={`M${FRONT.x + x} ${base}V${TOP.y}`} {...ray(wide)} />
          ))}
        </g>
      )}

      {/* Front view */}
      <g fill="none" stroke={INK} strokeLinejoin="round">
        <path d={`M${FRONT.x} ${base}h${W}v${-step}h${upright - W}V${fy}h${-upright}z`} fill="#fff" {...STROKE.visible} />
        {s.frontHole && (
          <>
            <path d={`M${FRONT.x + holeX - r} ${stepY}v${step}M${FRONT.x + holeX + r} ${stepY}v${step}`} {...STROKE.hidden} />
            <path d={`M${FRONT.x + holeX} ${stepY - 4}v${step + 8}`} {...STROKE.centre} />
          </>
        )}
      </g>

      {/* Top view, below the front view in first-angle projection */}
      <g fill="none" stroke={INK} strokeLinejoin="round">
        <rect x={tx} y={TOP.y} width={W} height={D} fill="#fff" {...STROKE.visible} />
        <path d={`M${tx + upright} ${TOP.y}v${D}`} {...STROKE.visible} />
        <circle cx={tx + holeX} cy={TOP.y + hb} r={r} {...STROKE.visible} />
        <path d={`M${tx + holeX - 14} ${TOP.y + hb}h28M${tx + holeX} ${TOP.y + hb - 14}v28`} {...STROKE.centre} />
      </g>

      {/* Side view from the left, placed on the right */}
      <g
        fill="none"
        stroke={INK}
        strokeLinejoin="round"
        {...(handles.align
          ? {
              role: 'slider',
              tabIndex: 0,
              'aria-label': 'Side view height on the page',
              'aria-orientation': 'vertical' as const,
              'aria-valuemin': -18,
              'aria-valuemax': 24,
              'aria-valuenow': s.sideDy,
              'aria-valuetext': aligned ? 'Level with the front view' : `${Math.abs(s.sideDy)} mm too ${s.sideDy < 0 ? 'high' : 'low'}`,
              onPointerDown: grab('align'),
              onKeyDown: keys('align'),
              style: { cursor: 'ns-resize', touchAction: 'none' },
            }
          : {})}
      >
        <rect x={SIDE.x} y={sy} width={s.sideDepth} height={H} fill={handles.align ? '#eaf1fe' : '#fff'} {...STROKE.visible} />
        <path d={`M${SIDE.x} ${sideStepY}h${s.sideDepth}`} {...STROKE[s.stepLine]} />
        <path d={`M${SIDE.x + hb - r} ${sideStepY}v${step}M${SIDE.x + hb + r} ${sideStepY}v${step}`} {...STROKE.hidden} />
        <path d={`M${SIDE.x + hb} ${sideStepY - 4}v${step + 8}`} {...STROKE.centre} />
        {handles.align && (
          <g stroke="none" fill="#1d5bdb" transform={`translate(${SIDE.x + s.sideDepth / 2} ${sy + 19})`}>
            <circle r={6.4} />
            <path d="M0-4.2l2.2 2.8h-4.4zM0 4.2l2.2-2.8h-4.4z" fill="#fff" />
          </g>
        )}
      </g>

      {handles.depth && (
        <g
          role="slider"
          tabIndex={0}
          aria-label="Side view width"
          aria-valuemin={32}
          aria-valuemax={74}
          aria-valuenow={s.sideDepth}
          aria-valuetext={`${s.sideDepth} mm wide`}
          onPointerDown={grab('depth')}
          onKeyDown={keys('depth')}
          style={{ cursor: 'ew-resize', touchAction: 'none' }}
        >
          <rect x={SIDE.x + s.sideDepth - 4} y={sy} width={14} height={H} fill="transparent" />
          <circle cx={SIDE.x + s.sideDepth} cy={sy + 34} r={5.4} fill="#1d5bdb" />
          <path
            d={`M${SIDE.x + s.sideDepth - 3.6} ${sy + 34}l2.4-2v4zM${SIDE.x + s.sideDepth + 3.6} ${sy + 34}l-2.4-2v4z`}
            fill="#fff"
          />
        </g>
      )}

      {/* Dimensions */}
      <g stroke={INK} strokeWidth={0.25}>
        <path d={`M${FRONT.x} ${base + 1.5}v14M${FRONT.x + W} ${base + 1.5}v14M${FRONT.x - 1.5} ${fy}h-15M${FRONT.x - 1.5} ${base}h-15`} />
        {s.otherDims && (
          <path
            d={`M${FRONT.x} ${fy - 1.5}v-9M${FRONT.x + upright} ${fy - 1.5}v-9M${FRONT.x + W + 1.5} ${stepY}h12M${FRONT.x + W + 1.5} ${base}h12M${tx - 1.5} ${TOP.y}h-15M${tx - 1.5} ${TOP.y + D}h-15M${tx} ${TOP.y + D + 1.5}v12M${tx + holeX} ${TOP.y + hb + 14}v${D - hb}M${tx + W + 1.5} ${TOP.y}h12M${tx + holeX + 14} ${TOP.y + hb}h${W - holeX}`}
          />
        )}
      </g>
      <g stroke="none">
        <Dim x1={FRONT.x} y1={base + 13} x2={FRONT.x + W} y2={base + 13} text="80" />
        <Dim x1={FRONT.x - 14} y1={fy} x2={FRONT.x - 14} y2={base} text="60" />
        {s.otherDims && (
          <>
            <Dim x1={FRONT.x} y1={fy - 8} x2={FRONT.x + upright} y2={fy - 8} text="30" />
            <Dim x1={FRONT.x + W + 11} y1={stepY} x2={FRONT.x + W + 11} y2={base} text="20" />
            <Dim x1={tx - 14} y1={TOP.y} x2={tx - 14} y2={TOP.y + D} text="50" />
            <Dim x1={tx} y1={TOP.y + D + 11} x2={tx + holeX} y2={TOP.y + D + 11} text="55" />
            <Dim x1={tx + W + 11} y1={TOP.y} x2={tx + W + 11} y2={TOP.y + hb} text="20" />
          </>
        )}
        {s.holeDia !== null && (
          <g>
            <path
              d={`M${tx + holeX + r * 0.8} ${TOP.y + hb + r * 0.6}L${tx + W + 6} ${TOP.y + 41}h13`}
              fill="none"
              stroke={INK}
              strokeWidth={0.3}
            />
            <text x={tx + W + 8} y={TOP.y + 39.4}>
              Ø{s.holeDia}
            </text>
          </g>
        )}
      </g>
    </svg>
  )
}
