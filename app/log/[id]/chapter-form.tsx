'use client'

import type { ReactNode } from 'react'
import { useActionState, useRef, useState } from 'react'
import Link from 'next/link'

import {
  createChapter,
  createChapterPhotoUpload,
} from '@/app/log/actions'
import { subscribeToSmsAlerts } from '@/app/sms-alerts/actions'
import {
  initialChapterState,
  type ChapterActionState,
} from '@/lib/chapter-submission'
import {
  formatPhotoSize,
  optimizeChapterPhoto,
} from '@/lib/chapter-photo-client'
import {
  initialSmsAlertState,
  type SmsAlertScope,
} from '@/lib/sms-alert-validation'
import type { ChapterFieldName } from '@/lib/chapter-validation'

export type ChapterFormAction = (
  previousState: ChapterActionState,
  formData: FormData,
) => Promise<ChapterActionState>

export type ChapterPhotoUploadAction = (
  artifactId: string,
) => Promise<{
  path: string
  signature: string
  signedUrl: string
}>

const fieldClassName =
  'w-full rounded-xl border border-yellow-700/40 bg-black/50 p-4 text-white placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60'

function FieldError({
  field,
  state,
}: {
  field: ChapterFieldName | 'photo'
  state: ChapterActionState
}) {
  const errors = state.fieldErrors?.[field]
  if (!errors?.length) return null

  return (
    <p id={`${field}-error`} className="mt-2 text-sm text-red-300">
      {errors[0]}
    </p>
  )
}

function SmsAlertOptIn({
  artifactId,
  artifactName,
  scope,
}: {
  artifactId: string
  artifactName: string
  scope: SmsAlertScope
}) {
  const [state, formAction, pending] = useActionState(
    subscribeToSmsAlerts,
    initialSmsAlertState,
  )
  const phoneError = state.fieldErrors?.phone?.[0]

  return (
    <section
      aria-labelledby="sms-alert-title"
      className="rounded-2xl border border-yellow-700/40 bg-zinc-950 p-5 text-left"
    >
      <p className="mb-3 text-center text-sm uppercase tracking-[0.25em] text-yellow-500">
        Optional Text Alerts
      </p>
      <h3
        id="sms-alert-title"
        className="text-center font-serif text-3xl text-white"
      >
        Want to know when this artifact moves again?
      </h3>
      <p className="mx-auto mt-3 max-w-2xl text-center leading-relaxed text-zinc-400">
        Enter your phone number and we’ll text you when a new chapter is added
        to {artifactName}. Your number is private and never appears on the
        site.
      </p>

      {state.status === 'success' ? (
        <p
          role="status"
          className="mt-5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-center font-semibold text-emerald-200"
        >
          {state.message}
        </p>
      ) : (
        <form action={formAction} className="mt-5 space-y-4">
          <input type="hidden" name="artifact_id" value={artifactId} />
          <input type="hidden" name="scope" value={scope} />
          <div>
            <label
              htmlFor="sms-phone"
              className="mb-2 block text-sm font-semibold text-zinc-200"
            >
              Phone number
            </label>
            <input
              id="sms-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              disabled={pending}
              defaultValue={state.values.phone}
              aria-invalid={Boolean(phoneError)}
              aria-describedby={phoneError ? 'sms-phone-error' : undefined}
              className={fieldClassName}
              placeholder="(555) 555-1234"
            />
            {phoneError ? (
              <p id="sms-phone-error" className="mt-2 text-sm text-red-300">
                {phoneError}
              </p>
            ) : null}
          </div>

          {state.status === 'error' && state.message ? (
            <p
              role="alert"
              className="rounded-xl border border-red-500/40 bg-red-950/50 p-4 text-sm text-red-200"
            >
              {state.message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-xl bg-yellow-500 px-6 py-4 text-lg font-bold text-black transition hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? 'Sending Confirmation…' : 'Text Me When It Moves'}
          </button>
        </form>
      )}

      <p className="mt-4 text-center text-xs leading-relaxed text-zinc-500">
        Message and data rates may apply. Reply STOP to unsubscribe.
      </p>
    </section>
  )
}

export function ChapterForm({
  action = createChapter,
  artifactId,
  buttonLabel = '✦ Save My Chapter',
  notice = (
    <>
      ✦ This chapter becomes public immediately and remains part of the
      artifact&apos;s record. Future travelers may read your words long after
      tonight.
    </>
  ),
  pendingLabel = 'Saving Chapter…',
  photoUploadAction = createChapterPhotoUpload,
  smsScope = 'standard',
}: {
  action?: ChapterFormAction
  artifactId: string
  buttonLabel?: string
  notice?: ReactNode
  pendingLabel?: string
  photoUploadAction?: ChapterPhotoUploadAction
  smsScope?: SmsAlertScope
}) {
  const [state, formAction, pending] = useActionState(action, initialChapterState)
  const [preparedPhoto, setPreparedPhoto] = useState<File | null>(null)
  const [photoMessage, setPhotoMessage] = useState<string | null>(null)
  const [preparingPhoto, setPreparingPhoto] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [copyMessage, setCopyMessage] = useState<string | null>(null)
  const photoSelection = useRef(0)

  const describedBy = (field: ChapterFieldName) =>
    state.fieldErrors?.[field]?.length ? `${field}-error` : undefined

  if (state.status === 'success') {
    const followLink = state.archiveUrl ?? state.archiveHref
    const receiptTitle = state.artifactName ?? state.artifactId ?? 'Side Stories'
    const qrSrc = followLink
      ? `/api/keeper-receipt-qr?value=${encodeURIComponent(followLink)}`
      : null
    const shareText = followLink
      ? `I added a chapter to ${receiptTitle}. Follow its journey here: ${followLink}`
      : ''
    const smsHref = shareText
      ? `sms:?&body=${encodeURIComponent(shareText)}`
      : undefined
    const mailHref = shareText
      ? `mailto:?subject=${encodeURIComponent(
          `Follow ${receiptTitle}`,
        )}&body=${encodeURIComponent(shareText)}`
      : undefined

    const copyFollowLink = async () => {
      if (!followLink) return

      try {
        await navigator.clipboard.writeText(followLink)
        setCopyMessage('Follow link copied.')
      } catch {
        setCopyMessage('Tap and hold the link above to copy it.')
      }
    }

    return (
      <section
        className="space-y-6 rounded-3xl border border-yellow-500/70 bg-black/70 p-6 text-center shadow-[0_0_45px_rgba(250,204,21,0.22)] md:p-8"
        aria-labelledby="keeper-receipt-title"
      >
        <div className="rounded-2xl border border-yellow-500/50 bg-yellow-500/10 p-5">
          <p className="mb-2 text-sm uppercase tracking-[0.35em] text-yellow-400">
            Keeper Receipt
          </p>
          <h2
            id="keeper-receipt-title"
            className="font-serif text-4xl text-white md:text-5xl"
          >
            Screenshot this.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-lg leading-relaxed text-zinc-300">
            Save this page before you pass the card on. It is your way back to
            the story after the artifact leaves your hands.
          </p>
        </div>

        <div>
          <p className="text-sm uppercase tracking-[0.35em] text-yellow-400">
            Chapter Saved
          </p>
          <h3 className="mt-3 font-serif text-4xl text-white">
            {state.title ?? 'Your chapter is saved.'}
          </h3>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-yellow-700/40 bg-zinc-950 p-5">
            <p className="mb-2 text-sm uppercase tracking-[0.25em] text-yellow-500">
              Artifact
            </p>
            <p className="font-serif text-3xl text-white">{receiptTitle}</p>
          </div>
          <div className="rounded-2xl border border-yellow-700/40 bg-zinc-950 p-5">
            <p className="mb-2 text-sm uppercase tracking-[0.25em] text-yellow-500">
              Artifact ID
            </p>
            <p className="font-serif text-3xl text-yellow-300">
              {state.artifactId ?? artifactId}
            </p>
          </div>
        </div>

        {followLink ? (
          <div className="rounded-2xl border border-yellow-700/40 bg-zinc-950 p-5">
            <p className="mb-3 text-center text-sm uppercase tracking-[0.25em] text-yellow-500">
              Your Follow Link
            </p>
            <p className="mx-auto mb-4 max-w-2xl text-center leading-relaxed text-zinc-400">
              Save this website link. It opens the artifact story page, not the
              chapter-writing page.
            </p>
            <p className="select-all break-all rounded-xl border border-yellow-700/30 bg-black/60 p-4 text-center text-lg font-semibold text-yellow-200">
              {followLink}
            </p>
            {qrSrc ? (
              <div className="mx-auto mt-5 max-w-xs rounded-2xl border border-yellow-500/50 bg-yellow-500 p-3 shadow-[0_0_30px_rgba(250,204,21,0.2)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrSrc}
                  alt={`QR code for ${receiptTitle}'s public story page`}
                  className="mx-auto aspect-square w-full rounded-xl bg-white p-3"
                />
              </div>
            ) : null}
            <p className="mx-auto mt-4 max-w-lg text-center text-sm leading-relaxed text-zinc-500">
              This QR code points to the public story archive, so you can scan
              your screenshot later to find the card again.
            </p>
          </div>
        ) : null}

        <div className="rounded-2xl border border-yellow-700/40 bg-zinc-950 p-5">
          <p className="mb-3 text-sm uppercase tracking-[0.25em] text-yellow-500">
            Your Keeper Code
          </p>
          <p className="select-all break-all font-serif text-5xl font-bold text-yellow-400">
            {state.keeperCode}
          </p>
          <p className="mt-4 text-sm leading-relaxed text-zinc-400">
            Save this too. It lets you come back later and leave Echoes on this
            relic’s chapters. We cannot recover it for you later.
          </p>
          <Link
            href="/keeper-code"
            className="mt-4 inline-flex text-sm font-semibold text-yellow-300 underline decoration-yellow-700 underline-offset-4 transition hover:text-yellow-100"
          >
            What can I do with my Keeper Code?
          </Link>
        </div>

        <p className="text-lg leading-relaxed text-zinc-300">
          {state.message}
        </p>
        {followLink ? (
          <div className="grid gap-3 md:grid-cols-3">
            <button
              type="button"
              onClick={copyFollowLink}
              className="rounded-xl border border-yellow-500/60 px-5 py-4 font-bold text-yellow-200 transition hover:border-yellow-300 hover:text-yellow-100"
            >
              Copy Link
            </button>
            {smsHref ? (
              <a
                href={smsHref}
                className="rounded-xl border border-yellow-500/60 px-5 py-4 font-bold text-yellow-200 transition hover:border-yellow-300 hover:text-yellow-100"
              >
                Text It to Myself
              </a>
            ) : null}
            {mailHref ? (
              <a
                href={mailHref}
                className="rounded-xl border border-yellow-500/60 px-5 py-4 font-bold text-yellow-200 transition hover:border-yellow-300 hover:text-yellow-100"
              >
                Email It
              </a>
            ) : null}
          </div>
        ) : null}
        {copyMessage ? (
          <p role="status" className="text-sm text-yellow-200">
            {copyMessage}
          </p>
        ) : null}
        <SmsAlertOptIn
          artifactId={state.artifactId ?? artifactId}
          artifactName={receiptTitle}
          scope={smsScope}
        />
        {state.archiveHref ? (
          <Link
            href={state.archiveHref}
            className="block rounded-xl bg-yellow-500 px-6 py-4 text-lg font-bold text-black transition hover:bg-yellow-400"
          >
            Go Read This Artifact&apos;s Story
          </Link>
        ) : null}
      </section>
    )
  }

  const submitAction = async (formData: FormData) => {
    if (!preparedPhoto) {
      formAction(formData)
      return
    }

    setUploadingPhoto(true)
    setPhotoMessage('Uploading prepared photo…')

    try {
      const upload = await photoUploadAction(artifactId)
      const uploadBody = new FormData()
      uploadBody.append('cacheControl', '31536000')
      uploadBody.append('', preparedPhoto)
      const uploadResponse = await fetch(upload.signedUrl, {
        method: 'PUT',
        headers: { 'x-upsert': 'false' },
        body: uploadBody,
      })

      if (!uploadResponse.ok) {
        throw new Error(`Photo storage returned ${uploadResponse.status}.`)
      }

      formData.delete('photo')
      formData.set('photo_path', upload.path)
      formData.set('photo_signature', upload.signature)
      setPhotoMessage('Photo uploaded. Saving chapter…')
      formAction(formData)
    } catch (error) {
      console.error('Direct chapter photo upload failed', error)
      setPhotoMessage(
        'The photo upload could not connect. Please check your signal and try again.',
      )
    } finally {
      setUploadingPhoto(false)
    }
  }

  const preparePhoto = async (file: File | undefined) => {
    const selection = ++photoSelection.current
    setPreparedPhoto(null)
    setPhotoMessage(null)

    if (!file) return

    setPreparingPhoto(true)

    try {
      const optimized = await optimizeChapterPhoto(file)
      if (selection !== photoSelection.current) return

      setPreparedPhoto(optimized)
      setPhotoMessage(
        optimized.size < file.size
          ? `Ready — automatically reduced from ${formatPhotoSize(file.size)} to ${formatPhotoSize(optimized.size)}.`
          : `Ready — ${formatPhotoSize(optimized.size)}.`,
      )
    } catch {
      if (selection !== photoSelection.current) return
      setPhotoMessage(
        'This photo could not be prepared. Please choose another photo.',
      )
    } finally {
      if (selection === photoSelection.current) setPreparingPhoto(false)
    }
  }

  return (
    <form
      action={submitAction}
      className="space-y-6"
      noValidate
    >
      <input type="hidden" name="artifact_id" value={artifactId} />
      <div className="absolute -left-[10000px]" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input
          id="website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div>
        <label
          htmlFor="event"
          className="mb-2 block text-sm font-semibold text-zinc-200"
        >
          Chapter location
        </label>
        <input
          id="event"
          name="event"
          maxLength={120}
          disabled={pending}
          defaultValue={state.values.event}
          aria-invalid={Boolean(state.fieldErrors?.event)}
          aria-describedby={describedBy('event')}
          className={fieldClassName}
          placeholder="Where did this chapter take place?"
        />
        <FieldError field="event" state={state} />
      </div>

      <div>
        <label
          htmlFor="traveler_name"
          className="mb-2 block text-sm font-semibold text-zinc-200"
        >
          Traveler name
        </label>
        <input
          id="traveler_name"
          name="traveler_name"
          maxLength={80}
          disabled={pending}
          defaultValue={state.values.traveler_name}
          aria-invalid={Boolean(state.fieldErrors?.traveler_name)}
          aria-describedby={describedBy('traveler_name')}
          className={fieldClassName}
          placeholder="What should future travelers call you?"
        />
        <FieldError field="traveler_name" state={state} />
      </div>

      <div>
        <label
          htmlFor="instagram_handle"
          className="mb-2 block text-sm font-semibold text-zinc-200"
        >
          Instagram username <span className="text-zinc-500">(optional)</span>
        </label>
        <input
          id="instagram_handle"
          name="instagram_handle"
          maxLength={31}
          disabled={pending}
          defaultValue={state.values.instagram_handle}
          aria-invalid={Boolean(state.fieldErrors?.instagram_handle)}
          aria-describedby={
            describedBy('instagram_handle') || 'instagram-disclosure'
          }
          className={fieldClassName}
          placeholder="@your_username"
          autoCapitalize="none"
          autoCorrect="off"
        />
        <p id="instagram-disclosure" className="mt-2 text-sm text-zinc-500">
          If supplied, this username will be published with your chapter.
        </p>
        <FieldError field="instagram_handle" state={state} />
      </div>

      <div>
        <label
          htmlFor="story"
          className="mb-2 block text-sm font-semibold text-zinc-200"
        >
          Tell the story <span className="text-yellow-400">*</span>
        </label>
        <textarea
          id="story"
          name="story"
          required
          minLength={20}
          maxLength={2_000}
          disabled={pending}
          defaultValue={state.values.story}
          aria-invalid={Boolean(state.fieldErrors?.story)}
          aria-describedby={describedBy('story')}
          className={`${fieldClassName} min-h-48`}
          placeholder="What happened? Who did you meet? How did this artifact find you?"
        />
        <FieldError field="story" state={state} />
      </div>

      <div>
        <label
          htmlFor="photo"
          className="mb-2 block text-sm font-semibold text-zinc-200"
        >
          Chapter photo <span className="text-zinc-500">(optional)</span>
        </label>
        <input
          id="photo"
          name="photo"
          type="file"
          accept="image/*"
          disabled={pending || preparingPhoto || uploadingPhoto}
          onChange={(event) => {
            void preparePhoto(event.currentTarget.files?.[0])
          }}
          aria-invalid={Boolean(
            state.fieldErrors?.photo ||
              photoMessage?.startsWith('This') ||
              photoMessage?.startsWith('The'),
          )}
          aria-describedby={
            state.fieldErrors?.photo?.length ? 'photo-error' : 'photo-help'
          }
          className={`${fieldClassName} cursor-pointer file:mr-4 file:rounded-lg file:border-0 file:bg-yellow-500 file:px-4 file:py-2 file:font-semibold file:text-black hover:file:bg-yellow-400`}
        />
        <p id="photo-help" className="mt-2 text-sm text-zinc-500">
          Choose a photo from your phone. It will be automatically prepared and
          published beneath your chapter.
        </p>
        {preparingPhoto ? (
          <p className="mt-2 text-sm text-yellow-400" aria-live="polite">
            Preparing photo…
          </p>
        ) : photoMessage ? (
          <p
            className={`mt-2 text-sm ${photoMessage.startsWith('This') || photoMessage.startsWith('The') ? 'text-red-300' : 'text-green-300'}`}
            aria-live="polite"
          >
            {photoMessage}
          </p>
        ) : null}
        <FieldError field="photo" state={state} />
      </div>

      <div>
        <label
          htmlFor="next_destination"
          className="mb-2 block text-sm font-semibold text-zinc-200"
        >
          Hoped next destination
        </label>
        <input
          id="next_destination"
          name="next_destination"
          maxLength={160}
          disabled={pending}
          defaultValue={state.values.next_destination}
          aria-invalid={Boolean(state.fieldErrors?.next_destination)}
          aria-describedby={describedBy('next_destination')}
          className={fieldClassName}
          placeholder="Where do you hope this artifact travels next?"
        />
        <FieldError field="next_destination" state={state} />
      </div>

      <div>
        <label
          htmlFor="message_to_future_holders"
          className="mb-2 block text-sm font-semibold text-zinc-200"
        >
          Message to future holders
        </label>
        <textarea
          id="message_to_future_holders"
          name="message_to_future_holders"
          maxLength={500}
          disabled={pending}
          defaultValue={state.values.message_to_future_holders}
          aria-invalid={Boolean(
            state.fieldErrors?.message_to_future_holders,
          )}
          aria-describedby={describedBy('message_to_future_holders')}
          className={`${fieldClassName} min-h-32`}
          placeholder="Leave a message for whoever finds this next..."
        />
        <FieldError field="message_to_future_holders" state={state} />
      </div>

      <div className="rounded-2xl border border-yellow-700/30 bg-black/40 p-5">
        <p className="leading-relaxed text-zinc-400">{notice}</p>
      </div>

      {state.message ? (
        <p
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-red-500/40 bg-red-950/30 p-4 text-red-200"
        >
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={
          pending ||
          preparingPhoto ||
          uploadingPhoto ||
          Boolean(
            photoMessage?.startsWith('This') ||
              photoMessage?.startsWith('The'),
          )
        }
        className="w-full rounded-xl bg-yellow-500 py-5 text-xl font-bold tracking-wide text-black shadow-[0_0_25px_rgba(250,204,21,0.25)] transition hover:bg-yellow-400 disabled:cursor-wait disabled:bg-yellow-700"
      >
        {uploadingPhoto
          ? 'Uploading Photo…'
          : pending
            ? pendingLabel
            : buttonLabel}
      </button>
    </form>
  )
}
