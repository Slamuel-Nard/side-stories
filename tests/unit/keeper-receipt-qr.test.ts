import { describe, expect, it } from 'vitest'

import { GET } from '@/app/api/keeper-receipt-qr/route'

describe('keeper receipt QR route', () => {
  it('creates an SVG QR code for a valid Side Stories receipt link', async () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://www.discoversidestories.com'

    const response = await GET(
      new Request(
        'https://www.discoversidestories.com/api/keeper-receipt-qr?value=https%3A%2F%2Fwww.discoversidestories.com%2Fartifact%2FM-0001',
      ),
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('image/svg+xml')
    await expect(response.text()).resolves.toContain('<svg')
  })

  it('rejects QR values that point away from Side Stories', async () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://www.discoversidestories.com'

    const response = await GET(
      new Request(
        'https://www.discoversidestories.com/api/keeper-receipt-qr?value=https%3A%2F%2Fevil.example%2Fartifact%2FM-0001',
      ),
    )

    expect(response.status).toBe(400)
  })
})
