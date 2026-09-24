import type { ChapterFieldName } from '@/lib/chapter-validation'

const profanityRoots = [
  'asshole',
  'bastard',
  'bitch',
  'cock',
  'crap',
  'cunt',
  'damn',
  'dick',
  'fuck',
  'piss',
  'prick',
  'pussy',
  'shit',
  'slut',
  'twat',
  'whore',
] as const

const blockedLiteralTerms = [
  ['c', 'h', 'i', 'n', 'k'].join(''),
  ['c', 'o', 'o', 'n'].join(''),
  ['c', 'r', 'a', 'c', 'k', 'e', 'r'].join(''),
  ['g', 'o', 'o', 'k'].join(''),
  ['k', 'i', 'k', 'e'].join(''),
  ['s', 'p', 'i', 'c'].join(''),
  ['w', 'e', 't', 'b', 'a', 'c', 'k'].join(''),
] as const

const severeSlurPatterns = [
  /\bn+[i1!|]+[gq]{1,2}[e3]+r+s?\b/gi,
  /\bn+[i1!|]+[gq]{1,2}[a@4]+s?\b/gi,
  /\b[i1!|]+[gq]{2}[e3]+r+s?\b/gi,
  ...blockedLiteralTerms.map(
    (term) => new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`, 'gi'),
  ),
]

const profanityPatterns = profanityRoots.map(
  (root) =>
    new RegExp(
      `\\b${root.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:ed|er|ers|ing|s)?\\b`,
      'gi',
    ),
)

const blockedNormalizedTerms = [
  ['n', 'i', 'g', 'g', 'e', 'r'].join(''),
  ['n', 'i', 'g', 'e', 'r'].join(''),
  ['n', 'i', 'g', 'g', 'a'].join(''),
  ['i', 'g', 'g', 'e', 'r'].join(''),
  ...blockedLiteralTerms,
] as const

export const moderatedChapterFields = [
  'event',
  'traveler_name',
  'story',
  'next_destination',
  'message_to_future_holders',
] as const satisfies readonly ChapterFieldName[]

function normalizeForBlockedTermDetection(value: string) {
  return value
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[!1|]/g, 'i')
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[7+]/g, 't')
    .replace(/[8]/g, 'b')
}

function normalizedTokens(value: string) {
  return (
    normalizeForBlockedTermDetection(value).match(/[a-z0-9@$!|+._-]+/g) ?? []
  ).map((token) => token.replace(/[^a-z]/g, ''))
}

export function containsBlockedHateSpeech(value: string | null | undefined) {
  if (!value) return false

  const normalized = normalizeForBlockedTermDetection(value)
  const collapsed = normalized.replace(/[^a-z]/g, '')
  const tokens = normalizedTokens(value)

  return blockedNormalizedTerms.some(
    (term) =>
      tokens.includes(term) ||
      collapsed.includes(term) ||
      severeSlurPatterns.some((pattern) => {
        pattern.lastIndex = 0
        return pattern.test(value)
      }),
  )
}

function maskWord(word: string) {
  const letters = Array.from(word)
  if (letters.length <= 1) return '*'

  return `${letters[0]}${'*'.repeat(Math.max(1, letters.length - 1))}`
}

export function sanitizePublicText(value: string) {
  let sanitized = value

  for (const pattern of severeSlurPatterns) {
    sanitized = sanitized.replace(pattern, '[removed]')
  }

  for (const pattern of profanityPatterns) {
    sanitized = sanitized.replace(pattern, (match) => maskWord(match))
  }

  return sanitized
}

export function moderateChapterText(values: Record<ChapterFieldName, string>) {
  const fieldErrors: Partial<Record<ChapterFieldName, string[]>> = {}

  for (const field of moderatedChapterFields) {
    if (containsBlockedHateSpeech(values[field])) {
      fieldErrors[field] = [
        'This contains hateful or racist language and cannot be posted.',
      ]
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      fieldErrors,
      success: false as const,
    }
  }

  return {
    success: true as const,
  }
}

export function sanitizeChapterSubmissionText<
  T extends Partial<Record<ChapterFieldName, string | null>>,
>(chapter: T) {
  const sanitized = { ...chapter }
  const writable = sanitized as Partial<Record<ChapterFieldName, string | null>>

  for (const field of moderatedChapterFields) {
    const value = writable[field]
    writable[field] = typeof value === 'string' ? sanitizePublicText(value) : value
  }

  return sanitized
}
