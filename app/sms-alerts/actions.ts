'use server'

import { headers } from 'next/headers'

import {
  deactivateSmsSubscription,
  getAlphaArtifact,
  getArtifact,
  upsertSmsSubscription,
  type KeeperScope,
} from '@/lib/data'
import {
  createSmsPhoneHash,
  createSmsUnsubscribeToken,
  createSmsUnsubscribeTokenHash,
  encryptSmsPhoneNumber,
  sendSmsMessage,
  smsAlertsConfigured,
} from '@/lib/sms-alerts'
import {
  type SmsAlertActionState,
  validateSmsAlertForm,
} from '@/lib/sms-alert-validation'
import {
  createSubmissionFingerprint,
  getClientIp,
} from '@/lib/submission-security'

function publicUrl(path: string) {
  try {
    return new URL(
      path,
      process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.discoversidestories.com',
    ).toString()
  } catch {
    return path
  }
}

function smsScope(value: FormDataEntryValue | null): KeeperScope {
  return value === 'alpha' ? 'alpha' : 'standard'
}

export async function subscribeToSmsAlerts(
  _previousState: SmsAlertActionState,
  formData: FormData,
): Promise<SmsAlertActionState> {
  const validation = validateSmsAlertForm(formData)

  if (!validation.success) return validation.state

  const secret = process.env.SUBMISSION_HASH_SECRET

  if (!secret || secret.length < 32) {
    console.error(
      'SUBMISSION_HASH_SECRET must be configured before SMS alerts can be saved.',
    )
    return {
      status: 'error',
      message: 'Text alerts are temporarily unavailable.',
      values: {
        phone: validation.phone,
      },
    }
  }

  if (!smsAlertsConfigured()) {
    return {
      status: 'error',
      message: 'Text alerts are not configured yet. Please screenshot this receipt for now.',
      values: {
        phone: validation.phone,
      },
    }
  }

  const artifactId = String(formData.get('artifact_id') ?? '').trim()
  const scope = smsScope(formData.get('scope'))
  const artifact =
    scope === 'alpha'
      ? await getAlphaArtifact(artifactId)
      : await getArtifact(artifactId)

  if (!artifact) {
    return {
      status: 'error',
      message: 'This artifact could not be found.',
      values: {
        phone: validation.phone,
      },
    }
  }

  const requestHeaders = await headers()
  const fingerprint = createSubmissionFingerprint(
    getClientIp(requestHeaders),
    secret,
  )
  const phoneHash = createSmsPhoneHash(validation.normalizedPhone, secret)
  const phoneCiphertext = encryptSmsPhoneNumber(
    validation.normalizedPhone,
    secret,
  )
  const unsubscribeToken = createSmsUnsubscribeToken()
  const unsubscribeTokenHash = createSmsUnsubscribeTokenHash(
    unsubscribeToken,
    secret,
  )
  const archiveHref =
    scope === 'alpha'
      ? `/alpha/archive/${encodeURIComponent(artifact.id)}`
      : `/artifact/${encodeURIComponent(artifact.id)}`
  const archiveUrl = publicUrl(archiveHref)

  let result: Awaited<ReturnType<typeof upsertSmsSubscription>>

  try {
    result = await upsertSmsSubscription({
      artifactId: artifact.id,
      fingerprint,
      phoneCiphertext,
      phoneHash,
      scope,
      unsubscribeTokenHash,
    })
  } catch (error) {
    console.error('Unable to save SMS alert subscription', error)
    return {
      status: 'error',
      message: 'Text alerts could not be saved right now. Please screenshot this receipt for now.',
      values: {
        phone: validation.phone,
      },
    }
  }

  if (result === 'artifact_not_found') {
    return {
      status: 'error',
      message: 'This artifact could not be found.',
      values: {
        phone: validation.phone,
      },
    }
  }

  if (result === 'rate_limited') {
    return {
      status: 'error',
      message: 'Too many text alert requests were made recently. Please wait a few minutes and try again.',
      values: {
        phone: validation.phone,
      },
    }
  }

  try {
    await sendSmsMessage({
      body: `You're following ${artifact.name}. We'll text when a new chapter is added: ${archiveUrl} Reply STOP to unsubscribe.`,
      to: validation.normalizedPhone,
    })
  } catch (error) {
    console.error('Unable to send SMS alert confirmation', error)
    await deactivateSmsSubscription({
      artifactId: artifact.id,
      phoneHash,
      scope,
    }).catch((deactivationError) => {
      console.error(
        'Unable to deactivate failed SMS alert subscription',
        deactivationError,
      )
    })

    return {
      status: 'error',
      message: 'We could not send the confirmation text. Please check the number and try again.',
      values: {
        phone: validation.phone,
      },
    }
  }

  return {
    status: 'success',
    message: 'You’re in. We sent a confirmation text, and you’ll get an alert when this artifact moves again.',
    values: {
      phone: '',
    },
  }
}
