import { type FormEvent, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router'
import { api, message, useApi, useTitle } from '../api'
import { Pager, usePage } from '../components/Pager'
import { Failed, Loading } from '../components/States'
import { type Message, STATUS, type Summary } from '../types'
import { ProfileEditor } from './ProfileEditor'
import { ProjectEditor } from './ProjectEditor'

const PAGE_SIZE = 10

export default function Admin() {
  const me = useApi('/admin/me')
  useTitle('Portfolio editor')
  if (me.error?.status === 401) return <SignIn done={me.reload} />
  if (me.error) return <Failed error={me.error.message} retry={me.reload} />
  if (!me.data) return <Loading />
  const tab = 'flex min-h-11 items-center px-2 font-semibold underline-offset-8 hover:underline aria-[current=page]:underline'
  return (
    <>
      <header className="bg-ink text-white">
        <div className="wrap flex min-h-16 flex-wrap items-center gap-x-5">
          <NavLink to="/admin" end className={tab}>Projects</NavLink>
          <NavLink to="/admin/profile" className={tab}>Profile</NavLink>
          <NavLink to="/admin/messages" className={tab}>Messages</NavLink>
          <span className="grow" />
          <Link to="/" className={tab}>View site</Link>
          <button className={tab} onClick={() => api('/admin/logout', 'POST').then(me.reload)}>Sign out</button>
        </div>
      </header>
      <main className="wrap py-10">
        <Routes>
          <Route index element={<Projects />} />
          <Route path="projects/new" element={<ProjectEditor key="new" />} />
          <Route path="projects/:id" element={<ProjectEditor />} />
          <Route path="profile" element={<ProfileEditor />} />
          <Route path="messages" element={<Messages />} />
          <Route path="*" element={<p>This editor page doesn't exist.</p>} />
        </Routes>
      </main>
    </>
  )
}

function SignIn({ done }: { done: () => void }) {
  const [error, setError] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    try {
      await api('/admin/login', 'POST', Object.fromEntries(new FormData(e.currentTarget)))
      done()
    } catch (err) {
      setError(message(err))
    }
  }
  return (
    <main className="grid min-h-dvh place-items-center bg-linear-to-br from-[#38a0f8] to-[#2f55dc] p-4">
      <form onSubmit={submit} className="card grid w-full max-w-md gap-5 p-7">
        <h1 className="title-lg">Portfolio editor</h1>
        <input type="hidden" name="username" value="admin" autoComplete="username" />
        <label className="font-semibold">Password<input className="field mt-1" type="password" name="password" autoComplete="current-password" required autoFocus /></label>
        {error && <p role="alert" className="rounded-lg bg-[#fdecea] px-4 py-3 font-semibold text-[#9c1c14]">{error}</p>}
        <button className="btn bg-cobalt text-white">Sign in</button>
        <Link to="/" className="justify-self-start underline underline-offset-4">Back to the site</Link>
      </form>
    </main>
  )
}

function Projects() {
  const { data, error, reload } = useApi<Summary[]>('/admin/projects')
  const paged = usePage(data ?? [], PAGE_SIZE)
  if (error) return <Failed error={error.message} retry={reload} />
  if (!data) return <Loading />
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="title-lg">Projects</h1>
        <Link to="/admin/projects/new" className="btn bg-cobalt text-white">Add project</Link>
      </div>
      {data.length === 0 && <p className="mt-8">No projects yet. Add the first one; it stays a draft until you publish it.</p>}
      <ul className="mt-8 grid gap-3">
        {paged.items.map((p) => (
          <li key={p.id}>
            <Link to={`/admin/projects/${p.id}`} data-accent={p.accent} className="flex items-stretch overflow-hidden rounded-xl border border-line">
              <span className="w-5 shrink-0 bg-field" />
              <span className="flex grow flex-wrap items-center justify-between gap-x-6 gap-y-1 p-4">
                <span><span className="title-md">{p.name}</span><span className="block text-quiet">{p.tagline}</span></span>
                <span className="font-semibold">{p.published ? 'Published' : 'Draft'}{p.featured && ', featured'}, {STATUS[p.status]?.toLowerCase()}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-8"><Pager {...paged} label="Project pages" /></div>
    </>
  )
}

function Messages() {
  const { data, error, reload } = useApi<Message[]>('/admin/messages')
  const paged = usePage(data ?? [], PAGE_SIZE)
  const [failed, setFailed] = useState('')
  useEffect(() => setFailed(''), [data])
  if (error) return <Failed error={error.message} retry={reload} />
  if (!data) return <Loading />
  const run = (job: Promise<unknown>) => job.then(reload, (e) => setFailed(message(e)))
  return (
    <>
      <h1 className="title-lg">Messages</h1>
      {failed && <p role="alert" className="mt-4 font-semibold">{failed}</p>}
      {data.length === 0 && <p className="mt-8">No messages yet. Notes from the contact form appear here.</p>}
      <ul className="mt-8 grid gap-4">
        {paged.items.map((m) => (
          <li key={m.id} className={`rounded-xl border-2 p-5 ${m.read ? 'border-line' : 'border-cobalt bg-soft'}`}>
            <p className="font-bold">{m.name} <a className="font-normal break-all underline" href={`mailto:${m.email}`}>{m.email}</a></p>
            <p className="text-[15px] text-quiet">{new Date(m.createdAt).toLocaleString()}</p>
            {m.subject && <p className="mt-3 font-bold break-words">{m.subject}</p>}
            <p className="mt-3 max-w-[75ch] break-words whitespace-pre-wrap">{m.body}</p>
            <div className="mt-3 flex gap-5 font-semibold">
              <button className="min-h-11 underline underline-offset-4" onClick={() => run(api(`/admin/messages/${m.id}`, 'PATCH', { read: !m.read }))}>{m.read ? 'Mark as unread' : 'Mark as read'}</button>
              <button className="min-h-11 underline underline-offset-4" onClick={() => confirm(`Delete the message from ${m.name}?`) && run(api(`/admin/messages/${m.id}`, 'DELETE'))}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-8"><Pager {...paged} label="Message pages" /></div>
    </>
  )
}
