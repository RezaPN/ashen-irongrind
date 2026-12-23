export interface SafeVideoLink {
  url: string
  provider: 'youtube' | 'external'
  youtubeId: string | null
  embedUrl: string | null
}

const YOUTUBE_ID_PATTERN = /^[a-zA-Z0-9_-]{6,20}$/

export function getSafeVideoLink(rawUrl: string | null | undefined): SafeVideoLink | null {
  if (!rawUrl) return null

  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    return null
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null
  }

  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase()
  const isYoutubeHost =
    host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be'

  let youtubeId: string | null = null

  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (parsed.pathname === '/watch') {
      youtubeId = parsed.searchParams.get('v')
    } else if (parsed.pathname.startsWith('/shorts/')) {
      youtubeId = parsed.pathname.split('/')[2] ?? null
    } else if (parsed.pathname.startsWith('/embed/')) {
      youtubeId = parsed.pathname.split('/')[2] ?? null
    }
  } else if (host === 'youtu.be') {
    youtubeId = parsed.pathname.split('/')[1] ?? null
  }

  if (youtubeId && !YOUTUBE_ID_PATTERN.test(youtubeId)) {
    youtubeId = null
  }

  if (isYoutubeHost && !youtubeId) {
    return null
  }

  return {
    url: parsed.toString(),
    provider: isYoutubeHost ? 'youtube' : 'external',
    youtubeId,
    embedUrl: youtubeId
      ? `https://www.youtube-nocookie.com/embed/${youtubeId}`
      : null,
  }
}
