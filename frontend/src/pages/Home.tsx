import { ArrowRight, Search, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useApi, useTitle } from '../api'
import { Contact } from '../components/Contact'
import { useProfile, useScrollToHash } from '../components/Layout'
import { Pager, usePage } from '../components/Pager'
import { Failed, Loading } from '../components/States'
import { StretchName } from '../components/StretchName'
import { STATUS, type Summary, type ToolboxItem } from '../types'

function ProjectPanel({ p, wide }: { p: Summary; wide: boolean }) {
  return (
    <article data-accent={p.accent} className={`group relative overflow-hidden bg-field text-on ${wide ? 'md:col-span-2' : ''}`}>
      <div className={`h-full ${wide ? 'wrap grid items-end gap-x-12 md:grid-cols-[1fr_1.05fr]' : 'grid content-between px-[clamp(16px,4vw,56px)]'}`}>
        <div className={`pt-12 ${wide ? 'pb-10 md:self-center md:py-20' : 'pb-10'}`}>
          <p className="font-semibold">{[p.category, STATUS[p.status], p.timeline].filter(Boolean).join(', ')}</p>
          <h3 className={`mt-3 ${wide ? 'title-xl md:text-[clamp(2.5rem,5.4vw,5rem)]' : 'title-lg'}`}>
            {/* The whole panel is clickable, with one link for keyboards and screen readers. */}
            <Link to={`/projects/${p.slug}`} className="after:absolute after:inset-0 after:z-10">{p.name}</Link>
          </h3>
          <p className="mt-5 max-w-[46ch] text-xl leading-snug">{p.tagline}</p>
          <p className="mt-5 max-w-[56ch] text-[15px]">{p.tech.slice(0, 7).join(', ')}{p.tech.length > 7 && ` and ${p.tech.length - 7} more`}</p>
          <span aria-hidden className="btn mt-7 bg-ink text-white transition-transform group-hover:translate-x-1">Read the case study <ArrowRight size={18} /></span>
        </div>
        {p.cover && (
          <img src={p.cover} alt={p.coverAlt} loading="lazy"
            className={`w-full self-end rounded-t-2xl bg-white object-cover object-left-top shadow-[0_0_0_2px_#1b1230] transition-transform duration-500 group-hover:-translate-y-2 ${wide ? 'aspect-[16/11] md:mt-16' : 'aspect-[16/9]'}`} />
        )}
      </div>
    </article>
  )
}

const PAGE_SIZE = 6

export function Home() {
  const profile = useProfile()
  const projects = useApi<Summary[]>('/projects')
  const toolbox = useApi<ToolboxItem[]>('/toolbox')
  const [query, setQuery] = useState('')
  const [tool, setTool] = useState('')
  useTitle([profile.name, profile.headline].filter(Boolean).join(' · '))
  useScrollToHash(!!projects.data && !!toolbox.data)

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = (projects.data ?? []).filter((p) => {
    const text = [p.name, p.tagline, p.category, ...p.tech].join(' ').toLowerCase()
    return (!tool || p.tech.includes(tool)) && words.every((w) => text.includes(w))
  })
  const paged = usePage(shown, PAGE_SIZE)
  const featured = paged.items.filter((p) => p.featured)
  const others = paged.items.filter((p) => !p.featured)
  const groups = Object.entries(Object.groupBy(toolbox.data ?? [], (t) => t.category))
  const filter = (nextTool: string, nextQuery: string) => { setTool(nextTool); setQuery(nextQuery); paged.first() }

  if (projects.error) return <Failed error={projects.error.message} retry={projects.reload} />
  if (!projects.data) return <Loading />

  return (
    <>
      <StretchName name={profile.name} />
      <section className="wrap grid gap-x-16 gap-y-6 py-12 md:grid-cols-2 md:py-20">
        <p className="title-lg">{profile.headline}</p>
        <div>
          <p className="max-w-[58ch] text-xl leading-relaxed">{profile.intro}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#work" className="btn bg-cobalt text-white">See the work</a>
            <a href="#contact" className="btn border-2 border-ink">Get in touch</a>
            {profile.resumeUrl && <a href={profile.resumeUrl} target="_blank" rel="noreferrer" className="btn border-2 border-ink">Résumé</a>}
          </div>
        </div>
      </section>

      <section id="work">
        <div className="wrap flex flex-wrap items-end justify-between gap-5 pb-8">
          <h2 className="title-lg">Work</h2>
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            {tool && (
              <button onClick={() => filter('', query)} className="btn min-h-11 bg-ink text-white" aria-label={`Stop filtering by ${tool}`}>{tool}<X aria-hidden size={17} /></button>
            )}
            <label className="relative w-full sm:w-72">
              <span className="sr-only">Search projects</span>
              <Search aria-hidden size={18} className="absolute top-3.5 left-3.5" />
              <input type="search" value={query} onChange={(e) => filter(tool, e.target.value)} placeholder="Search by name or tool" className="field pl-10" />
            </label>
          </div>
          <p role="status" className="sr-only">{shown.length} projects found{paged.pages > 1 && `, page ${paged.page} of ${paged.pages}`}</p>
        </div>
        {featured.map((p) => <ProjectPanel key={p.id} p={p} wide />)}
        {/* An odd last project takes the full width. */}
        <div className="grid md:grid-cols-2">
          {others.map((p, i) => <ProjectPanel key={p.id} p={p} wide={others.length % 2 === 1 && i === others.length - 1} />)}
        </div>
        {paged.pages > 1 && <div className="wrap py-10"><Pager {...paged} label="Project pages" hash="work" /></div>}
        {shown.length === 0 && (
          <div data-accent="sun" className="bg-field text-on">
            <div className="wrap grid justify-items-start gap-5 py-16">
              <p className="title-lg">{projects.data.length ? 'No project matches that' : 'The first project is on its way'}</p>
              {projects.data.length > 0 && <button className="btn bg-ink text-white" onClick={() => filter('', '')}>Show all projects</button>}
            </div>
          </div>
        )}
      </section>

      {groups.length > 0 && (
        <section id="tools" data-accent="plum" className="bg-field text-on">
          <div className="wrap py-16 md:py-24">
            <h2 className="title-lg">Pick a tool, see where I used it</h2>
            <div className="mt-12 gap-x-10 sm:columns-2 lg:columns-3">
              {groups.map(([category, items]) => (
                <div key={category} className="mb-10 break-inside-avoid">
                  <h3 className="border-b-2 border-pink pb-2 font-sans text-[17px] font-semibold text-pink">{category}</h3>
                  <ul className="mt-2">
                    {items?.map((t) => (
                      <li key={t.name}>
                        <button aria-pressed={tool === t.name} className="flex min-h-11 w-full items-baseline justify-between gap-4 text-left hover:text-sun aria-pressed:text-sun"
                          onClick={() => { filter(t.name, ''); document.getElementById('work')?.scrollIntoView() }}>
                          <span className="title-md">{t.name}</span>
                          <span className="shrink-0 text-[15px]">{t.projects.length === 1 ? '1 project' : `${t.projects.length} projects`}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section id="about" data-accent="sun" className="bg-field text-on">
        <div className="wrap grid gap-x-16 gap-y-8 py-16 md:grid-cols-[1fr_1.6fr] md:py-24">
          <h2 className="title-lg">About</h2>
          <div className="grid gap-6 text-xl leading-relaxed md:text-2xl md:leading-relaxed">
            {profile.about.split(/\n{2,}/).map((para) => <p key={para}>{para}</p>)}
          </div>
        </div>
      </section>
      <Contact />
    </>
  )
}
