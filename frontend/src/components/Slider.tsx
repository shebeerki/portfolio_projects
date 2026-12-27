import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Children, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'

/** A row that scrolls sideways and stops on each item, by swipe, keyboard or the buttons. */
export function Slider({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null)
  const [can, setCan] = useState({ back: false, on: false })

  const check = useCallback(() => {
    const el = row.current!
    const back = el.scrollLeft > 4
    const on = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setCan((c) => (c.back === back && c.on === on ? c : { back, on }))
  }, [])
  useEffect(() => {
    const watch = new ResizeObserver(check)
    watch.observe(row.current!)
    return () => watch.disconnect()
  }, [check, children])

  const step = (by: number) => {
    const [a, b] = row.current!.children as unknown as HTMLElement[]
    row.current!.scrollBy({ left: by * (a && b ? b.offsetLeft - a.offsetLeft : 0), behavior: 'smooth' })
  }
  const scrolls = can.back || can.on
  const arrow = 'btn size-12 rounded-full bg-cobalt p-0 text-white'
  return (
    <div>
      <div ref={row} role="region" aria-label={label} tabIndex={scrolls ? 0 : undefined} onScroll={check}
        className={`relative flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] ${className}`}>{children}</div>
      {/* Keeps its space while hidden, so the page doesn't move after a jump to a section. */}
      {Children.count(children) > 1 && (
        <div className={`mt-6 flex justify-center gap-3 ${scrolls ? '' : 'invisible'}`}>
          <button type="button" className={arrow} aria-label="Previous" disabled={!can.back} onClick={() => step(-1)}><ArrowLeft aria-hidden size={20} /></button>
          <button type="button" className={arrow} aria-label="Next" disabled={!can.on} onClick={() => step(1)}><ArrowRight aria-hidden size={20} /></button>
        </div>
      )}
    </div>
  )
}
