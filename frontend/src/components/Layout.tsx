import { useEffect } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation, useOutletContext } from 'react-router'
import { useApi } from '../api'
import type { Profile } from '../types'
import { Failed, Loading } from './States'

export const useProfile = () => useOutletContext<Profile>()

export function useScrollToHash(ready: boolean) {
  const { hash, key } = useLocation()
  useEffect(() => {
    if (ready && hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView()
  }, [ready, hash, key])
}

export function Layout() {
  const { data: profile, error, reload } = useApi<Profile>('/profile')
  if (error) return <Failed error={error.message} retry={reload} />
  if (!profile) return <Loading />
  return (
    <>
      <a href="#main" className="sr-only z-50 bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed">Skip to content</a>
      <header className="sticky top-0 z-40 bg-white">
        <div className="wrap flex min-h-16 items-center justify-between gap-4">
          <Link to="/" className="title-md py-2">{profile.name}</Link>
          <nav aria-label="Main" className="flex gap-1 font-semibold sm:gap-3">
            {['Work', 'About', 'Contact'].map((item) => (
              <Link key={item} to={`/#${item.toLowerCase()}`} className="flex min-h-11 items-center px-2 underline-offset-8 hover:underline">{item}</Link>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="outline-none"><Outlet context={profile} /></main>
      <footer className="bg-ink text-white">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-10 gap-y-4 py-8">
          <p>{profile.name}{profile.location && `, ${profile.location}`}</p>
          <ul className="flex flex-wrap gap-x-6">
            {profile.links.map((l) => (
              <li key={l.url}><a className="flex min-h-11 items-center underline underline-offset-4" href={l.url} target="_blank" rel="noreferrer">{l.label}</a></li>
            ))}
            <li><Link className="flex min-h-11 items-center underline underline-offset-4" to="/admin">Editor</Link></li>
          </ul>
        </div>
      </footer>
      <ScrollRestoration />
    </>
  )
}
