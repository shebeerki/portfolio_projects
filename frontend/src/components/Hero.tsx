import { useEffect, useState } from 'react'
import type { Profile } from '../types'
import { SiteLogo } from './Icons'

/** Types each phrase and deletes it again. A single phrase is typed once and stays. */
function useTyped(phrases: string[]) {
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [{ i, n, back }, setState] = useState({ i: 0, n: 0, back: false })
  const phrase = phrases[i % phrases.length] ?? ''
  const count = phrases.length
  useEffect(() => {
    if (still || (n >= phrase.length && count < 2)) return
    const full = n >= phrase.length && !back
    const timer = setTimeout(() => {
      if (full) setState({ i, n, back: true })
      else if (back && n === 0) setState({ i: (i + 1) % count, n: 0, back: false })
      else setState({ i, n: n + (back ? -1 : 1), back })
    }, full ? 2200 : back ? 30 : 65)
    return () => clearTimeout(timer)
  }, [still, i, n, back, phrase, count])
  return still ? phrase : phrase.slice(0, n)
}

function Contours() {
  return (
    <svg aria-hidden viewBox="0 0 700 800" preserveAspectRatio="xMaxYMid slice" className="absolute inset-y-0 right-0 h-full w-[56%] [mask-image:linear-gradient(to_right,transparent_30%,black_85%)] max-lg:hidden" fill="none" stroke="#e2d3f8">
      {Array.from({ length: 26 }, (_, k) => (
        <path key={k} d={`M${k * 30} 810C${190 + k * 27} ${720 - k * 2} ${250 + k * 22} ${560 + k * 6} ${300 + k * 24} ${400 + k * 13}S${460 + k * 20} ${70 + k * 24} 720 ${40 + k * 32}`} />
      ))}
    </svg>
  )
}

export function Hero({ profile, sections }: { profile: Profile; sections: { id: string; label: string }[] }) {
  const roles = profile.roles.split('\n').map((r) => r.trim()).filter(Boolean)
  const phrases = roles.length ? roles : [profile.headline]
  const typed = useTyped(phrases)
  return (
    <section id="home" className="relative isolate overflow-clip lg:min-h-dvh">
      <Contours />
      {/* The blue disc runs off the top left corner on phones and off the left edge on wide screens. */}
      <div aria-hidden className="absolute -z-10 rounded-full bg-linear-to-br from-disc-from to-disc-to max-lg:-top-[70vw] max-lg:left-1/2 max-lg:size-[125vw] max-lg:-translate-x-1/2 sm:max-lg:-top-[88vw] lg:top-1/2 lg:right-[72%] lg:size-[max(72vw,125vh)] lg:-translate-y-1/2" />
      <div className="wrap grid items-center gap-x-[6vw] gap-y-12 pt-24 pb-14 lg:min-h-dvh lg:grid-cols-[minmax(0,0.8fr)_1fr] lg:py-24">
        <div className="relative mx-auto aspect-square w-[min(56vw,17rem)] lg:w-[min(100%,54vh,26rem)]">
          {[0, 1.33, 2.66].map((delay) => <span key={delay} aria-hidden className="ring-pulse absolute inset-0 rounded-full border-2 border-glow motion-reduce:hidden" style={{ animationDelay: `${delay}s` }} />)}
          {profile.photo
            ? <img src={profile.photo} alt={`Portrait of ${profile.name}`} className="relative size-full rounded-full border-8 border-white object-cover shadow-card" />
            : <span aria-hidden className="relative grid size-full place-items-center rounded-full border-8 border-white bg-linear-to-br from-white to-[#eadcfb] font-display text-[clamp(6rem,20vh,12rem)] leading-none font-extrabold text-brand shadow-card">{profile.name.trim()[0]?.toUpperCase()}</span>}
        </div>
        <div className="max-lg:text-center">
          {roles.length > 0 && <p className="spaced mb-3 text-quiet">{profile.headline}</p>}
          <h1 className="title-xl text-slate">{profile.name}</h1>
          <p className="mt-3 min-h-[2lh] text-[clamp(1.25rem,2vw,1.65rem)] leading-snug text-brand sm:min-h-[1lh]">
            <span className="sr-only">{phrases.join(', ')}</span>
            <span aria-hidden>{typed}<span className="caret ml-0.5 font-light">|</span></span>
          </p>
          <p className="mt-4 max-w-[54ch] text-lg max-lg:mx-auto">{profile.intro}</p>
          <div className="mt-8 flex flex-wrap gap-3 max-lg:justify-center">
            <a href="#projects" className="btn bg-brand text-white">See my projects</a>
            {profile.resumeUrl && <a href={profile.resumeUrl} target="_blank" rel="noreferrer" className="btn border border-second bg-white text-second">Résumé</a>}
          </div>
          <ul className="mt-6 flex flex-wrap justify-center gap-x-1 lg:hidden">
            {sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="spaced flex min-h-11 items-center rounded-full px-3 text-xs text-quiet hover:text-second">{s.label}</a></li>)}
          </ul>
          <ul className="mt-2 flex justify-center gap-2 text-slate sm:hidden">
            {profile.links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer" aria-label={l.label} className="grid size-11 place-items-center"><SiteLogo url={l.url} /></a></li>)}
          </ul>
        </div>
      </div>
    </section>
  )
}
