import { Download, Mail, MapPin } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { api, message } from '../api'
import { Heading } from './Heading'
import { SiteLogo } from './Icons'
import { useProfile } from './Layout'

export function Contact() {
  const profile = useProfile()
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    setState('sending')
    setError('')
    try {
      await api('/messages', 'POST', Object.fromEntries(new FormData(form)))
      form.reset()
      setState('sent')
    } catch (err) {
      setError(message(err))
      setState('idle')
    }
  }

  const rows = [
    ...(profile.email ? [{ icon: <Mail aria-hidden size={20} />, label: 'Email', text: profile.email, href: `mailto:${profile.email}` }] : []),
    ...(profile.location ? [{ icon: <MapPin aria-hidden size={20} />, label: 'Location', text: profile.location, href: '' }] : []),
    ...profile.links.map((l) => ({ icon: <SiteLogo url={l.url} size={20} />, label: l.label, text: l.url.replace(/^https?:\/\/(www\.)?|\/$/g, ''), href: l.url })),
  ]
  return (
    <section id="contact" className="wrap py-24">
      <Heading>Contact</Heading>
      <div className="rise mx-auto max-w-3xl">
        <p className="title-lg text-center">Have a role or a project in mind? <span className="underline decoration-second/50 decoration-4 underline-offset-8">Let’s talk.</span></p>
        {profile.available && <p className="mt-5 text-center">{profile.available}</p>}
        <ul className="mt-9 flex flex-wrap justify-center gap-x-10 gap-y-6">
          {rows.map((r) => (
            <li key={r.label + r.text} className="flex items-center gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-soft text-brand">{r.icon}</span>
              <span className="min-w-0">
                <span className="title-md block text-slate">{r.label}</span>
                {r.href ? <a href={r.href} className="inline-block py-1 break-all text-quiet underline-offset-4 hover:underline">{r.text}</a> : <span className="block py-1 text-quiet">{r.text}</span>}
              </span>
            </li>
          ))}
        </ul>
        <form onSubmit={submit} className="mt-10 grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="font-semibold">Name<input className="field mt-1 font-normal" name="name" autoComplete="name" required maxLength={100} /></label>
            <label className="font-semibold">Email<input className="field mt-1 font-normal" name="email" type="email" autoComplete="email" required maxLength={254} /></label>
          </div>
          <label className="font-semibold">Subject<input className="field mt-1 font-normal" name="subject" maxLength={150} /></label>
          <label className="font-semibold">Message<textarea className="field mt-1 font-normal" name="body" rows={5} required maxLength={5000} /></label>
          <label className="hidden" aria-hidden>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          <button className="btn min-h-14 bg-second text-lg text-white" disabled={state === 'sending'}>{state === 'sending' ? 'Sending' : 'Send message'}</button>
          <p role="status" className="text-center font-semibold text-second">{state === 'sent' && 'Message sent. Thank you.'}</p>
          {error && <p role="alert" className="rounded-lg bg-[#fdecea] px-4 py-3 font-semibold text-[#9c1c14]">{error}</p>}
        </form>
        {profile.resumeUrl && (
          <div className="mt-10 text-center">
            <p className="title-md mb-4">Download my résumé</p>
            <a href={profile.resumeUrl} target="_blank" rel="noreferrer" className="btn bg-brand text-white">Résumé <Download aria-hidden size={18} /></a>
          </div>
        )}
      </div>
    </section>
  )
}
