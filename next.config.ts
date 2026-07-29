import type { NextConfig } from 'next'

function getChapterPhotoPattern() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

  if (!supabaseUrl) return null

  try {
    const url = new URL(supabaseUrl)

    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

    return {
      protocol: url.protocol.slice(0, -1) as 'http' | 'https',
      hostname: url.hostname,
      port: url.port,
      pathname: '/storage/v1/object/public/chapter-photos/**',
    }
  } catch {
    return null
  }
}

const chapterPhotoPattern = getChapterPhotoPattern()

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '6mb',
    },
  },
  images: {
    localPatterns: [
      {
        pathname: '/artifacts/**',
        search: '?v=20260714-rounded-cards',
      },
    ],
    remotePatterns: chapterPhotoPattern ? [chapterPhotoPattern] : [],
  },
}

export default nextConfig
