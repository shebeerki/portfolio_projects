import { useEffect, useRef, useSyncExternalStore } from 'react'

const COLOURS = ['cobalt', 'sun', 'coral', 'plum', 'mint', 'pink']
const REST = [1.5, 0.8, 1.05, 0.7, 1.3, 0.85, 1.15] // resting widths, uneven like a type specimen
const FONT = '"Anybody Variable"'

const narrow = matchMedia('(max-width: 639px)')
const watchNarrow = (changed: () => void) => {
  narrow.addEventListener('change', changed)
  return () => narrow.removeEventListener('change', changed)
}

type Letter = { tile: HTMLElement; glyph: HTMLElement; row: number; narrow: number; wide: number; size: number }

/**
 * The name as colour blocks. Each letter uses the font's width axis to fill its block, so when
 * the pointer widens a block, the letter itself stretches rather than being scaled.
 */
export function StretchName({ name }: { name: string }) {
  const root = useRef<HTMLHeadingElement>(null)
  const letters = [...(name.split(' ')[0] ?? name).toUpperCase()].slice(0, 12)
  const word = letters.join('')
  // Long names, and most names on a phone, go on two rows so the letters stay large.
  const phone = useSyncExternalStore(watchNarrow, () => narrow.matches)
  const split = letters.length > (phone ? 4 : 7) ? Math.ceil(letters.length / 2) : letters.length

  useEffect(() => {
    const el = root.current!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let items: Letter[] = []
    let frame = 0
    let pointer: { x: number; row: number } | null = null
    let disposed = false

    // Measure every letter at both ends of the width axis, in em.
    const measure = () => {
      const probe = document.createElement('span')
      probe.style.cssText = `position:absolute;visibility:hidden;font:900 100px ${FONT}`
      el.append(probe)
      const at = (ch: string, wdth: number) => {
        probe.textContent = ch
        probe.style.fontVariationSettings = `"wdth" ${wdth}`
        return probe.getBoundingClientRect().width / 100
      }
      const tiles = [...el.querySelectorAll<HTMLElement>('[data-tile]')]
      items = tiles.map((tile, i) => ({
        tile, glyph: tile.firstElementChild as HTMLElement, row: Number(tile.dataset.tile),
        narrow: at(letters[i]!, 50), wide: at(letters[i]!, 150), size: items[i]?.size ?? REST[i % REST.length]!,
      }))
      probe.remove()
    }

    const draw = () => {
      frame = 0
      let moving = false
      const box = el.getBoundingClientRect()
      for (const row of new Set(items.map((l) => l.row))) {
        const line = items.filter((l) => l.row === row)
        line.forEach((l, i) => {
          const rest = REST[items.indexOf(l) % REST.length]!
          const centre = (i + 0.5) / line.length
          const target = pointer?.row === row ? 0.9 + 1.6 * Math.exp(-(((pointer.x - centre) * line.length) ** 2) / 1.1) : rest
          l.size += (target - l.size) * (still ? 1 : 0.14)
          if (Math.abs(target - l.size) > 0.003) moving = true
        })
        const total = line.reduce((sum, l) => sum + l.size, 0)
        const height = line[0]!.tile.clientHeight
        // One type size per row: the largest at which the tightest letter still fits.
        const size = Math.min(height * 1.12, ...line.map((l) => ((box.width / line.length) * 0.58) / l.narrow))
        for (const l of line) {
          const room = ((box.width * l.size) / total) * 0.86
          const t = Math.max(0, Math.min(1, (room / size - l.narrow) / (l.wide - l.narrow || 1)))
          l.tile.style.flexGrow = String(l.size)
          l.glyph.style.fontSize = `${size}px`
          l.glyph.style.fontVariationSettings = `"wdth" ${(50 + 100 * t).toFixed(1)}`
        }
      }
      if (moving) schedule()
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw) }

    const move = (e: PointerEvent) => {
      if (still) return
      const box = el.getBoundingClientRect()
      const rows = new Set(items.map((l) => l.row)).size
      const row = Math.min(rows - 1, Math.floor(((e.clientY - box.top) / box.height) * rows))
      pointer = { x: (e.clientX - box.left) / box.width, row }
      schedule()
    }
    const leave = () => { pointer = null; schedule() }

    const resize = new ResizeObserver(schedule)
    document.fonts.load(`900 100px ${FONT}`, word).finally(() => {
      if (disposed) return
      measure()
      resize.observe(el)
      schedule()
    })
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      resize.disconnect()
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
    // word stands for letters, which is a new array on every render
  }, [word, split])

  const rows = [letters.slice(0, split), letters.slice(split)].filter((r) => r.length)
  return (
    <h1 ref={root} aria-label={name} className="relative select-none overflow-hidden">
      {rows.map((row, r) => (
        <span key={r} aria-hidden className={`flex ${rows.length > 1 ? 'h-[clamp(110px,24vh,240px)]' : 'h-[clamp(150px,44vh,420px)]'}`}>
          {row.map((ch, i) => {
            const n = r * split + i
            return (
              <span key={n} data-tile={r} data-accent={COLOURS[n % COLOURS.length]} style={{ flexGrow: REST[n % REST.length] }}
                className="grid min-w-0 basis-0 place-items-center overflow-hidden bg-field text-on">
                <span className="font-display translate-y-[4%] text-[12vw] leading-none font-black">{ch}</span>
              </span>
            )
          })}
        </span>
      ))}
    </h1>
  )
}
