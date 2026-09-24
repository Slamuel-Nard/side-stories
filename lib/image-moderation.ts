import 'server-only'

export type ImageModerationResult =
  | { status: 'accepted' | 'skipped' }
  | { message: string; status: 'rejected' }

type ModerationResponse = {
  results?: Array<{
    categories?: Record<string, boolean>
    flagged?: boolean
  }>
}

const blockedImageCategories = new Set([
  'harassment/threatening',
  'hate',
  'hate/threatening',
  'illicit',
  'illicit/violent',
  'self-harm',
  'self-harm/instructions',
  'self-harm/intent',
  'sexual',
  'sexual/minors',
  'violence/graphic',
])

function moderationApiKey() {
  return process.env.OPENAI_API_KEY?.trim()
}

export function imageModerationConfigured() {
  return Boolean(moderationApiKey())
}

export async function moderateChapterPhoto(
  file: File,
): Promise<ImageModerationResult> {
  const apiKey = moderationApiKey()

  if (!apiKey) return { status: 'skipped' }

  const bytes = Buffer.from(await file.arrayBuffer())
  const imageDataUrl = `data:${file.type};base64,${bytes.toString('base64')}`
  const response = await fetch('https://api.openai.com/v1/moderations', {
    body: JSON.stringify({
      input: [
        {
          image_url: {
            url: imageDataUrl,
          },
          type: 'image_url',
        },
      ],
      model: 'omni-moderation-latest',
    }),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    method: 'POST',
  })

  if (!response.ok) {
    const detail = await response.text()
    throw new Error(
      `OpenAI image moderation failed with ${response.status}: ${detail.slice(0, 300)}`,
    )
  }

  const data = (await response.json()) as ModerationResponse
  const result = data.results?.[0]
  const categories = result?.categories ?? {}
  const categoryBlocked = Object.entries(categories).some(
    ([category, flagged]) => flagged && blockedImageCategories.has(category),
  )

  if (result?.flagged || categoryBlocked) {
    return {
      status: 'rejected',
      message:
        'This photo cannot be posted. Please choose a photo that is safe for the public archive.',
    }
  }

  return { status: 'accepted' }
}
