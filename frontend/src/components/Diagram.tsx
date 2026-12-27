import { ArrowLeft, ArrowRight, Brain, Cog, Database, LogIn, Monitor, Pause, Play, Split } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Edge, Node, Workflow } from '../types'

export const KINDS: Record<string, { name: string; icon: typeof Cog; look: string }> = {
  input: { name: 'Starts here', icon: LogIn, look: 'bg-[#fde7f0] text-[#b8034f]' },
  process: { name: 'Process', icon: Cog, look: 'bg-[#f1edf6] text-slate' },
  store: { name: 'Data', icon: Database, look: 'bg-[#e4f2ee] text-[#2c6975]' },
  model: { name: 'AI model', icon: Brain, look: 'bg-[#fff0d0] text-[#8a5a00]' },
  decision: { name: 'Decision', icon: Split, look: 'bg-[#e6f1fb] text-[#0563bb]' },
  output: { name: 'Result', icon: Monitor, look: 'bg-[#f1e9fd] text-brand' },
}

type Box = { x: number; y: number; w: number; h: number }

/** The arrow's path and the middle of it, for the label. */
function route(a: Box, b: Box, vertical: boolean) {
  const forward = vertical ? b.y > a.y + 1 : b.x > a.x + 1
  const sameLine = vertical ? Math.abs(a.y - b.y) < 1 : Math.abs(a.x - b.x) < 1
  // Follow the reading direction when moving forward; otherwise leave from the side.
  const alongX = sameLine ? vertical : vertical ? !forward : forward
  const dir = alongX ? Math.sign(b.x - a.x) || 1 : Math.sign(b.y - a.y) || 1
  const [x1, y1, x2, y2] = alongX
    ? [a.x + (dir > 0 ? a.w : 0), a.y + a.h / 2, b.x + (dir > 0 ? 0 : b.w), b.y + b.h / 2]
    : [a.x + a.w / 2, a.y + (dir > 0 ? a.h : 0), b.x + b.w / 2, b.y + (dir > 0 ? 0 : b.h)]
  const bend = Math.max(18, Math.abs(alongX ? x2 - x1 : y2 - y1) / 2) * dir
  const d = alongX
    ? `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`
    : `M${x1} ${y1}C${x1} ${y1 + bend} ${x2} ${y2 - bend} ${x2} ${y2}`
  return { d, x: (x1 + x2) / 2, y: (y1 + y2) / 2 }
}

export function Diagram({ workflow }: { workflow: Workflow }) {
  const frame = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)))
    watch.observe(frame.current!)
    return () => watch.disconnect()
  }, [])

  const steps = useMemo(() => [...workflow.nodes].sort((a, b) => a.col - b.col || a.row - b.row), [workflow.nodes])
  const last = steps.length - 1
  const index = Math.min(active, last)
  const current = steps[index]

  useEffect(() => {
    if (!playing) return
    if (index >= last) { setPlaying(false); return }
    const timer = setTimeout(() => setActive(index + 1), 3200)
    return () => clearTimeout(timer)
  }, [playing, index, last])

  if (!current) return <div ref={frame}><p className="text-quiet">This diagram has no steps yet.</p></div>

  const cols = Math.max(...steps.map((n) => n.col)) + 1
  const rows = Math.max(...steps.map((n) => n.row)) + 1
  const vertical = width > 0 && width < cols * 150
  const across = vertical ? rows : cols
  const down = vertical ? cols : rows
  const gapX = vertical ? 14 : 56
  const gapY = 46
  const nodeH = 88
  const cellW = Math.max((width + gapX) / across, 100 + gapX)
  const nodeW = Math.min(cellW - gapX, 210)
  const place = (n: Node): Box => {
    const [c, r] = vertical ? [n.row, n.col] : [n.col, n.row]
    return { x: c * cellW + (cellW - gapX - nodeW) / 2, y: r * (nodeH + gapY), w: nodeW, h: nodeH }
  }
  const boxes = new Map(steps.map((n) => [n.id, place(n)]))
  const canvasW = Math.max(width, across * cellW - gapX)
  const canvasH = down * (nodeH + gapY) - gapY
  const touches = (e: Edge) => e.from === current.id || e.to === current.id
  const arrows = workflow.edges
    .flatMap((e) => {
      const a = boxes.get(e.from)
      const b = boxes.get(e.to)
      return a && b ? [{ e, on: touches(e), ...route(a, b, vertical) }] : []
    })
    .sort((a, b) => Number(a.on) - Number(b.on))
  const kind = KINDS[current.kind] ?? KINDS.process!
  const go = (i: number) => { setPlaying(false); setActive(i) }

  return (
    <div>
      <div ref={frame} className="overflow-x-auto p-1.5">
        {width > 0 && (
          <div className="relative" style={{ width: canvasW, height: canvasH }}>
            <svg aria-hidden width={canvasW} height={canvasH} className="absolute inset-0 overflow-visible">
              <defs>
                {[['off', '#8e9aa5'], ['on', '#6d28d9']].map(([id, fill]) => (
                  <marker key={id} id={`tip-${id}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto">
                    <path d="M0 0L10 5L0 10z" fill={fill} />
                  </marker>
                ))}
              </defs>
              {arrows.map(({ e, on, d }, i) => (
                <path key={i} d={d} fill="none" stroke={on ? '#6d28d9' : '#8e9aa5'} strokeWidth={on ? 3 : 1.75}
                  markerEnd={`url(#tip-${on ? 'on' : 'off'})`} data-edge={`${e.from}-${e.to}`} />
              ))}
            </svg>
            {steps.map((n, i) => {
              const box = boxes.get(n.id)!
              const k = KINDS[n.kind] ?? KINDS.process!
              const on = i === index
              return (
                <button key={n.id} type="button" aria-pressed={on} onClick={() => go(i)}
                  className={`absolute flex flex-col items-start justify-between rounded-xl border-2 bg-white p-2.5 text-left text-sm leading-tight font-bold transition-[box-shadow,border-color] ${on ? 'border-brand shadow-[0_8px_24px_rgb(109_40_217/0.25)]' : 'border-line hover:border-brand'}`}
                  style={{ left: box.x, top: box.y, width: box.w, height: box.h }}>
                  <span className={`grid size-8 place-items-center rounded-full ${k.look}`}><k.icon aria-hidden size={17} /></span>
                  <span>{n.label}</span>
                </button>
              )
            })}
            {arrows.filter(({ e }) => e.label).map(({ e, x, y }, i) => (
              <span key={i} className="pointer-events-none absolute -translate-1/2 rounded-full border border-line bg-white px-1.5 text-[13px] leading-5 font-semibold" style={{ left: x, top: y }}>{e.label}</span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-5 card p-5 sm:grid-cols-[1fr_auto] sm:items-end sm:p-7">
        <div aria-live="polite" className="min-h-32 sm:min-h-28">
          <p className="text-[15px] text-quiet">{kind.name}, step {index + 1} of {steps.length}</p>
          <p className="title-md mt-1">{current.label}</p>
          <p className="mt-2 max-w-[65ch]">{current.detail}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn w-12 rounded-full bg-[#f1edf6] p-0 text-slate" aria-label="Previous step" disabled={index === 0} onClick={() => go(index - 1)}><ArrowLeft aria-hidden size={20} /></button>
          <button type="button" className="btn rounded-full bg-brand text-white" onClick={() => { if (!playing && index === last) setActive(0); setPlaying(!playing) }}>
            {playing ? <Pause aria-hidden size={18} /> : <Play aria-hidden size={18} />}{playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" className="btn w-12 rounded-full bg-[#f1edf6] p-0 text-slate" aria-label="Next step" disabled={index === last} onClick={() => go(index + 1)}><ArrowRight aria-hidden size={20} /></button>
        </div>
      </div>
    </div>
  )
}
