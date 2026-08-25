'use server'

import {
  getAlphaArtifact,
  getArtifact,
  verifyKeeperCode,
  type KeeperScope,
} from '@/lib/data'
import { validateKeeperCode } from '@/lib/echo-validation'
import {
  createKeeperCodeHash,
  createManualKeeperCodeHash,
} from '@/lib/submission-security'

export type KeeperCodeLookupState = {
  archiveHref?: string
  artifactId?: string
  artifactName?: string
  echoHref?: string
  message?: string
  scope?: KeeperScope
  status: 'idle' | 'error' | 'success'
  values: {
    artifactId: string
    keeperCode: string
  }
}

function normalizedArtifactId(value: FormDataEntryValue | null) {
  return String(value ?? '').trim().toUpperCase()
}

function getSecret() {
  const secret = process.env.SUBMISSION_HASH_SECRET

  if (!secret || secret.length < 32) {
    throw new Error(
      'SUBMISSION_HASH_SECRET must be configured with at least 32 characters.',
    )
  }

  return secret
}

function archivePath(scope: KeeperScope, artifactId: string) {
  return scope === 'alpha'
    ? `/alpha/archive/${encodeURIComponent(artifactId)}`
    : `/archive/${encodeURIComponent(artifactId)}`
}

async function keeperCodeMatches({
  artifactId,
  code,
  scope,
}: {
  artifactId: string
  code: string
  scope: KeeperScope
}) {
  const secret = getSecret()
  const hashes = [
    createKeeperCodeHash(code, secret),
    createManualKeeperCodeHash(code),
  ]

  for (const codeHash of hashes) {
    if (
      await verifyKeeperCode({
        artifactId,
        codeHash,
        scope,
      })
    ) {
      return true
    }
  }

  return false
}

export async function lookUpKeeperCode(
  _previousState: KeeperCodeLookupState,
  formData: FormData,
): Promise<KeeperCodeLookupState> {
  const artifactId = normalizedArtifactId(formData.get('artifact_id'))
  const validation = validateKeeperCode(formData)
  const keeperCode = String(formData.get('keeper_code') ?? '').trim()
  const values = {
    artifactId,
    keeperCode,
  }

  if (!artifactId) {
    return {
      status: 'error',
      message: 'Enter the Artifact ID printed on the card.',
      values,
    }
  }

  if (!/^[A-Z]-\d{4}$/.test(artifactId)) {
    return {
      status: 'error',
      message: 'Artifact IDs look like M-0001 or A-0001.',
      values,
    }
  }

  if (!validation.success) {
    return {
      status: 'error',
      message:
        validation.error.flatten().fieldErrors.keeper_code?.[0] ??
        validation.error.flatten().fieldErrors.website?.[0] ??
        'Enter your Keeper Code.',
      values,
    }
  }

  try {
    const checks = await Promise.all([
      getArtifact(artifactId).then(async (artifact) => {
        if (!artifact) return null
        const matches = await keeperCodeMatches({
          artifactId,
          code: validation.data.keeper_code,
          scope: 'standard',
        })
        return matches ? { artifact, scope: 'standard' as const } : null
      }),
      getAlphaArtifact(artifactId).then(async (artifact) => {
        if (!artifact) return null
        const matches = await keeperCodeMatches({
          artifactId,
          code: validation.data.keeper_code,
          scope: 'alpha',
        })
        return matches ? { artifact, scope: 'alpha' as const } : null
      }),
    ])
    const match = checks.find(Boolean)

    if (!match) {
      return {
        status: 'error',
        message:
          'That Keeper Code does not match this artifact. Double-check the Artifact ID and the 8-character code.',
        values,
      }
    }

    const archiveHref = archivePath(match.scope, match.artifact.id)

    return {
      archiveHref,
      artifactId: match.artifact.id,
      artifactName: match.artifact.name,
      echoHref: `${archiveHref}#keeper-echo-access`,
      message:
        'Keeper Code found. This code unlocks Echoes for this artifact and gives you a path back to its story.',
      scope: match.scope,
      status: 'success',
      values,
    }
  } catch (error) {
    console.error('Keeper Code lookup failed', error)
    return {
      status: 'error',
      message: 'Keeper Code lookup is temporarily unavailable. Please try again.',
      values,
    }
  }
}
