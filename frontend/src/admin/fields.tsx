import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useId, useState } from 'react'
import { api, message } from '../api'

export type FieldSpec<T> = {
  key: keyof T & string
  label: string
  type?: 'text' | 'area' | 'number' | 'select' | 'image'
  options?: readonly (string | [value: string, label: string])[]
  hint?: string
  wide?: boolean
}

/** One labelled control. Which one is drawn depends on the field's type. */
export function Field<T extends object>({ spec, value, set }: { spec: FieldSpec<T>; value: T; set: (v: T) => void }) {
  const id = useId()
  const current = value[spec.key] as string | number
  const change = (v: string | number) => set({ ...value, [spec.key]: v })
  const common = { id, className: 'field mt-1', 'aria-describedby': spec.hint ? `${id}-hint` : undefined }
  return (
    <div className={spec.wide || spec.type === 'area' || spec.type === 'image' ? 'sm:col-span-2' : ''}>
      <label htmlFor={id} className="font-semibold">{spec.label}</label>
      {spec.type === 'area' ? (
        <textarea {...common} rows={3} value={current} onChange={(e) => change(e.target.value)} />
      ) : spec.type === 'select' ? (
        <select {...common} value={current} onChange={(e) => change(e.target.value)}>
          {spec.options?.map((o) => { const [v, l] = typeof o === 'string' ? [o, o] : o; return <option key={v} value={v}>{l}</option> })}
        </select>
      ) : spec.type === 'number' ? (
        <input {...common} type="number" min={0} value={current} onChange={(e) => change(Number(e.target.value))} />
      ) : (
        <input {...common} value={current} onChange={(e) => change(e.target.value)} />
      )}
      {spec.type === 'image' && <Upload url={String(current)} done={change} />}
      {spec.hint && <p id={`${id}-hint`} className="mt-1 text-[15px] text-quiet">{spec.hint}</p>}
    </div>
  )
}

function Upload({ url, done }: { url: string; done: (url: string) => void }) {
  const [state, setState] = useState('')
  async function pick(file: File | undefined) {
    if (!file) return
    setState('Uploading')
    const form = new FormData()
    form.append('file', file)
    try {
      done((await api<{ url: string }>('/admin/uploads', 'POST', form)).url)
      setState('')
    } catch (e) {
      setState(message(e))
    }
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-4">
      {url && <img src={url} alt="" className="h-20 max-w-40 rounded border border-line object-contain" />}
      <label className="font-semibold">Upload an image
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="mt-1 block text-[15px]" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      </label>
      <span role="status">{state}</span>
    </div>
  )
}

export function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="border-t-2 border-ink py-8">
      <h2 className="title-md">{title}</h2>
      {hint && <p className="mt-1 max-w-[70ch] text-quiet">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

/** An ordered list of items that can be added, moved and removed. */
export function Repeater<T extends object>({ items, set, blank, fields, noun, children }: {
  items: T[]; set: (v: T[]) => void; blank: () => T; fields: FieldSpec<T>[]; noun: string
  children?: (item: T, set: (v: T) => void) => ReactNode
}) {
  const replace = (i: number, v: T) => set(items.map((x, n) => (n === i ? v : x)))
  const move = (i: number, by: number) => {
    const copy = [...items]
    copy.splice(i + by, 0, ...copy.splice(i, 1))
    set(copy)
  }
  const icon = 'grid size-11 place-items-center rounded-full hover:bg-white'
  return (
    <div className="grid gap-4">
      {items.map((item, i) => (
        <fieldset key={i} className="rounded-xl bg-[#f3f1f7] p-4 sm:p-5">
          <legend className="sr-only">{noun} {i + 1}</legend>
          <div className="flex items-center">
            <p aria-hidden className="grow font-bold first-letter:uppercase">{noun} {i + 1}</p>
            <button type="button" className={icon} aria-label={`Move ${noun} ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={18} /></button>
            <button type="button" className={icon} aria-label={`Move ${noun} ${i + 1} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></button>
            <button type="button" className={icon} aria-label={`Remove ${noun} ${i + 1}`} onClick={() => set(items.filter((_, n) => n !== i))}><Trash2 size={18} /></button>
          </div>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">{fields.map((f) => <Field key={f.key} spec={f} value={item} set={(v) => replace(i, v)} />)}</div>
          {children?.(item, (v) => replace(i, v))}
        </fieldset>
      ))}
      <button type="button" className="btn justify-self-start border-2 border-ink" onClick={() => set([...items, blank()])}>Add {noun}</button>
    </div>
  )
}

/** The bar with the save button. It also warns before the tab closes with unsaved changes. */
export function SaveBar({ dirty, save, children }: { dirty: boolean; save: () => Promise<void>; children?: ReactNode }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ text: string; bad?: boolean }>()
  useEffect(() => {
    if (!dirty) return
    setNote((n) => (n?.bad ? n : undefined))
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [dirty])
  async function run() {
    setBusy(true)
    setNote(undefined)
    try {
      await save()
      setNote({ text: 'Saved' })
    } catch (e) {
      setNote({ text: message(e), bad: true })
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-4 border-t-2 border-ink bg-white px-4 py-3">
      <button type="button" className="btn bg-cobalt text-white" disabled={busy || !dirty} onClick={run}>{busy ? 'Saving' : 'Save'}</button>
      <p role={note?.bad ? 'alert' : 'status'} className={note?.bad ? 'font-semibold text-[#b3261e]' : 'text-quiet'}>{note?.text ?? (dirty ? 'You have unsaved changes' : '')}</p>
      <span className="grow" />
      {children}
    </div>
  )
}
