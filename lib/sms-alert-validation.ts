export type SmsAlertScope = 'alpha' | 'standard'

export type SmsAlertActionState = {
  fieldErrors?: {
    phone?: string[]
  }
  message?: string
  status: 'idle' | 'error' | 'success'
  values: {
    phone: string
  }
}

export const initialSmsAlertState: SmsAlertActionState = {
  status: 'idle',
  values: {
    phone: '',
  },
}

export function normalizeSmsPhoneNumber(value: string) {
  const trimmed = value.trim()
  const digits = trimmed.replace(/\D/g, '')

  if (trimmed.startsWith('+') && digits.length >= 8 && digits.length <= 15) {
    return `+${digits}`
  }

  if (digits.length === 10) return `+1${digits}`
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`

  return null
}

export function validateSmsAlertForm(formData: FormData) {
  const phone = String(formData.get('phone') ?? '')
  const normalizedPhone = normalizeSmsPhoneNumber(phone)

  if (!normalizedPhone) {
    return {
      success: false as const,
      state: {
        status: 'error',
        message: 'Please enter a valid phone number.',
        fieldErrors: {
          phone: ['Use a phone number that can receive text messages.'],
        },
        values: {
          phone,
        },
      } satisfies SmsAlertActionState,
    }
  }

  return {
    phone,
    normalizedPhone,
    success: true as const,
  }
}
