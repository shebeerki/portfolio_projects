import { Award, Brain, BriefcaseBusiness, Clock, Code, Database, FolderOpen, Globe, House, type LucideIcon, Mail, MapPin, Rocket, Search, Smartphone, User, Wrench, X } from 'lucide-react'
import { useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import { useApi, useTitle } from '../api'
import { Contact } from '../components/Contact'
import { Heading } from '../components/Heading'
import { Hero } from '../components/Hero'
import { TechLogo, TechRow } from '../components/Icons'
import { useProfile, useScrollToHash } from '../components/Layout'
import { Pager, usePage } from '../components/Pager'
import { SideNav } from '../components/SideNav'
import { Slider } from '../components/Slider'
import { Failed, Loading } from '../components/States'
import { type Job, type Profile, STATUS, type Summary, type ToolboxItem } from '../types'

const PAGE_SIZE = 6

/** Picks a card icon from words in the category. */
const CATEGORY_ICONS: [RegExp, LucideIcon][] = [
  [/\b(ai|ml|llm|machine|vision|agent)/i, Brain], [/data|analytic|sql/i, Database], [/mobile|android|ios/i, Smartphone],
  [/tool|cli|library|automation/i, Wrench], [/web|site|full/i, Globe],
]
const iconFor = (category: string) => CATEGORY_ICONS.find(([words]) => words.test(category))?.[1] ?? Rocket

/** Shown in About until a photo is added. */
function Shards() {
  return (
    <svg aria-hidden viewBox="0 0 320 400" className="aspect-4/5 w-full rounded-2xl" preserveAspectRatio="xMidYMid slice">
      <defs>
        {[['a', '#38a0f8', '#2f55dc'], ['b', '#8e3df2', '#d9045f'], ['c', '#ffbb2c', '#ff6b4a'], ['d', '#68b2a0', '#2c6975'], ['e', '#241a5e', '#6246d6']].map(([id, from, to]) => (
          <linearGradient key={id} id={`shard-${id}`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient>
        ))}
      </defs>
      <path fill="url(#shard-a)" d="M0 0H320V400H0z" />
      <path fill="url(#shard-e)" d="M320 0V250L120 0z" />
      <path fill="url(#shard-b)" d="M0 60L215 119L90 400H0z" />
      <path fill="url(#shard-c)" d="M0 230L150 265L230 400H0z" />
      <path fill="url(#shard-d)" d="M320 210V400H230L176 306z" />
    </svg>
  )
}

function About({ profile }: { profile: Profile }) {
  const facts = ([[MapPin, profile.location], [Clock, profile.available]] as const).filter(([, text]) => text)
  return (
    <section id="about" className="wrap py-24">
      <Heading>About</Heading>
      <div className="rise mx-auto grid max-w-5xl items-center gap-x-14 gap-y-8 md:grid-cols-[minmax(0,17rem)_1fr]">
        <div className="mx-auto w-full max-w-64 md:max-w-none">
          {profile.photo ? <img src={profile.photo} alt="" className="aspect-4/5 w-full rounded-2xl object-cover" /> : <Shards />}
        </div>
        <div className="grid gap-5 text-lg">
          {profile.about.split(/\n{2,}/).map((para) => <p key={para}>{para}</p>)}
          {facts.map(([Icon, text]) => <p key={text} className="flex items-center gap-3 text-second"><Icon aria-hidden size={20} className="shrink-0" />{text}</p>)}
        </div>
      </div>
    </section>
  )
}

function JobCard({ job }: { job: Job }) {
  const points = job.points.split('\n').map((p) => p.trim()).filter(Boolean)
  return (
    <article className="flex w-[min(100%,34rem)] shrink-0 snap-center flex-col rounded-3xl bg-linear-to-tr from-white to-[#f6dcea] p-7 shadow-card md:p-10">
      {job.logo
        ? <img src={job.logo} alt="" className="mx-auto size-24 rounded-full bg-white object-contain" />
        : <span aria-hidden className="mx-auto grid size-24 place-items-center rounded-full bg-white font-display text-4xl font-extrabold text-second">{(job.company || job.role)[0]?.toUpperCase()}</span>}
      <h3 className="mt-5 text-2xl font-semibold text-slate">{job.role}</h3>
      {job.company && <p className="text-lg font-bold text-second">{job.company}</p>}
      <TechRow names={job.tech.split(',').map((t) => t.trim()).filter(Boolean)} className="mt-4" />
      {job.period && <p className="mt-4 text-quiet">{job.period}</p>}
      {points.length > 0 && <ul className="mt-4 grid list-disc gap-2 pl-5 marker:text-second">{points.map((p) => <li key={p}>{p}</li>)}</ul>}
    </article>
  )
}

function Slide({ p, n }: { p: Summary; n: number }) {
  return (
    <article className="flex w-full shrink-0 snap-center flex-col items-center px-[clamp(18px,6vw,112px)] pt-4 pb-6 text-center">
      {p.cover && <img src={p.cover} alt={p.coverAlt} className="aspect-16/10 w-[min(100%,67vh)] rounded-2xl bg-white object-cover object-left-top shadow-[0_18px_50px_rgb(38_49_59/0.3)]" />}
      <h3 className="title-lg mt-9"><span className="underline decoration-second/50 decoration-4 underline-offset-8">Project {n}:</span> {p.name}</h3>
      <TechRow names={p.tech} max={9} className="mt-6 justify-center" />
      <p className="mt-6 max-w-[62ch] text-lg">{p.tagline}</p>
      <Link to={`/projects/${p.slug}`} className="btn mt-6 bg-brand text-white"><Rocket aria-hidden size={18} />Learn more<span className="sr-only"> about {p.name}</span></Link>
    </article>
  )
}

function ProjectCard({ p }: { p: Summary }) {
  const Icon = iconFor(p.category)
  return (
    <article data-accent={p.accent} className="card rise group relative flex flex-col items-center px-7 py-11 text-center transition-shadow hover:shadow-[0_12px_50px_rgb(69_80_91/0.24)]">
      <span className="grid size-24 place-items-center rounded-[58%_42%_38%_62%/48%_60%_40%_52%] bg-soft transition-[border-radius,background-color] duration-500 group-hover:rounded-[42%_58%_62%_38%/58%_42%_58%_42%] group-hover:bg-field group-hover:text-on">
        <Icon aria-hidden size={36} className="text-field group-hover:text-on" />
      </span>
      <h3 className="mt-5 max-w-full text-[1.4rem] font-bold break-words text-slate">
        {/* The whole card is clickable, with one link for keyboards and screen readers. */}
        <Link to={`/projects/${p.slug}`} className="after:absolute after:inset-0 after:z-10 after:rounded-2xl">{p.name}</Link>
      </h3>
      <p className="mt-1 text-sm text-quiet">{[p.category, STATUS[p.status]].filter(Boolean).join(', ')}</p>
      <p className="mt-4">{p.tagline}</p>
      <TechRow names={p.tech} max={5} className="mt-5 justify-center" />
      <span aria-hidden className="mt-auto flex items-center gap-2 pt-6 text-brand group-hover:underline"><Rocket size={18} className="text-field" />Learn more</span>
    </article>
  )
}

export function Home() {
  const profile = useProfile()
  const projects = useApi<Summary[]>('/projects')
  const toolbox = useApi<ToolboxItem[]>('/toolbox')
  const [query, setQuery] = useState('')
  const [tool, setTool] = useState('')
  useTitle([profile.name, profile.headline].filter(Boolean).join(' · '))
  useScrollToHash(!!projects.data && !!toolbox.data)

  const all = projects.data ?? []
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const filtering = tool !== '' || words.length > 0
  const featured = all.filter((p) => p.featured)
  // Featured projects have the slides, so the cards repeat them only in search results.
  const shown = filtering
    ? all.filter((p) => {
        const text = [p.name, p.tagline, p.category, ...p.tech].join(' ').toLowerCase()
        return (!tool || p.tech.includes(tool)) && words.every((w) => text.includes(w))
      })
    : all.filter((p) => !p.featured)
  const paged = usePage(shown, PAGE_SIZE)
  // Filtering hides the slides, so scroll only after the page has its new height.
  const filter = (nextTool: string, nextQuery: string) => { setTool(nextTool); setQuery(nextQuery); paged.first() }

  if (projects.error) return <Failed error={projects.error.message} retry={projects.reload} />
  if (!projects.data) return <Loading />

  const skills = toolbox.data ?? []
  const sections = [
    { id: 'about', label: 'About', icon: User, show: true },
    { id: 'experience', label: 'Experience', icon: BriefcaseBusiness, show: profile.experience.length > 0 },
    { id: 'skills', label: 'Skills', icon: Code, show: skills.length > 0 },
    { id: 'projects', label: 'Projects', icon: FolderOpen, show: true },
    { id: 'certificates', label: 'Certificates', icon: Award, show: profile.certificates.length > 0 },
    { id: 'contact', label: 'Contact', icon: Mail, show: true },
  ].filter((s) => s.show)

  return (
    <div data-snap>
      <SideNav items={[{ id: 'home', label: 'Home', icon: House }, ...sections]} />
      <Hero profile={profile} sections={sections} />
      <About profile={profile} />

      {profile.experience.length > 0 && (
        <section id="experience" className="py-24">
          <Heading>Experience</Heading>
          <div className="wrap">
            {/* Auto margins centre a short row without cutting off the start of a long one. */}
            <Slider label="Experience" className="gap-6 px-3 pt-2 pb-10 *:first:ml-auto *:last:mr-auto">{profile.experience.map((job, i) => <JobCard key={i} job={job} />)}</Slider>
          </div>
        </section>
      )}

      {skills.length > 0 && (
        <section id="skills" className="wrap py-24">
          <Heading note="Select a skill to see the projects that use it">Skills</Heading>
          <ul className="rise mx-auto flex max-w-4xl flex-wrap justify-center gap-x-3 gap-y-7 sm:gap-x-6">
            {skills.map((t) => {
              const count = t.projects.length === 1 ? '1 project' : `${t.projects.length} projects`
              return (
                <li key={t.name} className="w-24">
                  <button type="button" aria-pressed={tool === t.name} className="group flex w-full flex-col items-center gap-2"
                    onClick={() => { flushSync(() => filter(t.name, '')); document.getElementById('all-projects')?.scrollIntoView() }}>
                    <span className="relative grid size-20 place-items-center overflow-hidden rounded-full border-2 border-second bg-white group-aria-pressed:border-4 group-aria-pressed:border-brand">
                      <TechLogo name={t.name} size={40} />
                      <span aria-hidden className="absolute inset-0 grid place-items-center bg-white/92 text-sm leading-tight font-bold text-second opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{count}</span>
                    </span>
                    <span className="text-sm leading-tight">{t.name}</span>
                    <span className="sr-only">, {count}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section id="projects" className="overflow-x-clip py-24">
        <Heading>Projects</Heading>
        {!filtering && featured.length > 0 && (
          <div className="relative isolate pb-10">
            <div aria-hidden className="absolute inset-x-0 top-[22%] bottom-[8%] -z-10 -skew-y-6 bg-second/15" />
            <Slider label="Featured projects">{featured.map((p, i) => <Slide key={p.id} p={p} n={i + 1} />)}</Slider>
          </div>
        )}
        <div id="all-projects" className="wrap scroll-mt-20 pt-6">
          {(filtering || shown.length > 0) && (
            <div className="mb-9 flex flex-wrap items-center justify-center gap-3">
              <label className="relative w-full sm:w-96">
                <span className="sr-only">Search projects</span>
                <Search aria-hidden size={18} className="absolute top-4 left-4 text-quiet" />
                <input type="search" value={query} onChange={(e) => filter(tool, e.target.value)} placeholder="Search by name or tool" className="field pl-11" />
              </label>
              {tool && <button type="button" onClick={() => filter('', query)} className="btn bg-second text-white" aria-label={`Stop filtering by ${tool}`}>{tool}<X aria-hidden size={17} /></button>}
            </div>
          )}
          <p role="status" className="sr-only">{filtering && `${shown.length} projects found`}{paged.pages > 1 && `, page ${paged.page} of ${paged.pages}`}</p>
          <div className="flex flex-wrap justify-center gap-7 *:w-full *:md:w-[calc(50%-0.875rem)] *:xl:w-[calc((100%-3.5rem)/3)]">
            {paged.items.map((p) => <ProjectCard key={p.id} p={p} />)}
          </div>
          {paged.pages > 1 && <div className="pt-12"><Pager {...paged} label="Project pages" hash="all-projects" /></div>}
          {(all.length === 0 || (filtering && shown.length === 0)) && (
            <div className="grid justify-items-center gap-5 py-10 text-center">
              <p className="title-md">{all.length ? 'No project matches that' : 'The first project is on its way'}</p>
              {all.length > 0 && <button type="button" className="btn bg-brand text-white" onClick={() => filter('', '')}>Show all projects</button>}
            </div>
          )}
        </div>
      </section>

      {profile.certificates.length > 0 && (
        <section id="certificates" className="bg-mist py-24">
          <Heading>Certificates</Heading>
          <ul className="wrap flex flex-wrap justify-center gap-7 *:w-full *:sm:w-[calc(50%-0.875rem)] *:xl:w-[calc((100%-3.5rem)/3)]">
            {profile.certificates.map((c, i) => (
              <li key={i} className="card rise relative overflow-clip">
                {c.image
                  ? <img src={c.image} alt="" loading="lazy" className="aspect-4/3 w-full border-b border-line bg-white object-cover object-top" />
                  : <span className="grid aspect-4/3 place-items-center bg-soft text-brand"><Award aria-hidden size={64} strokeWidth={1.25} /></span>}
                <div className="p-6 text-center">
                  <h3 className="title-md text-slate">{c.url ? <a href={c.url} target="_blank" rel="noreferrer" className="after:absolute after:inset-0 hover:text-brand">{c.title}</a> : c.title}</h3>
                  <p className="mt-1 text-quiet">{[c.issuer, c.date].filter(Boolean).join(', ')}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Contact />
    </div>
  )
}
