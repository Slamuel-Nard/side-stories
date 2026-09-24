import { describe, expect, it } from 'vitest'

import {
  containsBlockedHateSpeech,
  sanitizePublicText,
} from '@/lib/content-moderation'

describe('content moderation helpers', () => {
  it('detects hateful slurs with common obfuscation', () => {
    const blocked = [
      ['n', 'i', 'g', 'g', 'e', 'r'].join(''),
      ['n', 'i', 'g', 'e', 'r'].join(''),
      ['i', 'g', 'g', 'e', 'r'].join(''),
      ['n', '1', 'g', 'g', '3', 'r'].join(''),
      ['n', ' ', 'i', ' ', 'g', ' ', 'g', ' ', 'e', ' ', 'r'].join(''),
    ]

    for (const value of blocked) {
      expect(containsBlockedHateSpeech(value)).toBe(true)
    }
  })

  it('masks ordinary profanity without blocking the whole post', () => {
    expect(sanitizePublicText('This was fucking wild.')).toBe(
      'This was f****** wild.',
    )
  })

  it('removes severe slurs from displayed text', () => {
    const blocked = ['n', 'i', 'g', 'g', 'e', 'r'].join('')

    expect(sanitizePublicText(`No ${blocked} here.`)).toBe(
      'No [removed] here.',
    )
  })
})
