import { describe, expect, it } from 'vitest'

import { getArtifactImageLayout, getQrMaskStyle } from '@/lib/artifact-display'

describe('serialized card artwork', () => {
  const cards = ['M', 'A', 'R', 'F', 'H', 'S', 'D'].flatMap((prefix) =>
    Array.from({ length: 15 }, (_, index) => [
      `${prefix}-${String(index + 1).padStart(4, '0')}`,
      `${prefix}-0001`,
    ]),
  )

  it.each(cards)('%s uses the layout and QR mask of %s', (serial, original) => {
    expect(getArtifactImageLayout(serial)).toEqual(getArtifactImageLayout(original))
    expect(getQrMaskStyle(serial)).toEqual(getQrMaskStyle(original))
  })

  it('keeps the fallback for unknown or malformed IDs', () => {
    expect(getArtifactImageLayout('F-invalid')).toEqual(getArtifactImageLayout('unknown'))
    expect(getArtifactImageLayout('Z-0002')).toEqual(getArtifactImageLayout('unknown'))
  })
})
