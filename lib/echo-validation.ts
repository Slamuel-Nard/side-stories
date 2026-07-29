import { z } from 'zod'

import { normalizeKeeperCode } from '@/lib/submission-security'

export const echoSchema = z.object({
  echo: z
    .string()
    .trim()
    .min(1, 'Echoes cannot be blank.')
    .max(500, 'Echoes must be 500 characters or fewer.'),
  keeper_code: z
    .string()
    .trim()
    .min(1, 'Enter your Keeper Code.')
    .transform(normalizeKeeperCode)
    .refine(
      (value) => /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(value),
      'Enter an 8-character Keeper Code.',
    ),
  website: z.literal('', {
    error: 'Unable to accept this Echo.',
  }),
})

export const keeperCodeSchema = echoSchema.pick({
  keeper_code: true,
  website: true,
})

export function validateKeeperCode(formData: FormData) {
  return keeperCodeSchema.safeParse({
    keeper_code: String(formData.get('keeper_code') ?? ''),
    website: String(formData.get('website') ?? ''),
  })
}

export function validateEcho(formData: FormData) {
  return echoSchema.safeParse({
    echo: String(formData.get('echo') ?? ''),
    keeper_code: String(formData.get('keeper_code') ?? ''),
    website: String(formData.get('website') ?? ''),
  })
}
