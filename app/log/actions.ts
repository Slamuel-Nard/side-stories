'use server'

import { headers } from 'next/headers'

import {
  processChapterSubmission,
  type ChapterActionState,
} from '@/lib/chapter-submission'
import {
  createSignedChapterPhotoUpload,
  removeChapterPhoto,
  uploadChapterPhoto,
  verifyChapterPhotoPath,
} from '@/lib/chapter-photo-storage'
import { getArtifact, submitStory } from '@/lib/data'
import {
  createKeeperCodeHash,
  createSubmissionFingerprint,
  generateKeeperCode,
  getClientIp,
} from '@/lib/submission-security'
import { notifyArtifactSmsSubscribers } from '@/lib/sms-alerts'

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

export async function createChapterPhotoUpload(artifactId: string) {
  const secret = process.env.SUBMISSION_HASH_SECRET

  if (!secret || secret.length < 32 || !(await getArtifact(artifactId))) {
    throw new Error('Chapter photo uploads are temporarily unavailable.')
  }

  return createSignedChapterPhotoUpload('standard', artifactId, secret)
}

export async function createChapter(
  _previousState: ChapterActionState,
  formData: FormData,
): Promise<ChapterActionState> {
  const secret = process.env.SUBMISSION_HASH_SECRET

  if (!secret || secret.length < 32) {
    console.error(
      'SUBMISSION_HASH_SECRET must be configured with at least 32 characters.',
    )
    return {
      status: 'error',
      message: 'Chapter submissions are temporarily unavailable.',
      values: {
        event: String(formData.get('event') ?? ''),
        traveler_name: String(formData.get('traveler_name') ?? ''),
        instagram_handle: String(formData.get('instagram_handle') ?? ''),
        story: String(formData.get('story') ?? ''),
        next_destination: String(formData.get('next_destination') ?? ''),
        message_to_future_holders: String(
          formData.get('message_to_future_holders') ?? '',
        ),
      },
    }
  }

  const requestHeaders = await headers()
  const fingerprint = createSubmissionFingerprint(
    getClientIp(requestHeaders),
    secret,
  )
  const result = await processChapterSubmission(formData, fingerprint, {
    artifactExists: async (artifactId) => Boolean(await getArtifact(artifactId)),
    createKeeperCode: () => {
      const code = generateKeeperCode()
      return { code, hash: createKeeperCodeHash(code, secret) }
    },
    uploadPhoto: (file, artifactId) =>
      uploadChapterPhoto(file, 'standard', artifactId),
    removePhoto: removeChapterPhoto,
    submit: submitStory,
    validatePhotoPath: (path, signature) =>
      verifyChapterPhotoPath(path, signature, 'standard', secret),
  })

  if (result.status === 'accepted') {
    const archiveHref = `/artifact/${encodeURIComponent(result.artifactId)}`
    const artifact = await getArtifact(result.artifactId)
    const archiveUrl = publicUrl(archiveHref)

    await notifyArtifactSmsSubscribers({
      archiveUrl,
      artifactId: result.artifactId,
      artifactName: artifact?.name ?? result.artifactId,
      scope: 'standard',
    }).catch((error) => {
      console.error('Unable to notify standard SMS subscribers', error)
    })

    return {
      archiveHref,
      archiveUrl,
      artifactId: result.artifactId,
      artifactName: artifact?.name,
      keeperCode: result.keeperCode,
      message:
        'Save this page before you pass the card on. The link below lets you keep following this relic’s story after it leaves your hands.',
      status: 'success',
      title: 'Your chapter is saved.',
      values: {
        event: '',
        traveler_name: '',
        instagram_handle: '',
        story: '',
        next_destination: '',
        message_to_future_holders: '',
      },
    }
  }

  return result.state
}
