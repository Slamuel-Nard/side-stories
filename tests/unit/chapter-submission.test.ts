import { describe, expect, it, vi } from 'vitest'

import { processChapterSubmission } from '@/lib/chapter-submission'

function validForm(overrides: Record<string, string> = {}) {
  const formData = new FormData()
  const values = {
    artifact_id: 'M-0001',
    event: 'Philadelphia',
    traveler_name: 'A Traveler',
    instagram_handle: '@side.stories',
    story: 'This chapter contains enough detail to be accepted.',
    next_destination: '',
    message_to_future_holders: '',
    website: '',
    ...overrides,
  }

  Object.entries(values).forEach(([key, value]) => formData.set(key, value))
  return formData
}

function createKeeperCode() {
  return {
    code: 'ABCD-EFGH',
    hash: 'h'.repeat(64),
  }
}

describe('chapter submission processing', () => {
  it('does not touch the database when validation fails', async () => {
    const artifactExists = vi.fn()
    const submit = vi.fn()

    const result = await processChapterSubmission(
      validForm({ story: 'Too short' }),
      'fingerprint',
      { artifactExists, createKeeperCode, submit },
    )

    expect(result.status).toBe('error')
    expect(artifactExists).not.toHaveBeenCalled()
    expect(submit).not.toHaveBeenCalled()
  })

  it('rejects an unknown artifact', async () => {
    const result = await processChapterSubmission(
      validForm(),
      'fingerprint',
      {
        artifactExists: vi.fn().mockResolvedValue(false),
        createKeeperCode,
        submit: vi.fn(),
      },
    )

    expect(result.status).toBe('error')
    if (result.status === 'error') {
      expect(result.state.message).toMatch(/could not be found/i)
    }
  })

  it('returns the throttled state', async () => {
    const result = await processChapterSubmission(
      validForm(),
      'fingerprint',
      {
        artifactExists: vi.fn().mockResolvedValue(true),
        createKeeperCode,
        submit: vi.fn().mockResolvedValue('rate_limited'),
      },
    )

    expect(result.status).toBe('error')
    if (result.status === 'error') {
      expect(result.state.message).toMatch(/15 minutes/i)
    }
  })

  it('retains form values after a database failure', async () => {
    const result = await processChapterSubmission(
      validForm({ event: 'The venue' }),
      'fingerprint',
      {
        artifactExists: vi.fn().mockResolvedValue(true),
        createKeeperCode,
        submit: vi.fn().mockRejectedValue(new Error('database unavailable')),
      },
    )

    expect(result.status).toBe('error')
    if (result.status === 'error') {
      expect(result.state.values.event).toBe('The venue')
      expect(result.state.message).toMatch(/could not save/i)
    }
  })

  it('submits normalized plain-text values and accepts success', async () => {
    const submit = vi.fn().mockResolvedValue('accepted')

    const result = await processChapterSubmission(
      validForm(),
      'hashed-client-fingerprint',
      {
        artifactExists: vi.fn().mockResolvedValue(true),
        createKeeperCode,
        submit,
      },
    )

    expect(result).toEqual({
      status: 'accepted',
      artifactId: 'M-0001',
      keeperCode: 'ABCD-EFGH',
    })
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({
        fingerprint: 'hashed-client-fingerprint',
        instagramHandle: 'side.stories',
      }),
    )
  })

  it('blocks hateful language before writing to the database', async () => {
    const submit = vi.fn()
    const blocked = ['n', 'i', 'g', 'g', 'e', 'r'].join('')

    const result = await processChapterSubmission(
      validForm({
        story: `This chapter contains ${blocked} language and should be rejected.`,
      }),
      'fingerprint',
      {
        artifactExists: vi.fn().mockResolvedValue(true),
        createKeeperCode,
        submit,
      },
    )

    expect(result.status).toBe('error')
    expect(submit).not.toHaveBeenCalled()
    if (result.status === 'error') {
      expect(result.state.fieldErrors?.story?.[0]).toMatch(/hateful/i)
    }
  })

  it('masks ordinary profanity before writing accepted chapters', async () => {
    const submit = vi.fn().mockResolvedValue('accepted')

    const result = await processChapterSubmission(
      validForm({
        story: 'This chapter was fucking wild and still worth remembering.',
      }),
      'fingerprint',
      {
        artifactExists: vi.fn().mockResolvedValue(true),
        createKeeperCode,
        submit,
      },
    )

    expect(result.status).toBe('accepted')
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({
        story: 'This chapter was f****** wild and still worth remembering.',
      }),
    )
  })

  it('uploads an optional photo and submits its storage path', async () => {
    const formData = validForm()
    const photo = new File(['photo bytes'], 'chapter.jpg', {
      type: 'image/jpeg',
    })
    formData.set('photo', photo)
    const uploadPhoto = vi
      .fn()
      .mockResolvedValue('standard/M-0001/photo.jpg')
    const submit = vi.fn().mockResolvedValue('accepted')

    const result = await processChapterSubmission(
      formData,
      'fingerprint',
      {
        artifactExists: vi.fn().mockResolvedValue(true),
        createKeeperCode,
        submit,
        uploadPhoto,
      },
    )

    expect(result.status).toBe('accepted')
    expect(uploadPhoto).toHaveBeenCalledWith(photo, 'M-0001')
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({
        photoPath: 'standard/M-0001/photo.jpg',
      }),
    )
  })

  it('removes an uploaded photo when the chapter is rate limited', async () => {
    const formData = validForm()
    formData.set(
      'photo',
      new File(['photo bytes'], 'chapter.png', { type: 'image/png' }),
    )
    const removePhoto = vi.fn().mockResolvedValue(undefined)

    const result = await processChapterSubmission(
      formData,
      'fingerprint',
      {
        artifactExists: vi.fn().mockResolvedValue(true),
        createKeeperCode,
        removePhoto,
        submit: vi.fn().mockResolvedValue('rate_limited'),
        uploadPhoto: vi.fn().mockResolvedValue('alpha/M-0001/photo.png'),
      },
    )

    expect(result.status).toBe('error')
    expect(removePhoto).toHaveBeenCalledWith('alpha/M-0001/photo.png')
  })

  it('returns a photo-specific message when an upload fails', async () => {
    const formData = validForm()
    formData.set(
      'photo',
      new File(['photo bytes'], 'chapter.webp', { type: 'image/webp' }),
    )

    const result = await processChapterSubmission(
      formData,
      'fingerprint',
      {
        artifactExists: vi.fn().mockResolvedValue(true),
        createKeeperCode,
        submit: vi.fn(),
        uploadPhoto: vi.fn().mockRejectedValue(new Error('upload failed')),
      },
    )

    expect(result.status).toBe('error')
    if (result.status === 'error') {
      expect(result.state.message).toMatch(/photo could not be uploaded/i)
    }
  })

  it('rejects direct-upload photo paths so photos cannot bypass moderation', async () => {
    const formData = validForm()
    const photoPath =
      'standard/M-0001/12345678-1234-1234-1234-123456789abc.jpg'
    const signature = 'a'.repeat(64)
    formData.set('photo_path', photoPath)
    formData.set('photo_signature', signature)
    const submit = vi.fn().mockResolvedValue('accepted')
    const uploadPhoto = vi.fn()
    const removePhoto = vi.fn().mockResolvedValue(undefined)

    const result = await processChapterSubmission(
      formData,
      'fingerprint',
      {
        artifactExists: vi.fn().mockResolvedValue(true),
        createKeeperCode,
        removePhoto,
        submit,
        uploadPhoto,
        validatePhotoPath: vi.fn().mockReturnValue(true),
      },
    )

    expect(result.status).toBe('error')
    expect(removePhoto).toHaveBeenCalledWith(photoPath)
    expect(uploadPhoto).not.toHaveBeenCalled()
    expect(submit).not.toHaveBeenCalled()
  })

  it('rejects a photo when moderation flags it', async () => {
    const formData = validForm()
    const photo = new File(['photo bytes'], 'chapter.jpg', {
      type: 'image/jpeg',
    })
    formData.set('photo', photo)
    const submit = vi.fn()
    const uploadPhoto = vi.fn()

    const result = await processChapterSubmission(
      formData,
      'fingerprint',
      {
        artifactExists: vi.fn().mockResolvedValue(true),
        createKeeperCode,
        moderatePhoto: vi.fn().mockResolvedValue({
          message: 'This photo cannot be posted.',
          status: 'rejected',
        }),
        submit,
        uploadPhoto,
      },
    )

    expect(result.status).toBe('error')
    expect(uploadPhoto).not.toHaveBeenCalled()
    expect(submit).not.toHaveBeenCalled()
  })

  it('rejects a direct-upload path with an invalid signature', async () => {
    const formData = validForm()
    formData.set(
      'photo_path',
      'standard/M-0001/12345678-1234-1234-1234-123456789abc.jpg',
    )
    formData.set('photo_signature', 'b'.repeat(64))
    const submit = vi.fn()

    const result = await processChapterSubmission(
      formData,
      'fingerprint',
      {
        artifactExists: vi.fn(),
        createKeeperCode,
        submit,
        validatePhotoPath: vi.fn().mockReturnValue(false),
      },
    )

    expect(result.status).toBe('error')
    expect(submit).not.toHaveBeenCalled()
  })
})
