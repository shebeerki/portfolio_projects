import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'

/** Cuts a list into pages. The page number lives in the address, so Back and shared links work. */
export function usePage<T>(items: T[], size: number) {
  const [params, setParams] = useSearchParams()
  const pages = Math.max(1, Math.ceil(items.length / size))
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(params.get('page'))) || 1))
  const first = () => { if (params.has('page')) setParams({}, { replace: true, preventScrollReset: true }) }
  return { items: items.slice((page - 1) * size, page * size), page, pages, first }
}

/** `hash` is the section to return to; without one, a page change goes to the top. */
export function Pager({ page, pages, label, hash = '' }: { page: number; pages: number; label: string; hash?: string }) {
  if (pages < 2) return null
  const to = (n: number) => ({ search: n === 1 ? '' : `?page=${n}`, hash })
  const onClick = hash ? undefined : () => scrollTo(0, 0)
  // Every number when they fit, otherwise the ends and the neighbours of the current page.
  const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => pages <= 5 || n === 1 || n === pages || Math.abs(n - page) <= 1)
  const step = 'btn min-h-11 rounded-full border border-second px-4'
  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-center gap-2">
      {page > 1 && <Link to={to(page - 1)} onClick={onClick} className={step} aria-label="Previous page"><ArrowLeft aria-hidden size={18} /><span className="hidden sm:inline">Previous</span></Link>}
      {numbers.map((n, i) => (
        <span key={n} className="flex items-center gap-2">
          {i > 0 && n - numbers[i - 1]! > 1 && <span aria-hidden>…</span>}
          <Link to={to(n)} onClick={onClick} aria-label={`Page ${n}`} aria-current={n === page ? 'page' : undefined}
            className="btn min-h-11 min-w-11 rounded-full border border-second px-2 aria-[current=page]:bg-brand aria-[current=page]:text-white">{n}</Link>
        </span>
      ))}
      {page < pages && <Link to={to(page + 1)} onClick={onClick} className={step} aria-label="Next page"><span className="hidden sm:inline">Next</span><ArrowRight aria-hidden size={18} /></Link>}
    </nav>
  )
}
