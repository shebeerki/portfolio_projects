import { ArrowRight, ArrowUpRight, Eye, House, Layers, type LucideIcon, Images, Milestone, Mountain, Plus, Scale, Users, Workflow } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useApi, useTitle } from '../api'
import { Diagram } from '../components/Diagram'
import { Gallery } from '../components/Gallery'
import { Heading } from '../components/Heading'
import { TechLogo, TechRow } from '../components/Icons'
import { useScrollToHash } from '../components/Layout'
import { type NavItem, SideNav } from '../components/SideNav'
import { Failed, Loading, NotFound } from '../components/States'
import { ACCENTS, type Project, STATUS, type Summary } from '../types'

function Section({ id, title, intro, tone = '', children }: { id: string; title: string; intro?: string; tone?: string; children: ReactNode }) {
  return (
    <section id={id} className={tone}>
      <div className="wrap pt-24 pb-20">
        <Heading note={intro}>{title}</Heading>
        <div className="rise">{children}</div>
      </div>
    </section>
  )
}

const Paragraphs = ({ text }: { text: string }) => <>{text.split(/\n{2,}/).map((t) => <p key={t}>{t}</p>)}</>

export function ProjectPage() {
  const { slug = '' } = useParams()
  const { data: p, error, reload } = useApi<Project>(`/projects/${encodeURIComponent(slug)}`)
  const all = useApi<Summary[]>('/projects')
  useTitle(p ? `${p.name} · case study` : error?.status === 404 ? 'Project not found' : undefined)
  useScrollToHash(!!p)
  if (error) return error.status === 404 ? <NotFound /> : <Failed error={error.message} retry={reload} />
  if (!p) return <Loading />
  const list = all.data ?? []
  const next = list.length > 1 ? list[(list.findIndex((x) => x.slug === p.slug) + 1) % list.length] : undefined
  return <CaseStudy key={p.slug} p={p} next={next} />
}

export function CaseStudy({ p, next }: { p: Project; next?: Summary }) {
  const [flow, setFlow] = useState(0)
  const cover = p.screenshots.find((s) => s.device !== 'phone') ?? p.screenshots[0]
  const facts = [['Role', p.role], ['Team', p.team], ['When', p.timeline], ['Status', STATUS[p.status]]].filter(([, v]) => v)
  const groups = Object.entries(Object.groupBy(p.tech, (t) => t.category))
  const workflow = p.workflows[Math.min(flow, p.workflows.length - 1)]
  const sections = ([
    ['overview', 'Overview', Eye, p.problem || p.solution || p.description],
    ['workflow', 'How it works', Workflow, p.workflows.length],
    ['screens', 'Screens', Images, p.screenshots.length],
    ['use-cases', 'Use cases', Users, p.useCases.length],
    ['stack', 'Tech stack', Layers, p.tech.length],
    ['decisions', 'Decisions', Scale, p.decisions.length],
    ['challenges', 'Challenges', Mountain, p.challenges.length],
    ['next', 'What’s next', Milestone, p.limitations.length + p.roadmap.length],
  ] as [string, string, LucideIcon, unknown][]).filter(([, , , has]) => has).map(([id, label, icon]): NavItem => ({ id, label, icon }))
  const has = (id: string) => sections.some((s) => s.id === id)

  return (
    <article data-accent={p.accent}>
      <SideNav items={[{ id: 'home', label: 'Home', icon: House, to: '/' }, ...sections]} />
      <header className="relative isolate overflow-clip">
        <div aria-hidden className="absolute inset-x-0 top-[30%] bottom-[12%] -z-10 -skew-y-6 bg-second/15" />
        <div className="wrap grid items-center gap-x-14 gap-y-10 pt-28 pb-20 lg:min-h-[88vh] xl:grid-cols-[1fr_1.05fr]">
          <div>
            <p className="spaced text-slate">{p.category}</p>
            <h1 className="title-xl mt-2 text-slate">{p.name}</h1>
            <p className="mt-5 max-w-[48ch] text-xl leading-relaxed">{p.tagline}</p>
            <TechRow names={p.tech.map((t) => t.name)} max={9} className="mt-6" />
            {(p.liveUrl || p.repoUrl) && (
              <div className="mt-7 flex flex-wrap gap-3">
                {p.liveUrl && <a className="btn bg-brand text-white" href={p.liveUrl} target="_blank" rel="noreferrer">Open the app <ArrowUpRight aria-hidden size={18} /></a>}
                {p.repoUrl && <a className={`btn ${p.liveUrl ? 'border border-second bg-white text-second' : 'bg-brand text-white'}`} href={p.repoUrl} target="_blank" rel="noreferrer">View the code <ArrowUpRight aria-hidden size={18} /></a>}
              </div>
            )}
            <dl className="mt-9 grid grid-cols-2 gap-x-6 gap-y-4">
              {facts.map(([k, v]) => <div key={k}><dt className="text-sm">{k}</dt><dd className="font-bold">{v}</dd></div>)}
            </dl>
          </div>
          {cover && <img src={cover.url} alt={cover.alt} className="aspect-16/10 w-full rounded-2xl bg-white object-cover object-left-top shadow-[0_18px_50px_rgb(38_49_59/0.3)]" />}
        </div>
      </header>

      {has('overview') && (
        <Section id="overview" title="Overview">
          <div className="mx-auto grid max-w-[68ch] gap-4 text-lg"><Paragraphs text={p.description} /></div>
          {(p.problem || p.solution) && (
            <div className="mt-12 grid gap-7 md:grid-cols-2">
              {p.problem && <div className="card border-t-4 border-line p-6 md:p-9"><h3 className="title-md">The problem</h3><div className="mt-3 grid gap-3"><Paragraphs text={p.problem} /></div></div>}
              {p.solution && <div className="card border-t-4 border-field p-6 md:p-9"><h3 className="title-md">What I built</h3><div className="mt-3 grid gap-3"><Paragraphs text={p.solution} /></div></div>}
            </div>
          )}
          {p.highlights.length > 0 && (
            <dl className="mt-14 grid grid-cols-2 gap-x-8 gap-y-10 md:grid-flow-col md:auto-cols-fr md:grid-cols-none">
              {p.highlights.map((h) => (
                <div key={h.label} className="flex flex-col-reverse justify-end text-center">
                  <dt className="mx-auto mt-2 max-w-[24ch] leading-snug">{h.label}</dt>
                  <dd className="font-display text-[clamp(2.5rem,4.5vw,3.75rem)] leading-none font-extrabold text-brand lining-nums">{h.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {p.features.length > 0 && (
            <div className="mt-16 grid gap-x-10 gap-y-8 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-3">
              {p.features.map((f) => <div key={f.title}><h3 className="title-md">{f.title}</h3><p className="mt-2">{f.description}</p></div>)}
            </div>
          )}
        </Section>
      )}

      {workflow && (
        <Section id="workflow" title="How it works" intro="Select a step to see what happens there, or press play to walk through it." tone="bg-mist">
          {p.workflows.length > 1 && (
            <div role="group" aria-label="Choose a workflow" className="mb-6 flex flex-wrap justify-center gap-2">
              {p.workflows.map((w, i) => (
                <button key={w.title} aria-pressed={w === workflow} onClick={() => setFlow(i)} className="btn min-h-11 rounded-full border border-second bg-white aria-pressed:bg-second aria-pressed:text-white">{w.title}</button>
              ))}
            </div>
          )}
          {p.workflows.length === 1 && <h3 className="title-md mb-2 text-center">{workflow.title}</h3>}
          {workflow.description && <p className="mb-9 text-center">{workflow.description}</p>}
          <Diagram key={workflow.title} workflow={workflow} />
        </Section>
      )}

      {has('screens') && <Section id="screens" title="Screens"><Gallery shots={p.screenshots} /></Section>}

      {has('use-cases') && (
        <Section id="use-cases" title="Who it helps" tone="bg-mist">
          <div className="flex flex-wrap justify-center gap-7">
            {p.useCases.map((u, i) => (
              <div key={u.title} data-accent={ACCENTS[i % ACCENTS.length]} className={`card flex w-full flex-col items-center px-7 py-10 text-center md:w-[calc(50%-0.875rem)] ${p.useCases.length === 4 ? '' : 'xl:w-[calc((100%-3.5rem)/3)]'}`}>
                <span className="grid size-20 place-items-center rounded-[58%_42%_38%_62%/48%_60%_40%_52%] bg-soft text-field"><Users aria-hidden size={30} /></span>
                <h3 className="title-md mt-5 text-slate">{u.title}</h3>
                <p className="mt-1 text-sm text-quiet">{u.actor}</p>
                <p className="mt-4">{u.description}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {has('stack') && (
        <Section id="stack" title="Tech stack, and what each part does">
          <div className="grid gap-10">
            {groups.map(([category, items]) => (
              <div key={category} className="grid gap-x-10 gap-y-3 border-t border-line pt-6 md:grid-cols-[180px_1fr]">
                <h3 className="title-md text-second">{category}</h3>
                <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
                  {items?.map((t) => (
                    <div key={t.name} className="grid grid-cols-[3.5rem_1fr] grid-rows-[auto_1fr] gap-x-4">
                      <span className="row-span-2 grid size-14 place-items-center rounded-full border-2 border-second bg-white"><TechLogo name={t.name} size={26} /></span>
                      <dt className="title-md">{t.name}</dt><dd className="col-start-2">{t.purpose}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </Section>
      )}

      {has('decisions') && (
        <Section id="decisions" title="Technical decisions" intro="What I chose, what I turned down, and what each choice costs." tone="bg-mist">
          <div className="mx-auto grid max-w-5xl gap-4">
            {p.decisions.map((d, i) => (
              <details key={d.title} open={i === 0} className="card group px-6">
                <summary className="flex list-none items-center justify-between gap-6 py-5 [&::-webkit-details-marker]:hidden">
                  <h3 className="title-md">{d.title}</h3>
                  <Plus aria-hidden className="shrink-0 text-brand transition-transform group-open:rotate-45" />
                </summary>
                <dl className="grid gap-x-10 gap-y-6 pb-7 md:grid-cols-2">
                  {[['Why it came up', d.context], ['What I chose', d.choice], ['What I turned down', d.alternatives], ['What it costs', d.tradeoff]].map(([k, v]) => v && (
                    <div key={k}><dt className="font-bold">{k}</dt><dd className="mt-1 max-w-[62ch]">{v}</dd></div>
                  ))}
                </dl>
              </details>
            ))}
          </div>
        </Section>
      )}

      {has('challenges') && (
        <Section id="challenges" title="Hard parts">
          <div className="grid gap-7">
            {p.challenges.map((c) => (
              <div key={c.title} className="card grid gap-x-10 gap-y-4 p-7 md:grid-cols-3">
                <h3 className="title-md">{c.title}</h3>
                <div><p className="font-bold">What went wrong</p><p className="mt-1">{c.problem}</p></div>
                <div><p className="font-bold">How I solved it</p><p className="mt-1">{c.solution}</p></div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {has('next') && (
        <Section id="next" title="Known limits and what’s next" tone="bg-mist">
          <div className="grid gap-10 md:grid-cols-2">
            {([['Known limits', p.limitations], ['Planned', p.roadmap]] as const).map(([title, items]) => items.length > 0 && (
              <div key={title}><h3 className="title-md">{title}</h3><ul className="mt-3 grid list-disc gap-2 pl-5">{items.map((t) => <li key={t}>{t}</li>)}</ul></div>
            ))}
          </div>
        </Section>
      )}

      {next && (
        <Link to={`/projects/${next.slug}`} className="group block bg-linear-to-br from-brand to-second text-white">
          <div className="wrap flex flex-wrap items-center justify-between gap-6 py-14">
            <div><p className="spaced">Next project</p><p className="title-xl mt-2">{next.name}</p></div>
            <ArrowRight aria-hidden size={56} className="transition-transform group-hover:translate-x-3" />
          </div>
        </Link>
      )}
    </article>
  )
}
