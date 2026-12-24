import { type FormEvent, useState } from 'react'
import { api, message } from '../api'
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

  return (
    <section id="contact" data-accent="mint" className="bg-field text-on">
      <div className="wrap grid gap-10 py-16 md:grid-cols-2 md:py-24">
        <div>
          <h2 className="title-xl">Say hello</h2>
          <p className="mt-6 max-w-[42ch] text-xl">Tell me about a role, a project, or a question about something you read here.</p>
          {profile.available && <p className="mt-4 max-w-[42ch] font-semibold">{profile.available}</p>}
          {profile.email && <a href={`mailto:${profile.email}`} className="mt-6 inline-flex min-h-11 items-center font-bold break-all underline underline-offset-4">{profile.email}</a>}
        </div>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="font-semibold">Name<input className="field mt-1" name="name" autoComplete="name" required maxLength={100} /></label>
            <label className="font-semibold">Email<input className="field mt-1" name="email" type="email" autoComplete="email" required maxLength={254} /></label>
          </div>
          <label className="font-semibold">Message<textarea className="field mt-1" name="body" rows={6} required maxLength={5000} /></label>
          <label className="hidden" aria-hidden>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          <div className="flex flex-wrap items-center gap-4">
            <button className="btn bg-ink text-white" disabled={state === 'sending'}>{state === 'sending' ? 'Sending' : 'Send message'}</button>
            <p role="status" className="font-semibold">{state === 'sent' && 'Message sent. Thank you.'}</p>
          </div>
          {error && <p role="alert" className="rounded-lg bg-white px-4 py-3 font-semibold">{error}</p>}
        </form>
      </div>
    </section>
  )
}
