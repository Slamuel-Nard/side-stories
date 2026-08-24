import 'server-only'

import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  createHash,
  randomBytes,
} from 'node:crypto'

import {
  getSmsNotificationRecipients,
  recordSmsNotification,
  type KeeperScope,
} from '@/lib/data'

function smsSecretKey(secret: string) {
  return createHash('sha256').update(secret).digest()
}

export function encryptSmsPhoneNumber(phoneNumber: string, secret: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', smsSecretKey(secret), iv)
  const encrypted = Buffer.concat([
    cipher.update(phoneNumber, 'utf8'),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()

  return [
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.')
}

export function decryptSmsPhoneNumber(ciphertext: string, secret: string) {
  const [ivValue, tagValue, encryptedValue] = ciphertext.split('.')

  if (!ivValue || !tagValue || !encryptedValue) {
    throw new Error('Invalid encrypted SMS phone value.')
  }

  const decipher = createDecipheriv(
    'aes-256-gcm',
    smsSecretKey(secret),
    Buffer.from(ivValue, 'base64url'),
  )
  decipher.setAuthTag(Buffer.from(tagValue, 'base64url'))

  return Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, 'base64url')),
    decipher.final(),
  ]).toString('utf8')
}

export function createSmsPhoneHash(phoneNumber: string, secret: string) {
  return createHmac('sha256', secret)
    .update(`sms-phone:${phoneNumber}`)
    .digest('hex')
}

export function createSmsUnsubscribeToken() {
  return randomBytes(18).toString('base64url')
}

export function createSmsUnsubscribeTokenHash(token: string, secret: string) {
  return createHmac('sha256', secret)
    .update(`sms-unsubscribe:${token}`)
    .digest('hex')
}

function twilioConfig() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const from = process.env.TWILIO_MESSAGING_FROM

  if (!accountSid || !authToken || !from) return null

  return {
    accountSid,
    authToken,
    from,
  }
}

export function smsAlertsConfigured() {
  return Boolean(twilioConfig())
}

export async function sendSmsMessage({
  body,
  to,
}: {
  body: string
  to: string
}) {
  const config = twilioConfig()

  if (!config) {
    throw new Error('SMS alerts are not configured.')
  }

  const form = new URLSearchParams()
  form.set('Body', body)
  form.set('To', to)

  if (config.from.startsWith('MG')) {
    form.set('MessagingServiceSid', config.from)
  } else {
    form.set('From', config.from)
  }

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`,
    {
      body: form,
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${config.accountSid}:${config.authToken}`,
        ).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      method: 'POST',
    },
  )

  if (!response.ok) {
    const detail = await response.text()
    throw new Error(
      `Twilio SMS failed with ${response.status}: ${detail.slice(0, 300)}`,
    )
  }
}

export async function notifyArtifactSmsSubscribers({
  archiveUrl,
  artifactId,
  artifactName,
  scope,
}: {
  archiveUrl: string
  artifactId: string
  artifactName: string
  scope: KeeperScope
}) {
  const secret = process.env.SUBMISSION_HASH_SECRET

  if (!secret || secret.length < 32 || !smsAlertsConfigured()) return

  const recipients = await getSmsNotificationRecipients({
    artifactId,
    scope,
  })

  for (const recipient of recipients) {
    try {
      const phoneNumber = decryptSmsPhoneNumber(
        recipient.phoneCiphertext,
        secret,
      )

      await sendSmsMessage({
        body: `A new Side Stories chapter was added to ${artifactName}. Follow the journey: ${archiveUrl} Reply STOP to unsubscribe.`,
        to: phoneNumber,
      })
      await recordSmsNotification(recipient.subscriptionId)
    } catch (error) {
      console.error('Unable to send Side Stories SMS alert', {
        artifactId,
        error,
        scope,
        subscriptionId: recipient.subscriptionId,
      })
    }
  }
}
