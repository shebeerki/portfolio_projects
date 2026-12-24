import { useEffect, useState } from 'react'
import { api, useApi } from '../api'
import { Failed, Loading } from '../components/States'
import type { Link, Profile } from '../types'
import { Field, type FieldSpec, Panel, Repeater, SaveBar } from './fields'

const FIELDS: FieldSpec<Profile>[] = [
  { key: 'name', label: 'Name', hint: 'The first word is set in large letters on the home page.' },
  { key: 'headline', label: 'Headline' },
  { key: 'intro', label: 'Introduction', type: 'area' },
  { key: 'about', label: 'About', type: 'area', hint: 'Leave an empty line between paragraphs.' },
  { key: 'location', label: 'Location' },
  { key: 'available', label: 'Availability', hint: 'For example: open to full-time roles from March.' },
  { key: 'email', label: 'Public email', hint: 'Anyone can see this. Leave it empty to use only the contact form.' },
  { key: 'resumeUrl', label: 'Résumé link' },
]

export function ProfileEditor() {
  const { data, error, reload } = useApi<Profile>('/profile')
  const [saved, setSaved] = useState<Profile>()
  const [p, setP] = useState<Profile>()
  useEffect(() => { setSaved(data); setP(data) }, [data])
  if (error) return <Failed error={error.message} retry={reload} />
  if (!p) return <Loading />
  return (
    <>
      <h1 className="title-lg mb-8">Profile</h1>
      <Panel title="About you"><div className="grid gap-4 sm:grid-cols-2">{FIELDS.map((f) => <Field key={f.key} spec={f} value={p} set={setP} />)}</div></Panel>
      <Panel title="Links">
        <Repeater<Link> noun="link" items={p.links} set={(links) => setP({ ...p, links })} blank={() => ({ label: '', url: '' })}
          fields={[{ key: 'label', label: 'Label' }, { key: 'url', label: 'Address', hint: 'Starts with https://' }]} />
      </Panel>
      <SaveBar dirty={p !== saved} save={async () => { const next = await api<Profile>('/admin/profile', 'PUT', p); setSaved(next); setP(next) }} />
    </>
  )
}
