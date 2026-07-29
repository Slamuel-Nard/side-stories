import { createHash, createHmac, randomBytes } from 'node:crypto'

export function getClientIp(requestHeaders: Headers) {
  const forwardedFor = requestHeaders.get('x-forwarded-for')
  if (forwardedFor) return forwardedFor.split(',')[0]?.trim() || 'unknown'

  return (
    requestHeaders.get('cf-connecting-ip')?.trim() ||
    requestHeaders.get('x-real-ip')?.trim() ||
    'unknown'
  )
}

export function createSubmissionFingerprint(ip: string, secret: string) {
  return createHmac('sha256', secret).update(ip).digest('hex')
}

export function generateKeeperCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = randomBytes(8)
  const code = Array.from(bytes, (byte) => alphabet[byte % alphabet.length])
    .join('')

  return `${code.slice(0, 4)}-${code.slice(4)}`
}

export function normalizeKeeperCode(value: string) {
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/(.{4})(?=.)/g, '$1-')
}

export function createKeeperCodeHash(code: string, secret: string) {
  return createHmac('sha256', secret)
    .update(normalizeKeeperCode(code))
    .digest('hex')
}

export function createManualKeeperCodeHash(code: string) {
  return `manual:${createHash('sha256')
    .update(normalizeKeeperCode(code))
    .digest('hex')}`
}
