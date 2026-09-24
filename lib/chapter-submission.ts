import {
  emptyChapterValues,
  validateChapter,
  valuesFromFormData,
  type ChapterFieldName,
  type ChapterFormValues,
} from '@/lib/chapter-validation'
import {
  validateChapterPhoto,
  validateChapterPhotoPath,
} from '@/lib/chapter-photo-validation'
import type {
  StorySubmission,
  StorySubmissionResult,
} from '@/lib/data'
import {
  moderateChapterText,
  sanitizeChapterSubmissionText,
} from '@/lib/content-moderation'
import type { ImageModerationResult } from '@/lib/image-moderation'

export type ChapterActionState = {
  archiveHref?: string
  archiveUrl?: string
  artifactId?: string
  artifactName?: string
  fieldErrors?: Partial<Record<ChapterFieldName | 'photo', string[]>>
  keeperCode?: string
  message?: string
  status: 'idle' | 'error' | 'success'
  title?: string
  values: ChapterFormValues
}

export const initialChapterState: ChapterActionState = {
  status: 'idle',
  values: emptyChapterValues,
}

export type ChapterSubmissionDependencies = {
  artifactExists: (artifactId: string) => Promise<boolean>
  createKeeperCode: () => { code: string; hash: string }
  moderatePhoto?: (file: File) => Promise<ImageModerationResult>
  removePhoto?: (path: string) => Promise<void>
  submit: (submission: StorySubmission) => Promise<StorySubmissionResult>
  uploadPhoto?: (file: File, artifactId: string) => Promise<string>
  validatePhotoPath?: (path: string, signature: string) => boolean
}

async function cleanUpPhoto(
  path: string | null,
  removePhoto?: (path: string) => Promise<void>,
) {
  if (!path || !removePhoto) return

  try {
    await removePhoto(path)
  } catch (error) {
    console.error('Unable to clean up rejected chapter photo', error)
  }
}

export async function processChapterSubmission(
  formData: FormData,
  fingerprint: string,
  dependencies: ChapterSubmissionDependencies,
): Promise<
  | { artifactId: string; keeperCode: string; status: 'accepted' }
  | { state: ChapterActionState; status: 'error' }
> {
  const values = valuesFromFormData(formData)
  const validation = validateChapter(formData)
  const photoValidation = validateChapterPhoto(formData)
  const photoPathValidation = validateChapterPhotoPath(formData)

  if (
    !validation.success ||
    !photoValidation.success ||
    !photoPathValidation.success
  ) {
    const fieldErrors: ChapterActionState['fieldErrors'] = validation.success
      ? {}
      : validation.error.flatten().fieldErrors

    if (!photoValidation.success) {
      fieldErrors.photo = [photoValidation.error]
    }

    if (!photoPathValidation.success) {
      fieldErrors.photo = [photoPathValidation.error]
    }

    return {
      status: 'error',
      state: {
        status: 'error',
        message: 'Please correct the highlighted fields.',
        fieldErrors,
        values,
      },
    }
  }

  const textModeration = validation.success
    ? moderateChapterText(values)
    : null

  if (textModeration && !textModeration.success) {
    return {
      status: 'error',
      state: {
        status: 'error',
        message:
          'This chapter contains hateful or racist language and cannot be posted.',
        fieldErrors: textModeration.fieldErrors,
        values,
      },
    }
  }

  const chapter = sanitizeChapterSubmissionText(validation.data)
  let photoPath = photoPathValidation.path
  let photoUploadAttempted = false

  if (photoPath) {
    if (
      photoPathValidation.signature &&
      dependencies.validatePhotoPath?.(photoPath, photoPathValidation.signature)
    ) {
      await cleanUpPhoto(photoPath, dependencies.removePhoto)
    }

    return {
      status: 'error',
      state: {
        status: 'error',
        message: 'Please choose the photo again before saving this chapter.',
        fieldErrors: {
          photo: ['Please choose the photo again before saving.'],
        },
        values,
      },
    }
  }

  try {
    if (!(await dependencies.artifactExists(chapter.artifact_id))) {
      return {
        status: 'error',
        state: {
          status: 'error',
          message: 'This artifact could not be found.',
          values,
        },
      }
    }

    if (!photoPath && photoValidation.file) {
      if (!dependencies.uploadPhoto) {
        throw new Error('Chapter photo uploads are not configured.')
      }

      let photoModeration: ImageModerationResult | undefined

      try {
        photoModeration = await dependencies.moderatePhoto?.(
          photoValidation.file,
        )
      } catch (error) {
        console.error('Chapter photo moderation failed', error)
        return {
          status: 'error',
          state: {
            status: 'error',
            message:
              'The photo could not be checked for safety. Please try again or submit without a photo.',
            fieldErrors: {
              photo: [
                'The photo could not be checked. Please try again or remove it.',
              ],
            },
            values,
          },
        }
      }

      if (photoModeration?.status === 'rejected') {
        return {
          status: 'error',
          state: {
            status: 'error',
            message: photoModeration.message,
            fieldErrors: { photo: [photoModeration.message] },
            values,
          },
        }
      }

      photoUploadAttempted = true
      photoPath = await dependencies.uploadPhoto(
        photoValidation.file,
        chapter.artifact_id,
      )
    }

    const keeperCode = dependencies.createKeeperCode()

    const result = await dependencies.submit({
      artifactId: chapter.artifact_id,
      event: chapter.event,
      fingerprint,
      instagramHandle: chapter.instagram_handle,
      keeperCodeHash: keeperCode.hash,
      keeperLabel: chapter.traveler_name,
      messageToFutureHolders: chapter.message_to_future_holders,
      nextDestination: chapter.next_destination,
      photoPath,
      story: chapter.story,
      travelerName: chapter.traveler_name,
    })

    if (result === 'rate_limited') {
      await cleanUpPhoto(photoPath, dependencies.removePhoto)
      return {
        status: 'error',
        state: {
          status: 'error',
          message:
            'Too many chapters were submitted recently. Please wait 15 minutes and try again.',
          values,
        },
      }
    }

    if (result === 'artifact_not_found') {
      await cleanUpPhoto(photoPath, dependencies.removePhoto)
      return {
        status: 'error',
        state: {
          status: 'error',
          message: 'This artifact could not be found.',
          values,
        },
      }
    }

    return {
      status: 'accepted',
      artifactId: chapter.artifact_id,
      keeperCode: keeperCode.code,
    }
  } catch (error) {
    console.error('Chapter submission failed', error)
    await cleanUpPhoto(photoPath, dependencies.removePhoto)
    return {
      status: 'error',
      state: {
        status: 'error',
        message:
          photoUploadAttempted && !photoPath
            ? 'The photo could not be uploaded. Please choose it again and try a JPEG, PNG, or WebP under 5 MB.'
            : 'The archive could not save your chapter. Your words are still here—please try again.',
        values,
      },
    }
  }
}
