import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, message, useApi } from '../api'
import { Diagram, KINDS } from '../components/Diagram'
import { Failed, Loading } from '../components/States'
import { ACCENTS, type Edge, type Node, type Project, STATUS } from '../types'
import { Field, type FieldSpec, Panel, Repeater, SaveBar } from './fields'

const EMPTY: Project = {
  id: 0, slug: '', name: '', tagline: '', category: '', status: 'in-progress', accent: 'cobalt', role: '', team: '',
  timeline: '', repoUrl: '', liveUrl: '', description: '', problem: '', solution: '', limitations: [], roadmap: [],
  featured: false, published: false, sortOrder: 10, tech: [], highlights: [], features: [], useCases: [],
  screenshots: [], decisions: [], challenges: [], workflows: [],
}

const BASICS: FieldSpec<Project>[] = [
  { key: 'name', label: 'Name' },
  { key: 'slug', label: 'Address', hint: 'The end of the page link. Leave it empty to make one from the name.' },
  { key: 'tagline', label: 'One-sentence summary', wide: true },
  { key: 'category', label: 'Category', hint: 'For example: AI product, web app, developer tool.' },
  { key: 'status', label: 'Status', type: 'select', options: Object.entries(STATUS) },
  { key: 'role', label: 'Your role' },
  { key: 'team', label: 'Team' },
  { key: 'timeline', label: 'When', hint: 'For example: March to June 2026.' },
  { key: 'accent', label: 'Colour', type: 'select', options: ACCENTS },
  { key: 'repoUrl', label: 'Code link' },
  { key: 'liveUrl', label: 'Live link' },
  { key: 'sortOrder', label: 'Position in the list', type: 'number', hint: 'Lower numbers come first.' },
]
const STORY: FieldSpec<Project>[] = [
  { key: 'description', label: 'Description', type: 'area', hint: 'Leave an empty line between paragraphs.' },
  { key: 'problem', label: 'The problem', type: 'area' },
  { key: 'solution', label: 'What you built', type: 'area' },
]
const CATEGORIES = ['AI', 'Backend', 'Data', 'Frontend', 'Infrastructure', 'Tools', 'Other']

export function ProjectEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, error, reload } = useApi<Project>(id ? `/admin/projects/${id}` : null)
  const [saved, setSaved] = useState<Project | undefined>(id ? undefined : EMPTY)
  const [p, setP] = useState(saved)
  const [failed, setFailed] = useState('')
  useEffect(() => { if (data) { setSaved(data); setP(data) } }, [data])
  if (error) return <Failed error={error.message} retry={reload} />
  if (!p) return <Loading />

  const part = <K extends keyof Project>(key: K) => ({ items: p[key], set: (v: Project[K]) => setP({ ...p, [key]: v }) })
  const lines = (key: 'limitations' | 'roadmap', label: string) => (
    <label className="font-semibold">{label}
      <textarea className="field mt-1 font-normal" rows={4} value={p[key].join('\n')} onChange={(e) => setP({ ...p, [key]: e.target.value.split('\n') })} />
    </label>
  )

  async function save() {
    const clean = (list: string[]) => list.map((s) => s.trim()).filter(Boolean)
    const body = { ...p!, limitations: clean(p!.limitations), roadmap: clean(p!.roadmap) }
    const res = await api<{ id: number; slug: string }>(p!.id ? `/admin/projects/${p!.id}` : '/admin/projects', p!.id ? 'PUT' : 'POST', body)
    const next = { ...body, ...res }
    setSaved(next)
    setP(next)
    if (!p!.id) navigate(`/admin/projects/${res.id}`, { replace: true })
  }
  async function remove() {
    if (!confirm(`Delete ${p!.name} and everything in its case study? This can't be undone.`)) return
    try {
      await api(`/admin/projects/${p!.id}`, 'DELETE')
      navigate('/admin')
    } catch (e) {
      setFailed(message(e))
    }
  }

  return (
    <>
      <h1 className="title-lg mb-8">{p.name || 'New project'}</h1>
      <Panel title="Basics">
        <div className="grid gap-4 sm:grid-cols-2">{BASICS.map((f) => <Field key={f.key} spec={f} value={p} set={setP} />)}</div>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-2 font-semibold">
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-cobalt" checked={p.published} onChange={(e) => setP({ ...p, published: e.target.checked })} />Published</label>
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-cobalt" checked={p.featured} onChange={(e) => setP({ ...p, featured: e.target.checked })} />Featured at the top</label>
        </div>
      </Panel>
      <Panel title="Story"><div className="grid gap-4">{STORY.map((f) => <Field key={f.key} spec={f} value={p} set={setP} />)}</div></Panel>
      <Panel title="Key figures" hint="Use numbers you can back up.">
        <Repeater {...part('highlights')} noun="figure" blank={() => ({ value: '', label: '' })} fields={[{ key: 'value', label: 'Value' }, { key: 'label', label: 'What it counts' }]} />
      </Panel>
      <Panel title="Features">
        <Repeater {...part('features')} noun="feature" blank={() => ({ title: '', description: '' })} fields={[{ key: 'title', label: 'Title', wide: true }, { key: 'description', label: 'Description', type: 'area' }]} />
      </Panel>
      <Panel title="Workflow diagrams" hint="Steps sit on a grid: columns run left to right, rows top to bottom, both from 0. Leave a cell empty to let an arrow pass.">
        <Repeater {...part('workflows')} noun="workflow" blank={() => ({ title: '', description: '', nodes: [], edges: [] })}
          fields={[{ key: 'title', label: 'Title', wide: true }, { key: 'description', label: 'Description', type: 'area' }]}>
          {(w, setW) => (
            <div className="mt-6 grid gap-8">
              {w.nodes.length > 0 && <div className="rounded-xl bg-white p-4"><p className="mb-4 font-semibold">Preview</p><Diagram workflow={w} /></div>}
              <Repeater<Node> noun="step" items={w.nodes} set={(nodes) => setW({ ...w, nodes })}
                blank={() => {
                  let n = w.nodes.length + 1
                  while (w.nodes.some((x) => x.id === `s${n}`)) n++
                  return { id: `s${n}`, label: '', detail: '', kind: 'process', col: Math.min(11, Math.max(-1, ...w.nodes.map((x) => x.col)) + 1), row: 0 }
                }}
                fields={[
                  { key: 'label', label: 'Label' },
                  { key: 'kind', label: 'Type', type: 'select', options: Object.entries(KINDS).map(([k, v]) => [k, v.name] as [string, string]) },
                  { key: 'col', label: 'Column', type: 'number' }, { key: 'row', label: 'Row', type: 'number' },
                  { key: 'detail', label: 'What happens here', type: 'area' },
                ]} />
              {w.nodes.length > 1 && (() => {
                const options = w.nodes.map((n) => [n.id, n.label || n.id] as [string, string])
                return <Repeater<Edge> noun="arrow" items={w.edges} set={(edges) => setW({ ...w, edges })}
                  blank={() => ({ from: w.nodes.at(-2)!.id, to: w.nodes.at(-1)!.id, label: '' })}
                  fields={[{ key: 'from', label: 'From', type: 'select', options }, { key: 'to', label: 'To', type: 'select', options }, { key: 'label', label: 'Label (optional)' }]} />
              })()}
            </div>
          )}
        </Repeater>
      </Panel>
      <Panel title="Screenshots" hint="The first desktop image is the cover.">
        <Repeater {...part('screenshots')} noun="screenshot" blank={() => ({ url: '', alt: '', caption: '', device: 'desktop' })}
          fields={[
            { key: 'url', label: 'Image', type: 'image' },
            { key: 'alt', label: 'Description for screen readers', wide: true },
            { key: 'caption', label: 'Caption' },
            { key: 'device', label: 'Device', type: 'select', options: [['desktop', 'Desktop'], ['phone', 'Phone']] },
          ]} />
      </Panel>
      <Panel title="Use cases">
        <Repeater {...part('useCases')} noun="use case" blank={() => ({ title: '', actor: '', description: '' })} fields={[{ key: 'title', label: 'Title' }, { key: 'actor', label: 'Who it is for' }, { key: 'description', label: 'Description', type: 'area' }]} />
      </Panel>
      <Panel title="Tech stack" hint="A technology's category is shared by every project that uses it.">
        <Repeater {...part('tech')} noun="technology" blank={() => ({ name: '', category: 'Backend', purpose: '' })}
          fields={[{ key: 'name', label: 'Name' }, { key: 'category', label: 'Category', type: 'select', options: [...new Set([...CATEGORIES, ...p.tech.map((t) => t.category)])] }, { key: 'purpose', label: 'What it does in this project', wide: true }]} />
      </Panel>
      <Panel title="Technical decisions">
        <Repeater {...part('decisions')} noun="decision" blank={() => ({ title: '', context: '', choice: '', alternatives: '', tradeoff: '' })}
          fields={[
            { key: 'title', label: 'Decision', wide: true }, { key: 'context', label: 'Why it came up', type: 'area' }, { key: 'choice', label: 'What you chose', type: 'area' },
            { key: 'alternatives', label: 'What you turned down', type: 'area' }, { key: 'tradeoff', label: 'What it costs', type: 'area' },
          ]} />
      </Panel>
      <Panel title="Challenges">
        <Repeater {...part('challenges')} noun="challenge" blank={() => ({ title: '', problem: '', solution: '' })} fields={[{ key: 'title', label: 'Title', wide: true }, { key: 'problem', label: 'What went wrong', type: 'area' }, { key: 'solution', label: 'How you solved it', type: 'area' }]} />
      </Panel>
      <Panel title="Limits and plans" hint="One per line."><div className="grid gap-4 sm:grid-cols-2">{lines('limitations', 'Known limits')}{lines('roadmap', 'Planned')}</div></Panel>
      {failed && <p role="alert" className="py-3 font-semibold text-[#b3261e]">{failed}</p>}
      <SaveBar dirty={p !== saved} save={save}>
        {saved?.published && <Link className="font-semibold underline underline-offset-4" to={`/projects/${saved.slug}`}>View page</Link>}
        {p.id > 0 && <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={remove}>Delete project</button>}
      </SaveBar>
    </>
  )
}
