'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'

import { findArtifactArchive, normalizeArtifactSerial } from '@/lib/artifact-catalog'

export function ArtifactSearch({ artifactIds }: { artifactIds: string[] }) {
  const router = useRouter()
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const href = findArtifactArchive(value, artifactIds)
    if (!href) {
      setError(normalizeArtifactSerial(value)
        ? 'We couldn’t find that serial number. Check the letters and numbers on your card.'
        : 'Enter a card serial number, such as F-0015. Include the letter and number.')
      return
    }
    setError('')
    startTransition(() => router.push(href))
  }

  return (
    <form
      role="search"
      aria-label="Find a card’s story"
      onSubmit={search}
      aria-busy={pending}
      className="rounded-2xl border border-yellow-600/50 bg-black/60 p-6"
    >
      <label htmlFor="artifact-serial" className="mb-2 block text-lg font-semibold text-yellow-300">
        Find your card by serial number
      </label>
      <p id="artifact-search-help" className="mb-4 text-sm leading-relaxed text-zinc-300">
        Follow your card’s journey. Search opens its read-only story, not the chapter form.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="artifact-serial"
          name="serial"
          type="search"
          value={value}
          onChange={(event) => { setValue(event.target.value); setError('') }}
          placeholder="e.g. F-0015"
          maxLength={32}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={`artifact-search-help${error ? ' artifact-search-status' : ''}`}
          className="min-w-0 flex-1 rounded-xl border border-yellow-700/60 bg-zinc-950 px-4 py-3 text-base text-white placeholder:text-zinc-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300"
        />
        <button
          type="submit"
          disabled={pending}
          className="cursor-pointer rounded-xl bg-yellow-500 px-6 py-3 font-bold text-black transition hover:bg-yellow-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300 disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? 'Opening…' : 'View Story'}
        </button>
      </div>
      <p id="artifact-search-status" role="status" className="mt-3 text-sm text-yellow-200">
        {error || (pending ? 'Opening the read-only archive…' : '')}
      </p>
    </form>
  )
}
