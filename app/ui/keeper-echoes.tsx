'use client'

import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import {
  createKeeperEcho,
  unlockKeeperEchoes,
  type KeeperEchoState,
  type KeeperUnlockState,
} from '@/app/echoes/actions'
import type { KeeperScope } from '@/lib/data'

type KeeperEcho = {
  created_at: string
  echo: string
  id: string
  keeper_label: string | null
  story_id: string
}

type KeeperEchoContextValue = {
  artifactId: string
  keeperCode: string
  scope: KeeperScope
  unlocked: boolean
}

const KeeperEchoContext = createContext<KeeperEchoContextValue | null>(null)

const initialKeeperUnlockState: KeeperUnlockState = {
  status: 'idle',
}

const initialKeeperEchoState: KeeperEchoState = {
  status: 'idle',
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeZone: 'UTC',
})

function useKeeperEchoContext() {
  const context = useContext(KeeperEchoContext)
  if (!context) throw new Error('Keeper Echo context is unavailable.')
  return context
}

function KeeperEchoAccessForm({
  artifactId,
  scope,
  setKeeperCode,
}: {
  artifactId: string
  scope: KeeperScope
  setKeeperCode: (code: string) => void
}) {
  const unlockAction = useMemo(
    () => unlockKeeperEchoes.bind(null, scope, artifactId),
    [artifactId, scope],
  )
  const [state, formAction, pending] = useActionState<KeeperUnlockState, FormData>(
    unlockAction,
    initialKeeperUnlockState,
  )

  useEffect(() => {
    if (state.status === 'unlocked' && state.code) {
      setKeeperCode(state.code)
    }
  }, [setKeeperCode, state])

  return (
    <form action={formAction} className="mt-5 grid gap-3 md:grid-cols-[1fr_auto]">
      <div className="absolute -left-[10000px]" aria-hidden="true">
        <label htmlFor={`${scope}-keeper-website`}>Website</label>
        <input
          id={`${scope}-keeper-website`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <label className="sr-only" htmlFor={`${scope}-${artifactId}-keeper-code`}>
        Keeper Code
      </label>
      <input
        id={`${scope}-${artifactId}-keeper-code`}
        name="keeper_code"
        disabled={pending}
        autoCapitalize="characters"
        autoCorrect="off"
        placeholder="ABCD-EFGH"
        className="rounded-xl border border-yellow-700/40 bg-black/50 p-4 text-white placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none disabled:opacity-60"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-yellow-500 px-6 py-4 font-bold text-black transition hover:bg-yellow-400 disabled:cursor-wait disabled:bg-yellow-700"
      >
        {pending ? 'Unlocking…' : 'Unlock Echoes'}
      </button>
      {state.message ? (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={`md:col-span-2 ${state.status === 'error' ? 'text-red-300' : 'text-green-300'}`}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  )
}

export function KeeperEchoProvider({
  artifactId,
  children,
  scope,
}: {
  artifactId: string
  children: ReactNode
  scope: KeeperScope
}) {
  const [keeperCode, setKeeperCode] = useState('')
  const unlocked = Boolean(keeperCode)

  const contextValue = useMemo(
    () => ({
      artifactId,
      keeperCode,
      scope,
      unlocked,
    }),
    [artifactId, keeperCode, scope, unlocked],
  )

  return (
    <KeeperEchoContext.Provider value={contextValue}>
      <section
        id="keeper-echo-access"
        className="mb-8 scroll-mt-8 rounded-2xl border border-yellow-700/40 bg-black/40 p-6"
      >
        <p className="mb-2 text-sm uppercase tracking-[0.3em] text-yellow-400">
          Keeper Echo Access
        </p>
        <h2 className="mb-3 font-serif text-3xl text-white">
          Were you a previous keeper?
        </h2>
        <p className="leading-relaxed text-zinc-300">
          If you saved a chapter for this relic, you received a Keeper Code.
          Enter it here to leave Echoes on past and future chapters.
        </p>
        {unlocked ? (
          <p className="mt-5 rounded-xl border border-green-500/30 bg-green-950/20 p-4 text-green-300">
            Echoes unlocked for this relic.
          </p>
        ) : (
          <KeeperEchoAccessForm
            artifactId={artifactId}
            scope={scope}
            setKeeperCode={setKeeperCode}
          />
        )}
      </section>
      {children}
    </KeeperEchoContext.Provider>
  )
}

function KeeperEchoForm({ storyId }: { storyId: string }) {
  const { artifactId, keeperCode, scope } = useKeeperEchoContext()
  const echoAction = useMemo(
    () => createKeeperEcho.bind(null, scope, artifactId, storyId),
    [artifactId, scope, storyId],
  )
  const [state, formAction, pending] = useActionState<KeeperEchoState, FormData>(
    echoAction,
    initialKeeperEchoState,
  )

  useEffect(() => {
    if (state.status !== 'success') return

    const refresh = window.setTimeout(() => {
      window.location.reload()
    }, 700)

    return () => window.clearTimeout(refresh)
  }, [state.status])

  return (
    <form action={formAction} className="mt-5 space-y-3">
      <input type="hidden" name="keeper_code" value={keeperCode} />
      <div className="absolute -left-[10000px]" aria-hidden="true">
        <label htmlFor={`${scope}-${storyId}-echo-website`}>Website</label>
        <input
          id={`${scope}-${storyId}-echo-website`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <label
        htmlFor={`${scope}-${storyId}-echo`}
        className="text-sm font-semibold text-zinc-200"
      >
        Leave an Echo
      </label>
      <textarea
        id={`${scope}-${storyId}-echo`}
        name="echo"
        required
        maxLength={500}
        disabled={pending || state.status === 'success'}
        placeholder="Leave a short note for the other keepers of this relic…"
        className="min-h-28 w-full rounded-xl border border-yellow-700/40 bg-black/50 p-4 text-white placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none disabled:opacity-60"
      />
      {state.message ? (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={state.status === 'error' ? 'text-red-300' : 'text-green-300'}
        >
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || state.status === 'success'}
        className="rounded-xl bg-yellow-500 px-5 py-3 font-bold text-black transition hover:bg-yellow-400 disabled:cursor-wait disabled:bg-yellow-700"
      >
        {pending ? 'Adding Echo…' : 'Add Echo'}
      </button>
    </form>
  )
}

export function KeeperEchoThread({
  echoes,
  storyId,
}: {
  echoes: KeeperEcho[]
  storyId: string
}) {
  const { unlocked } = useKeeperEchoContext()

  return (
    <section className="mt-6 border-t border-yellow-700/20 pt-5">
      <p className="mb-3 text-xs uppercase tracking-[0.25em] text-yellow-500">
        Keeper Echoes
      </p>
      {echoes.length === 0 ? (
        <p className="text-zinc-500">
          No Echoes have been left for this chapter yet.
        </p>
      ) : (
        <div className="space-y-3">
          {echoes.map((echo) => (
            <article
              key={echo.id}
              className="rounded-xl border border-yellow-700/20 bg-black/40 p-4"
            >
              <p className="whitespace-pre-wrap leading-relaxed text-zinc-300">
                {echo.echo}
              </p>
              <p className="mt-3 text-xs uppercase tracking-[0.2em] text-zinc-500">
                {echo.keeper_label || 'Past Keeper'} ·{' '}
                {dateFormatter.format(new Date(echo.created_at))}
              </p>
            </article>
          ))}
        </div>
      )}
      {unlocked ? (
        <KeeperEchoForm storyId={storyId} />
      ) : (
        <p className="mt-4 text-sm text-zinc-500">
          Enter your Keeper Code above to add an Echo.
        </p>
      )}
    </section>
  )
}
