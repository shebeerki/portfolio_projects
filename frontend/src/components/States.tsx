import { Link } from 'react-router'

export function Loading() {
  return (
    <div role="status" className="wrap flex justify-center min-h-[60vh] items-center gap-1.5">
      {['bg-cobalt', 'bg-teal', 'bg-sea'].map((c, i) => (
        <span key={c} className={`size-4 animate-pulse rounded-full ${c}`} style={{ animationDelay: `${i * 120}ms` }} />
      ))}
      <span className="sr-only">Loading</span>
    </div>
  )
}

export function Failed({ error, retry }: { error: string; retry?: () => void }) {
  return (
    <div role="alert" className="wrap grid min-h-[60vh] content-center justify-items-start gap-5">
      <h1 className="title-lg">This page didn't load</h1>
      <p>{error}</p>
      {retry && <button className="btn bg-cobalt text-white" onClick={retry}>Try again</button>}
    </div>
  )
}

export function NotFound() {
  return (
    <div className="bg-soft">
      <div className="wrap grid min-h-[70vh] content-center justify-items-start gap-6">
        <h1 className="title-xl">Nothing here</h1>
        <p>This page may have moved, or the project isn't published.</p>
        <Link to="/#projects" className="btn bg-cobalt text-white">See the projects</Link>
      </div>
    </div>
  )
}

export function Crash() {
  return <Failed error="An unexpected error stopped this page. Reloading usually fixes it." retry={() => location.reload()} />
}
