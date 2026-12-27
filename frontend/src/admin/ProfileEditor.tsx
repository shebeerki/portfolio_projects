import { useEffect, useState } from 'react'
import { api, useApi } from '../api'
import { Failed, Loading } from '../components/States'
import type { Certificate, Job, Link, Profile } from '../types'
import { Field, type FieldSpec, Panel, Repeater, SaveBar } from './fields'

const FIELDS: FieldSpec<Profile>[] = [
  { key: 'name', label: 'Name' },
  { key: 'headline', label: 'Headline' },
  { key: 'photo', label: 'Photo', type: 'image', hint: 'A square picture works best. Without one, the home page shows your initial.' },
  { key: 'roles', label: 'Typed lines', type: 'area', hint: 'One per line. They are typed out in turn under your name. Leave this empty to type the headline.' },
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
      <Panel title="Experience" hint="The section appears on the home page once you add a job.">
        <Repeater<Job> noun="job" items={p.experience} set={(experience) => setP({ ...p, experience })} blank={() => ({ role: '', company: '', period: '', logo: '', tech: '', points: '' })}
          fields={[
            { key: 'role', label: 'Role' }, { key: 'company', label: 'Company' },
            { key: 'period', label: 'When', hint: 'For example: March 2024 to now.' }, { key: 'tech', label: 'Tools', hint: 'Separate them with commas.' },
            { key: 'points', label: 'What you did', type: 'area', hint: 'One point per line.' }, { key: 'logo', label: 'Company logo', type: 'image' },
          ]} />
      </Panel>
      <Panel title="Certificates" hint="The section appears on the home page once you add one.">
        <Repeater<Certificate> noun="certificate" items={p.certificates} set={(certificates) => setP({ ...p, certificates })} blank={() => ({ title: '', issuer: '', date: '', image: '', url: '' })}
          fields={[
            { key: 'title', label: 'Title' }, { key: 'issuer', label: 'Issued by' }, { key: 'date', label: 'Date' },
            { key: 'url', label: 'Link to check it', hint: 'Starts with https://' }, { key: 'image', label: 'Picture', type: 'image' },
          ]} />
      </Panel>
      <Panel title="Links">
        <Repeater<Link> noun="link" items={p.links} set={(links) => setP({ ...p, links })} blank={() => ({ label: '', url: '' })}
          fields={[{ key: 'label', label: 'Label' }, { key: 'url', label: 'Address', hint: 'Starts with https://' }]} />
      </Panel>
      <SaveBar dirty={p !== saved} save={async () => { const next = await api<Profile>('/admin/profile', 'PUT', p); setSaved(next); setP(next) }} />
    </>
  )
}
