import { Link2 } from 'lucide-react'
import {
  siAnthropic, siApachekafka, siClaude, siCss, siDjango, siDocker, siElasticsearch, siExpress, siFastapi, siFigma, siFirebase, siFlask, siFlutter,
  siGin, siGit, siGithub, siGithubactions, siGitlab, siGo, siGooglecloud, siGooglegemini, siGrafana, siGraphql, siHtml5, siHuggingface,
  siInstagram, siJavascript, siKaggle, siKotlin, siKubernetes, siLangchain, siLanggraph, siLinux, siMedium, siMongodb, siMysql, siNeo4j,
  siNextdotjs, siNginx, siNodedotjs, siNumpy, siOllama, siOpencv, siPandas, siPostgresql, siPydantic, siPython, siPytorch, siQdrant,
  siRabbitmq, siRailway, siReact, siRedis, siRust, siScikitlearn, siSqlalchemy, siSqlite, siStackoverflow, siStreamlit, siSupabase,
  siTailwindcss, siTensorflow, siTerraform, siTypescript, siVercel, siVite, siVuedotjs, siX, siYoutube, type SimpleIcon,
} from 'simple-icons'

const LOGOS: Record<string, SimpleIcon> = {
  pgvector: siPostgresql, postgres: siPostgresql, kafka: siApachekafka, css: siCss, html: siHtml5, gemini: siGooglegemini, tailwind: siTailwindcss,
}
for (const icon of [
  siAnthropic, siApachekafka, siClaude, siDjango, siDocker, siElasticsearch, siExpress, siFastapi, siFigma, siFirebase, siFlask, siFlutter,
  siGin, siGit, siGithub, siGithubactions, siGitlab, siGo, siGooglecloud, siGooglegemini, siGrafana, siGraphql, siHtml5, siHuggingface,
  siJavascript, siKaggle, siKotlin, siKubernetes, siLangchain, siLanggraph, siLinux, siMongodb, siMysql, siNeo4j, siNextdotjs, siNginx,
  siNodedotjs, siNumpy, siOllama, siOpencv, siPandas, siPostgresql, siPydantic, siPython, siPytorch, siQdrant, siRabbitmq, siRailway,
  siReact, siRedis, siRust, siScikitlearn, siSqlalchemy, siSqlite, siStreamlit, siSupabase, siTailwindcss, siTensorflow, siTerraform,
  siTypescript, siVercel, siVite, siVuedotjs,
]) LOGOS[icon.title.toLowerCase()] = icon

const SITES: Record<string, SimpleIcon> = {
  'github.com': siGithub, 'gitlab.com': siGitlab, 'medium.com': siMedium, 'x.com': siX, 'twitter.com': siX, 'instagram.com': siInstagram,
  'youtube.com': siYoutube, 'huggingface.co': siHuggingface, 'kaggle.com': siKaggle, 'stackoverflow.com': siStackoverflow,
}

/** A technology's logo, or its first letters when there is no logo for it. */
export function TechLogo({ name, size }: { name: string; size: number }) {
  const logo = LOGOS[name.toLowerCase()]
  if (logo) return <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} fill={`#${logo.hex}`}><path d={logo.path} /></svg>
  const words = name.split(/[\s_-]+/).filter(Boolean)
  const short = words.length > 1 ? words.slice(0, 2).map((w) => w[0]).join('') : name.slice(0, 2)
  return <span aria-hidden className="font-display leading-none font-extrabold text-second" style={{ fontSize: size * 0.62 }}>{short}</span>
}

/** A row of small logos. Screen readers get the names as text. */
export function TechRow({ names, max = 7, className = '' }: { names: string[]; max?: number; className?: string }) {
  if (!names.length) return null
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      <span className="sr-only">Built with {names.join(', ')}</span>
      {names.slice(0, max).map((n) => (
        <span key={n} aria-hidden title={n} className="grid size-10 place-items-center rounded-full border border-line bg-white"><TechLogo name={n} size={20} /></span>
      ))}
      {names.length > max && <span aria-hidden title={names.slice(max).join(', ')} className="grid size-10 place-items-center rounded-full border border-line bg-white text-sm font-semibold">+{names.length - max}</span>}
    </div>
  )
}

export function SiteLogo({ url, size = 22 }: { url: string; size?: number }) {
  const host = URL.canParse(url) ? new URL(url).hostname.replace(/^(www|[a-z]{2})\./, '') : ''
  if (host === 'linkedin.com') {
    return (
      <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
        <circle cx="4.5" cy="4.5" r="2.5" /><path d="M2.4 9h4.2v12H2.4zM9.2 9h4v1.7c.7-1.2 2-2 3.8-2 3.3 0 4.6 2 4.6 5.5V21h-4.2v-6.1c0-1.7-.6-2.7-2-2.7-1.3 0-2 1-2 2.7V21H9.2z" />
      </svg>
    )
  }
  const logo = SITES[host]
  return logo
    ? <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} fill="currentColor"><path d={logo.path} /></svg>
    : <Link2 aria-hidden size={size} />
}
