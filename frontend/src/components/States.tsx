import { Link } from 'react-router'

export function Loading() {
  return (
    <div role="status" className="wrap flex min-h-[60vh] items-center gap-1.5">
      {['bg-cobalt', 'bg-coral', 'bg-sun', 'bg-mint'].map((c, i) => (
        <span key={c} className={`h-10 w-5 animate-pulse ${c}`} style={{ animationDelay: `${i * 120}ms` }} />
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
      {retry && <button className="btn bg-ink text-white" onClick={retry}>Try again</button>}
    </div>
  )
}

export function NotFound() {
  return (
    <div data-accent="sun" className="bg-field text-on">
      <div className="wrap grid min-h-[70vh] content-center justify-items-start gap-6">
        <h1 className="title-xl">Nothing here</h1>
        <p>This page may have moved, or the project isn't published.</p>
        <Link to="/#work" className="btn bg-ink text-white">See the projects</Link>
      </div>
    </div>
  )
}

export function Crash() {
  return <Failed error="An unexpected error stopped this page. Reloading usually fixes it." retry={() => location.reload()} />
}
