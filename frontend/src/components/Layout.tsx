import { ArrowUp, Mail } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation, useOutletContext } from 'react-router'
import { useApi } from '../api'
import type { Profile } from '../types'
import { SiteLogo } from './Icons'
import { Failed, Loading } from './States'

export const useProfile = () => useOutletContext<Profile>()

export function useScrollToHash(ready: boolean) {
  const { hash, key } = useLocation()
  useEffect(() => {
    if (ready && hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView()
  }, [ready, hash, key])
}

function useScrolled() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const check = () => setScrolled(scrollY > 60)
    check()
    addEventListener('scroll', check, { passive: true })
    return () => removeEventListener('scroll', check)
  }, [])
  return scrolled
}

export function Layout() {
  const { data: profile, error, reload } = useApi<Profile>('/profile')
  const home = useLocation().pathname === '/'
  const scrolled = useScrolled()
  if (error) return <Failed error={error.message} retry={reload} />
  if (!profile) return <Loading />
  const social = (
    <ul className="flex gap-1">
      {profile.links.map((l) => (
        <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer" aria-label={l.label} title={l.label} className="grid size-11 place-items-center rounded-full bg-white/0 transition-colors hover:text-cobalt max-lg:bg-white"><SiteLogo url={l.url} /></a></li>
      ))}
    </ul>
  )
  return (
    <>
      <a href="#main" className="sr-only z-60 bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed">Skip to content</a>
      <header className={`fixed inset-x-0 top-0 z-30 transition-colors ${scrolled ? 'bg-white/92 shadow-[0_1px_0_var(--color-line)] backdrop-blur' : ''}`}>
        <div className="flex min-h-16 items-center gap-3 px-[clamp(18px,3vw,36px)] text-slate max-lg:pr-18">
          {/* The first screen already shows the name in large letters. */}
          {(!home || scrolled) && <Link to="/" className="title-md py-2">{profile.name}</Link>}
          <div className="ml-auto flex items-center gap-3">
            <div className="max-sm:hidden">{social}</div>
            <Link to={home ? { hash: 'contact' } : '/#contact'} className="spaced flex min-h-11 items-center gap-2 rounded-full px-3 text-xs text-slate hover:text-cobalt max-lg:bg-white"><Mail aria-hidden size={20} />Get in touch</Link>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="outline-none"><Outlet context={profile} /></main>
      <footer className="bg-mist">
        <div className="wrap grid justify-items-center gap-2 py-12 text-center">
          <p className="title-lg text-slate">{profile.name}</p>
          <p className="italic">{profile.headline}</p>
          <div className="text-slate">{social}</div>
          <p className="text-sm">© {new Date().getFullYear()} {profile.name}. All rights reserved.</p>
          <Link className="flex min-h-11 items-center text-sm underline underline-offset-4" to="/admin">Editor</Link>
        </div>
      </footer>
      <button type="button" aria-label="Back to top" onClick={() => scrollTo({ top: 0 })} tabIndex={scrolled ? 0 : -1}
        className={`fixed right-4 bottom-4 z-30 grid size-11 place-items-center rounded-full bg-cobalt text-white transition-opacity ${scrolled ? '' : 'pointer-events-none opacity-0'}`}><ArrowUp aria-hidden size={20} /></button>
      <ScrollRestoration />
    </>
  )
}
