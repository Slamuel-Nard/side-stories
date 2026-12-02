const DESIGN_PREFIXES = ['M', 'A', 'R', 'F', 'H', 'S', 'D'] as const

export function getFeaturedArtifacts<T extends { id: string }>(artifacts: T[]): T[] {
  return DESIGN_PREFIXES.flatMap((prefix) => {
    const original = artifacts.find((artifact) => artifact.id === `${prefix}-0001`)
    return original ? [original] : []
  })
}

export function normalizeArtifactSerial(value: string): string | null {
  const match = /^([MARFHSD])\s*[-–—]?\s*(\d{1,4})$/i.exec(value.trim())
  if (!match || Number(match[2]) === 0) return null
  return `${match[1].toUpperCase()}-${match[2].padStart(4, '0')}`
}

export function findArtifactArchive(value: string, artifactIds: string[]): string | null {
  const id = normalizeArtifactSerial(value)
  return id && artifactIds.includes(id) ? `/archive/${id}` : null
}
