import { describe, expect, it } from 'vitest'

import {
  normalizeSmsPhoneNumber,
  validateSmsAlertForm,
} from '@/lib/sms-alert-validation'

describe('SMS alert validation', () => {
  it.each([
    ['555-123-4567', '+15551234567'],
    ['(555) 123-4567', '+15551234567'],
    ['1.555.123.4567', '+15551234567'],
    ['+44 20 7946 0958', '+442079460958'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizeSmsPhoneNumber(input)).toBe(expected)
  })

  it('rejects invalid phone numbers', () => {
    expect(normalizeSmsPhoneNumber('12345')).toBeNull()
    expect(normalizeSmsPhoneNumber('not a phone')).toBeNull()
  })

  it('returns a field error for invalid opt-in submissions', () => {
    const formData = new FormData()
    formData.set('phone', 'nope')

    const result = validateSmsAlertForm(formData)

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.state.fieldErrors?.phone?.[0]).toMatch(/text messages/i)
    }
  })
})
