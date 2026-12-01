import { describe, expect, it } from 'vitest'

import { getArtifactImageLayout, getQrMaskStyle } from '@/lib/artifact-display'

describe('serialized card artwork', () => {
  it.each([
    ['F-0002', 'F-0001'],
    ['F-0003', 'F-0001'],
    ['R-0002', 'R-0001'],
    ['R-0003', 'R-0001'],
  ])('%s uses the layout and QR mask of %s', (serial, original) => {
    expect(getArtifactImageLayout(serial)).toEqual(getArtifactImageLayout(original))
    expect(getQrMaskStyle(serial)).toEqual(getQrMaskStyle(original))
  })

  it('keeps the fallback for unknown or malformed IDs', () => {
    expect(getArtifactImageLayout('F-invalid')).toEqual(getArtifactImageLayout('unknown'))
    expect(getArtifactImageLayout('Z-0002')).toEqual(getArtifactImageLayout('unknown'))
  })
})
