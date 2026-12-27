import { type LucideIcon, Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'

export type NavItem = { id: string; label: string; icon: LucideIcon; to?: string }

/** The section on screen, so the menu can mark it. */
function useCurrent(ids: string) {
  const [current, setCurrent] = useState('')
  useEffect(() => {
    const watch = new IntersectionObserver(
      (entries) => { for (const e of entries) if (e.isIntersecting) setCurrent(e.target.id) },
      { rootMargin: '-45% 0px -54% 0px' },
    )
    for (const id of ids.split(' ')) { const el = document.getElementById(id); if (el) watch.observe(el) }
    return () => watch.disconnect()
  }, [ids])
  return current
}

/** Round icons down the left edge that open to show their label; a drawer on small screens. */
export function SideNav({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false)
  const current = useCurrent(items.filter((i) => !i.to).map((i) => i.id).join(' '))

  useEffect(() => {
    if (!open) return
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    addEventListener('keydown', close)
    return () => removeEventListener('keydown', close)
  }, [open])

  return (
    <>
      <button type="button" aria-expanded={open} aria-controls="menu" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}
        className="fixed top-2.5 right-3 z-50 grid size-11 place-items-center rounded-full bg-white text-slate shadow-card lg:hidden">
        {open ? <X aria-hidden size={22} /> : <Menu aria-hidden size={22} />}
      </button>
      {open && <div className="fixed inset-0 z-40 bg-ink/50 lg:hidden" onClick={() => setOpen(false)} />}
      <nav id="menu" aria-label="Sections"
        className={`fixed inset-y-0 left-0 z-40 flex-col justify-center overflow-y-auto p-4 max-lg:w-72 max-lg:bg-white lg:pointer-events-none lg:flex ${open ? 'flex' : 'hidden'}`}>
        <ul className="grid gap-2">
          {items.map(({ id, label, icon: Icon, to }) => {
            const on = current === id
            const look = `group/item pointer-events-auto flex h-12 w-full items-center overflow-hidden rounded-full transition-colors hover:bg-cobalt hover:text-white focus-visible:bg-cobalt focus-visible:text-white lg:w-fit ${on ? 'bg-cobalt text-white' : 'bg-[#eef1f4] text-slate'}`
            const inside = (
              <>
                <span className="grid size-12 shrink-0 place-items-center"><Icon aria-hidden size={20} /></span>
                <span className="grid transition-[grid-template-columns] duration-300 lg:grid-cols-[0fr] lg:group-hover/item:grid-cols-[1fr] lg:group-focus-visible/item:grid-cols-[1fr]">
                  <span className="overflow-hidden whitespace-nowrap"><span className="pr-5">{label}</span></span>
                </span>
              </>
            )
            return (
              <li key={id}>
                {to
                  ? <Link to={to} className={look} onClick={() => setOpen(false)}>{inside}</Link>
                  : <a href={`#${id}`} className={look} aria-current={on ? 'true' : undefined} onClick={() => setOpen(false)}>{inside}</a>}
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
