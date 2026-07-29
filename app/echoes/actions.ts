'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'

import {
  submitKeeperEcho,
  verifyKeeperCode,
  type KeeperScope,
} from '@/lib/data'
import { validateEcho, validateKeeperCode } from '@/lib/echo-validation'
import {
  createKeeperCodeHash,
  createManualKeeperCodeHash,
  createSubmissionFingerprint,
  getClientIp,
} from '@/lib/submission-security'

export type KeeperUnlockState = {
  code?: string
  message?: string
  status: 'idle' | 'error' | 'unlocked'
}

export type KeeperEchoState = {
  message?: string
  status: 'idle' | 'error' | 'success'
}

export const initialKeeperUnlockState: KeeperUnlockState = {
  status: 'idle',
}

export const initialKeeperEchoState: KeeperEchoState = {
  status: 'idle',
}

function archivePath(scope: KeeperScope, artifactId: string) {
  return scope === 'alpha'
    ? `/alpha/archive/${encodeURIComponent(artifactId)}`
    : `/archive/${encodeURIComponent(artifactId)}`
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

async function findValidKeeperCodeHash({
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
      return codeHash
    }
  }

  return null
}

export async function unlockKeeperEchoes(
  scope: KeeperScope,
  artifactId: string,
  _previousState: KeeperUnlockState,
  formData: FormData,
): Promise<KeeperUnlockState> {
  const validation = validateKeeperCode(formData)

  if (!validation.success) {
    return {
      status: 'error',
      message:
        validation.error.flatten().fieldErrors.keeper_code?.[0] ??
        'Enter your Keeper Code.',
    }
  }

  try {
    const codeHash = await findValidKeeperCodeHash({
      artifactId,
      code: validation.data.keeper_code,
      scope,
    })

    if (!codeHash) {
      return {
        status: 'error',
        message: 'That Keeper Code does not unlock Echoes for this relic.',
      }
    }

    return {
      code: validation.data.keeper_code,
      message: 'Echoes unlocked. You can now leave notes on this relic.',
      status: 'unlocked',
    }
  } catch (error) {
    console.error('Keeper Echo unlock failed', error)
    return {
      status: 'error',
      message: 'Echoes are temporarily unavailable. Please try again.',
    }
  }
}

export async function createKeeperEcho(
  scope: KeeperScope,
  artifactId: string,
  storyId: string,
  _previousState: KeeperEchoState,
  formData: FormData,
): Promise<KeeperEchoState> {
  const validation = validateEcho(formData)

  if (!validation.success) {
    return {
      status: 'error',
      message:
        validation.error.flatten().fieldErrors.echo?.[0] ??
        validation.error.flatten().fieldErrors.keeper_code?.[0] ??
        'Please check this Echo and try again.',
    }
  }

  try {
    const secret = getSecret()
    const codeHashes = [
      createKeeperCodeHash(validation.data.keeper_code, secret),
      createManualKeeperCodeHash(validation.data.keeper_code),
    ]
    const requestHeaders = await headers()
    const fingerprint = createSubmissionFingerprint(
      getClientIp(requestHeaders),
      secret,
    )
    let result: Awaited<ReturnType<typeof submitKeeperEcho>> = 'invalid_code'

    for (const codeHash of codeHashes) {
      result = await submitKeeperEcho({
        artifactId,
        codeHash,
        echo: validation.data.echo,
        fingerprint,
        scope,
        storyId,
      })

      if (result !== 'invalid_code') break
    }

    if (result === 'invalid_code') {
      return {
        status: 'error',
        message: 'That Keeper Code does not unlock Echoes for this relic.',
      }
    }

    if (result === 'story_not_found') {
      return {
        status: 'error',
        message: 'This chapter could not be found.',
      }
    }

    if (result === 'rate_limited') {
      return {
        status: 'error',
        message:
          'Too many Echoes were added recently. Please wait 15 minutes and try again.',
      }
    }

    revalidatePath(archivePath(scope, artifactId))

    return {
      status: 'success',
      message: 'Echo added. Refreshing the archive…',
    }
  } catch (error) {
    console.error('Keeper Echo submission failed', error)
    return {
      status: 'error',
      message: 'This Echo could not be saved. Please try again.',
    }
  }
}
