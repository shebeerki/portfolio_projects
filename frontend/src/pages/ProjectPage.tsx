import { ArrowRight, ArrowUpRight, Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useApi, useTitle } from '../api'
import { Diagram } from '../components/Diagram'
import { Gallery } from '../components/Gallery'
import { useScrollToHash } from '../components/Layout'
import { Failed, Loading, NotFound } from '../components/States'
import { ACCENTS, type Project, STATUS, type Summary } from '../types'

function Section({ id, title, intro, tone = '', children }: { id: string; title: string; intro?: string; tone?: string; children: ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-28 ${tone}`}>
      <div className="wrap py-14 md:py-20">
        <h2 className="title-lg">{title}</h2>
        {intro && <p className="mt-4 max-w-[60ch] text-lg">{intro}</p>}
        <div className="mt-9">{children}</div>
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
  const others = ACCENTS.filter((a) => a !== p.accent)
  const workflow = p.workflows[Math.min(flow, p.workflows.length - 1)]
  const sections = [
    ['overview', 'Overview', p.problem || p.solution || p.description],
    ['workflow', 'How it works', p.workflows.length],
    ['screens', 'Screens', p.screenshots.length],
    ['use-cases', 'Use cases', p.useCases.length],
    ['stack', 'Tech stack', p.tech.length],
    ['decisions', 'Decisions', p.decisions.length],
    ['challenges', 'Challenges', p.challenges.length],
    ['next', 'What’s next', p.limitations.length + p.roadmap.length],
  ].filter(([, , has]) => has) as [string, string, unknown][]
  const has = (id: string) => sections.some(([s]) => s === id)

  return (
    <article data-accent={p.accent}>
      <header className="overflow-hidden bg-field text-on">
        <div className="wrap grid gap-x-12 gap-y-10 pt-12 md:pt-16 lg:grid-cols-[1.05fr_1fr]">
          <div className="pb-2 lg:pb-16">
            <p className="font-semibold">{p.category}</p>
            <h1 className="title-xl mt-3 lg:text-[clamp(3rem,6.2vw,5.75rem)]">{p.name}</h1>
            <p className="mt-6 max-w-[44ch] text-xl leading-snug md:text-2xl md:leading-snug">{p.tagline}</p>
            {(p.liveUrl || p.repoUrl) && (
              <div className="mt-7 flex flex-wrap gap-3">
                {p.liveUrl && <a className="btn bg-ink text-white" href={p.liveUrl} target="_blank" rel="noreferrer">Open the app <ArrowUpRight aria-hidden size={18} /></a>}
                {p.repoUrl && <a className={`btn ${p.liveUrl ? 'border-2 border-current' : 'bg-ink text-white'}`} href={p.repoUrl} target="_blank" rel="noreferrer">View the code <ArrowUpRight aria-hidden size={18} /></a>}
              </div>
            )}
            <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5">
              {facts.map(([k, v]) => <div key={k}><dt className="text-[15px]">{k}</dt><dd className="font-bold">{v}</dd></div>)}
            </dl>
          </div>
          {cover && <img src={cover.url} alt={cover.alt} className="aspect-[16/11] w-full self-end rounded-t-2xl bg-white object-cover object-left-top shadow-[0_0_0_2px_#1b1230]" />}
        </div>
      </header>

      {sections.length > 1 && (
        <nav aria-label="Sections" className="sticky top-16 z-30 border-b border-line bg-white">
          <ul className="wrap flex gap-6 overflow-x-auto text-[15px] font-semibold whitespace-nowrap">
            {sections.map(([id, label]) => <li key={id}><a href={`#${id}`} className="flex min-h-12 items-center underline-offset-8 hover:underline">{label}</a></li>)}
          </ul>
        </nav>
      )}

      {has('overview') && (
        <Section id="overview" title="Overview">
          <div className="grid max-w-[68ch] gap-4 text-lg"><Paragraphs text={p.description} /></div>
          {(p.problem || p.solution) && (
            <div className="mt-12 grid gap-px overflow-hidden rounded-2xl md:grid-cols-2">
              {p.problem && <div className="bg-soft p-6 md:p-9"><h3 className="title-md">The problem</h3><div className="mt-3 grid gap-3"><Paragraphs text={p.problem} /></div></div>}
              {p.solution && <div className="bg-field p-6 text-on md:p-9"><h3 className="title-md">What I built</h3><div className="mt-3 grid gap-3"><Paragraphs text={p.solution} /></div></div>}
            </div>
          )}
          {p.highlights.length > 0 && (
            <dl className="mt-14 grid grid-cols-2 gap-x-8 gap-y-10 md:grid-flow-col md:auto-cols-fr md:grid-cols-none">
              {p.highlights.map((h) => (
                <div key={h.label} className="flex flex-col-reverse justify-end">
                  <dt className="mt-1 max-w-[24ch] leading-snug">{h.label}</dt>
                  <dd className="font-display text-[clamp(2.75rem,6vw,5rem)] leading-none font-black [font-stretch:125%]">{h.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {p.features.length > 0 && (
            <div className="mt-16 grid gap-x-10 gap-y-8 border-t-2 border-ink pt-8 sm:grid-cols-2 lg:grid-cols-3">
              {p.features.map((f) => <div key={f.title}><h3 className="title-md">{f.title}</h3><p className="mt-2">{f.description}</p></div>)}
            </div>
          )}
        </Section>
      )}

      {workflow && (
        <Section id="workflow" title="How it works" intro="Select a step to see what happens there, or press play to walk through it." tone="bg-soft">
          {p.workflows.length > 1 && (
            <div role="group" aria-label="Choose a workflow" className="mb-6 flex flex-wrap gap-2">
              {p.workflows.map((w, i) => (
                <button key={w.title} aria-pressed={w === workflow} onClick={() => setFlow(i)} className="btn min-h-11 border-2 border-ink aria-pressed:bg-ink aria-pressed:text-white">{w.title}</button>
              ))}
            </div>
          )}
          {p.workflows.length === 1 && <h3 className="title-md mb-2">{workflow.title}</h3>}
          {workflow.description && <p className="mb-7">{workflow.description}</p>}
          <Diagram key={workflow.title} workflow={workflow} />
        </Section>
      )}

      {has('screens') && <Section id="screens" title="Screens" tone="bg-ink text-white"><Gallery shots={p.screenshots} /></Section>}

      {has('use-cases') && (
        <section id="use-cases" className="scroll-mt-28">
          <div className="wrap pt-14 pb-9 md:pt-20"><h2 className="title-lg">Who it helps</h2></div>
          <div className={`grid sm:grid-cols-2 ${p.useCases.length % 3 === 0 ? 'lg:grid-cols-3' : p.useCases.length % 4 === 0 ? 'lg:grid-cols-4' : ''}`}>
            {p.useCases.map((u, i) => (
              <div key={u.title} data-accent={others[i % others.length]} className="flex flex-col bg-field px-[clamp(16px,4vw,36px)] py-10 text-on sm:last:odd:col-span-2 lg:last:odd:col-span-1">
                <p className="font-semibold">{u.actor}</p>
                <h3 className="title-lg mt-3 text-[clamp(1.6rem,2.3vw,2.2rem)]">{u.title}</h3>
                <p className="mt-5">{u.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {has('stack') && (
        <Section id="stack" title="Tech stack, and what each part does">
          <div className="grid gap-10">
            {groups.map(([category, items]) => (
              <div key={category} className="grid gap-x-10 gap-y-3 border-t-2 border-ink pt-4 md:grid-cols-[180px_1fr]">
                <h3 className="font-sans font-semibold">{category}</h3>
                <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
                  {items?.map((t) => <div key={t.name}><dt className="title-md">{t.name}</dt><dd className="mt-1">{t.purpose}</dd></div>)}
                </dl>
              </div>
            ))}
          </div>
        </Section>
      )}

      {has('decisions') && (
        <Section id="decisions" title="Technical decisions" intro="What I chose, what I turned down, and what each choice costs." tone="bg-soft">
          <div className="border-b-2 border-ink">
            {p.decisions.map((d, i) => (
              <details key={d.title} open={i === 0} className="group border-t-2 border-ink">
                <summary className="flex list-none items-center justify-between gap-6 py-5 [&::-webkit-details-marker]:hidden">
                  <h3 className="title-md">{d.title}</h3>
                  <Plus aria-hidden className="shrink-0 transition-transform group-open:rotate-45" />
                </summary>
                <dl className="grid gap-x-10 gap-y-6 pb-9 md:grid-cols-2">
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
          <div className="grid gap-12">
            {p.challenges.map((c) => (
              <div key={c.title} className="grid gap-x-10 gap-y-4 md:grid-cols-3">
                <h3 className="title-md">{c.title}</h3>
                <div><p className="font-bold">What went wrong</p><p className="mt-1">{c.problem}</p></div>
                <div><p className="font-bold">How I solved it</p><p className="mt-1">{c.solution}</p></div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {has('next') && (
        <Section id="next" title="Known limits and what’s next" tone="border-t border-line">
          <div className="grid gap-10 md:grid-cols-2">
            {([['Known limits', p.limitations], ['Planned', p.roadmap]] as const).map(([title, items]) => items.length > 0 && (
              <div key={title}><h3 className="title-md">{title}</h3><ul className="mt-3 grid list-disc gap-2 pl-5">{items.map((t) => <li key={t}>{t}</li>)}</ul></div>
            ))}
          </div>
        </Section>
      )}

      {next && (
        <Link to={`/projects/${next.slug}`} data-accent={next.accent} className="group block bg-field text-on">
          <div className="wrap flex flex-wrap items-center justify-between gap-6 py-14 md:py-20">
            <div><p className="font-semibold">Next project</p><p className="title-xl mt-2">{next.name}</p></div>
            <ArrowRight aria-hidden size={64} className="transition-transform group-hover:translate-x-3" />
          </div>
        </Link>
      )}
    </article>
  )
}
