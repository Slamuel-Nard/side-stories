import QRCode from 'qrcode'

function configuredOrigin() {
  try {
    return new URL(
      process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.discoversidestories.com',
    ).origin
  } catch {
    return 'https://www.discoversidestories.com'
  }
}

function validReceiptUrl(value: string, requestUrl: string) {
  let parsed: URL

  try {
    parsed = new URL(value)
  } catch {
    return false
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) return false
  if (value.length > 500) return false

  const requestOrigin = new URL(requestUrl).origin
  return parsed.origin === requestOrigin || parsed.origin === configuredOrigin()
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const value = searchParams.get('value')?.trim()

  if (!value || !validReceiptUrl(value, request.url)) {
    return new Response('Invalid QR receipt value.', { status: 400 })
  }

  try {
    const svg = await QRCode.toString(value, {
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
      margin: 1,
      type: 'svg',
      width: 512,
    })

    return new Response(svg, {
      headers: {
        'Cache-Control': 'private, max-age=300',
        'Content-Type': 'image/svg+xml; charset=utf-8',
      },
    })
  } catch (error) {
    console.error('Keeper receipt QR generation failed', error)
    return new Response('Unable to create QR receipt.', { status: 500 })
  }
}
