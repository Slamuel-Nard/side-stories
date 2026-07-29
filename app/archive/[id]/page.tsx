import { notFound } from 'next/navigation'
import { connection } from 'next/server'

import { ArtifactRecord } from '@/app/ui/artifact-record'
import { getArtifact, getArtifactEchoes, getArtifactStories } from '@/lib/data'

export default async function ArchiveArtifactPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await connection()
  const { id } = await params
  const [artifact, stories, echoes] = await Promise.all([
    getArtifact(id),
    getArtifactStories(id),
    getArtifactEchoes(id),
  ])

  if (!artifact) notFound()

  return (
    <ArtifactRecord
      artifact={artifact}
      echoes={echoes}
      stories={stories}
      keeperAccess={false}
    />
  )
}
