import { ExternalLink, PlayCircle, TriangleAlert } from 'lucide-react'
import { getSafeVideoLink } from '../../../utils/video'

interface VideoEmbedPreviewProps {
  url: string | null | undefined
  title?: string
  theme?: 'dark' | 'light'
}

export function VideoEmbedPreview({
  url,
  title,
  theme = 'dark',
}: VideoEmbedPreviewProps) {
  if (!url) return null
  const light = theme === 'light'
  const link = getSafeVideoLink(url)

  if (!link) {
    return (
      <p
        className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
          light
            ? 'border-amber-200 bg-amber-50 text-amber-800'
            : 'border-gold-400/25 bg-gold-400/[0.06] text-gold-200'
        }`}
      >
        <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        This evidence link is not a valid safe video URL and cannot be previewed.
      </p>
    )
  }

  if (link.youtubeId && link.embedUrl) {
    return (
      <div className="space-y-2">
        <div
          className={`aspect-video w-full overflow-hidden rounded-xl border bg-slate-900 shadow-inner ${
            light ? 'border-slate-200' : 'border-white/10'
          }`}
        >
          <iframe
            src={link.embedUrl}
            title={title ?? 'Form guide video'}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold transition ${
            light
              ? 'text-slate-500 hover:text-teal-700'
              : 'text-bone-400 hover:text-ember-300'
          }`}
        >
          <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Open on YouTube
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    )
  }

  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
        light
          ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
          : 'border-white/10 bg-white/[0.035] text-bone-100 hover:border-ember-400/45 hover:bg-white/[0.07]'
      }`}
    >
      <PlayCircle
        className={`h-4 w-4 ${light ? 'text-teal-600' : 'text-ember-300'}`}
        aria-hidden="true"
      />
      Open external form guide
      <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
    </a>
  )
}
