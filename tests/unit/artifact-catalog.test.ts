import { describe, expect, it } from 'vitest'

import { findArtifactArchive, getFeaturedArtifacts, normalizeArtifactSerial } from '@/lib/artifact-catalog'

const prefixes = ['M', 'A', 'R', 'F', 'H', 'S', 'D']
const cards = prefixes.flatMap((prefix) => Array.from({ length: 15 }, (_, i) => ({
  id: `${prefix}-${String(i + 1).padStart(4, '0')}`,
  name: `${prefix} design`,
})))
const ids = cards.map((card) => card.id)

describe('homepage card catalog', () => {
  it('shows only the seven originals from all 105 records, in design order', () => {
    expect(getFeaturedArtifacts([...cards].reverse())).toEqual(
      prefixes.map((prefix) => cards.find((card) => card.id === `${prefix}-0001`)),
    )
    expect(getFeaturedArtifacts(cards)).toHaveLength(7)
  })

  it('does not invent missing database records', () => {
    expect(getFeaturedArtifacts([])).toEqual([])
    expect(getFeaturedArtifacts([{ id: 'F-0002' }])).toEqual([])
  })

  it.each([' f-15 ', 'f0015', 'F 0015', 'F–0015', 'F—0015', 'F - 15'])('normalizes %s', (input) => {
    expect(normalizeArtifactSerial(input)).toBe('F-0015')
    expect(findArtifactArchive(input, ids)).toBe('/archive/F-0015')
  })

  it.each(ids)('opens only the read-only archive for %s', (id) => {
    expect(findArtifactArchive(id, ids)).toBe(`/archive/${id}`)
  })

  it.each(['', '15', 'Z-0015', 'F-0000', 'F-10000', 'javascript:alert(1)', '../log/F-0001', 'F-0015?edit=true'])('rejects malformed input %s', (input) => {
    expect(findArtifactArchive(input, ids)).toBeNull()
  })

  it('rejects a well-formed serial absent from the database', () => {
    expect(findArtifactArchive('F-0016', ids)).toBeNull()
  })
})
