export type Link = { label: string; url: string }
export type Job = { role: string; company: string; period: string; logo: string; tech: string; points: string }
export type Certificate = { title: string; issuer: string; date: string; image: string; url: string }
export type Profile = {
  name: string; headline: string; intro: string; about: string; location: string
  email: string; available: string; resumeUrl: string; links: Link[]
  photo: string; roles: string; experience: Job[]; certificates: Certificate[]
}
export type Summary = {
  id: number; slug: string; name: string; tagline: string; category: string; status: string
  accent: string; timeline: string; featured: boolean; published: boolean; sortOrder: number
  cover: string; coverAlt: string; tech: string[]
}
export type Tech = { name: string; category: string; purpose: string }
export type Highlight = { value: string; label: string }
export type Feature = { title: string; description: string }
export type UseCase = { title: string; actor: string; description: string }
export type Screenshot = { url: string; alt: string; caption: string; device: string }
export type Decision = { title: string; context: string; choice: string; alternatives: string; tradeoff: string }
export type Challenge = { title: string; problem: string; solution: string }
export type Node = { id: string; label: string; detail: string; kind: string; col: number; row: number }
export type Edge = { from: string; to: string; label: string }
export type Workflow = { title: string; description: string; nodes: Node[]; edges: Edge[] }
export type Project = {
  id: number; slug: string; name: string; tagline: string; category: string; status: string
  accent: string; role: string; team: string; timeline: string; repoUrl: string; liveUrl: string
  description: string; problem: string; solution: string; limitations: string[]; roadmap: string[]
  featured: boolean; published: boolean; sortOrder: number
  tech: Tech[]; highlights: Highlight[]; features: Feature[]; useCases: UseCase[]
  screenshots: Screenshot[]; decisions: Decision[]; challenges: Challenge[]; workflows: Workflow[]
}
export type ToolboxItem = { name: string; category: string; projects: string[] }
export type Message = { id: number; name: string; email: string; subject: string; body: string; read: boolean; createdAt: string }

export const ACCENTS = ['cobalt', 'coral', 'sun', 'mint', 'pink', 'plum'] as const
export const STATUS: Record<string, string> = {
  live: 'Live', completed: 'Completed', 'in-progress': 'In progress', prototype: 'Prototype', archived: 'Archived',
}
