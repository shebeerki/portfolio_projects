import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Screenshot } from '../types'

export function Gallery({ shots }: { shots: Screenshot[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [index, setIndex] = useState(0)
  const step = (by: number) => setIndex((i) => (i + by + shots.length) % shots.length)
  const shot = shots[index]
  const open = (s: Screenshot) => { setIndex(shots.indexOf(s)); dialog.current?.showModal() }
  const tile = (s: Screenshot, className: string, image: string) => (
    <figure key={s.url} className={className}>
      <button type="button" onClick={() => open(s)} className="block w-full overflow-hidden rounded-xl border border-line bg-white shadow-card" aria-label={`Enlarge: ${s.alt}`}>
        <img src={s.url} alt={s.alt} loading="lazy" className={`w-full object-cover object-top transition-transform duration-300 hover:scale-[1.02] ${image}`} />
      </button>
      {s.caption && <figcaption className="mt-3 text-[15px]">{s.caption}</figcaption>}
    </figure>
  )
  const desktop = shots.filter((s) => s.device !== 'phone')
  const phone = shots.filter((s) => s.device === 'phone')
  return (
    <>
      {desktop.length > 0 && (
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2">
          {/* The first image leads; an even remainder keeps the grid without holes. */}
          {desktop.map((s, i) => tile(s, (i === 0 && desktop.length % 2 === 1) || desktop.length === 1 ? 'sm:col-span-2' : '', 'aspect-[16/10]'))}
        </div>
      )}
      {phone.length > 0 && <div className="mt-12 grid grid-cols-2 gap-6 sm:flex sm:justify-center sm:gap-12">{phone.map((s) => tile(s, 'sm:w-64', 'aspect-[390/844]'))}</div>}
      <dialog ref={dialog} aria-label="Screenshots" className="m-auto max-h-[94dvh] w-[min(1280px,94vw)] rounded-2xl bg-ink p-3 text-white backdrop:bg-black/80 sm:p-5"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) }}>
        {shot && (
          <>
            <img src={shot.url} alt={shot.alt} className="mx-auto max-h-[74dvh] rounded-lg object-contain" />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p aria-live="polite">{shot.caption || shot.alt} <span className="text-white/75">({index + 1} of {shots.length})</span></p>
              <div className="flex gap-2">
                {shots.length > 1 && <>
                  <button type="button" aria-label="Previous screenshot" className="btn w-12 bg-white p-0 text-ink" onClick={() => step(-1)}><ArrowLeft aria-hidden size={20} /></button>
                  <button type="button" aria-label="Next screenshot" className="btn w-12 bg-white p-0 text-ink" onClick={() => step(1)}><ArrowRight aria-hidden size={20} /></button>
                </>}
                <button type="button" aria-label="Close" className="btn w-12 bg-cobalt p-0 text-white" onClick={() => dialog.current?.close()}><X aria-hidden size={20} /></button>
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  )
}
