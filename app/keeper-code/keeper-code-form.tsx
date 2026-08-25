'use client'

import { useActionState } from 'react'
import Link from 'next/link'

import {
  lookUpKeeperCode,
  type KeeperCodeLookupState,
} from '@/app/keeper-code/actions'

const inputClassName =
  'w-full rounded-xl border border-yellow-700/40 bg-black/50 p-4 text-white placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60'

const initialKeeperCodeLookupState: KeeperCodeLookupState = {
  status: 'idle',
  values: {
    artifactId: '',
    keeperCode: '',
  },
}

export function KeeperCodeForm() {
  const [state, formAction, pending] = useActionState(
    lookUpKeeperCode,
    initialKeeperCodeLookupState,
  )

  return (
    <section className="mx-auto max-w-3xl rounded-3xl border-2 border-yellow-600 bg-zinc-950 p-6 shadow-2xl md:p-8">
      <div className="mb-8 text-center">
        <p className="mb-4 text-sm uppercase tracking-[0.35em] text-yellow-400">
          Keeper Code Access
        </p>
        <h1 className="font-serif text-5xl font-bold text-yellow-400 md:text-6xl">
          Find Your Relic Again
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-zinc-300">
          Your Keeper Code does not edit your chapter or open an account. It
          proves you were a previous holder, unlocks Echoes, and helps you get
          back to the artifact’s story.
        </p>
      </div>

      <form action={formAction} className="space-y-5">
        <div className="absolute -left-[10000px]" aria-hidden="true">
          <label htmlFor="keeper-code-website">Website</label>
          <input
            id="keeper-code-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <div>
          <label
            htmlFor="artifact-id"
            className="mb-2 block text-sm font-semibold text-zinc-200"
          >
            Artifact ID
          </label>
          <input
            id="artifact-id"
            name="artifact_id"
            disabled={pending}
            autoCapitalize="characters"
            autoCorrect="off"
            defaultValue={state.values.artifactId}
            className={inputClassName}
            placeholder="M-0001"
          />
        </div>

        <div>
          <label
            htmlFor="keeper-code"
            className="mb-2 block text-sm font-semibold text-zinc-200"
          >
            Keeper Code
          </label>
          <input
            id="keeper-code"
            name="keeper_code"
            disabled={pending}
            autoCapitalize="characters"
            autoCorrect="off"
            defaultValue={state.values.keeperCode}
            className={inputClassName}
            placeholder="ABCD-EFGH"
          />
        </div>

        {state.message ? (
          <p
            role={state.status === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border p-4 text-sm leading-relaxed ${
              state.status === 'error'
                ? 'border-red-500/40 bg-red-950/50 text-red-200'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            {state.message}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-xl bg-yellow-500 px-6 py-4 text-lg font-bold text-black transition hover:bg-yellow-400 disabled:cursor-wait disabled:bg-yellow-700"
        >
          {pending ? 'Checking Code…' : 'Check Keeper Code'}
        </button>
      </form>

      {state.status === 'success' ? (
        <div className="mt-8 rounded-2xl border border-yellow-700/40 bg-black/40 p-5">
          <p className="mb-2 text-sm uppercase tracking-[0.25em] text-yellow-500">
            {state.scope === 'alpha' ? 'Alpha Relic' : 'Relic Found'}
          </p>
          <h2 className="font-serif text-3xl text-white">
            {state.artifactName} · {state.artifactId}
          </h2>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {state.archiveHref ? (
              <Link
                href={state.archiveHref}
                className="rounded-xl bg-yellow-500 px-5 py-4 text-center font-bold text-black transition hover:bg-yellow-400"
              >
                View Artifact Story
              </Link>
            ) : null}
            {state.echoHref ? (
              <Link
                href={state.echoHref}
                className="rounded-xl border border-yellow-500/60 px-5 py-4 text-center font-bold text-yellow-200 transition hover:border-yellow-300 hover:text-yellow-100"
              >
                Unlock Echoes
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {[
          [
            'Follow',
            'Use the artifact story link to see where the card goes next.',
          ],
          [
            'Echo',
            'Use the Keeper Code to leave short notes on chapters from this relic.',
          ],
          [
            'Text alerts',
            'After logging a chapter, opt into texts so the link comes back to you automatically.',
          ],
        ].map(([title, text]) => (
          <div
            key={title}
            className="rounded-2xl border border-yellow-700/30 bg-black/40 p-5"
          >
            <p className="mb-2 text-sm uppercase tracking-[0.25em] text-yellow-500">
              {title}
            </p>
            <p className="text-sm leading-relaxed text-zinc-400">{text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
