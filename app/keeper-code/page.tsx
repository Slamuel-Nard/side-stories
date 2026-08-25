import Link from 'next/link'

import { KeeperCodeForm } from '@/app/keeper-code/keeper-code-form'

export const metadata = {
  title: 'Keeper Code',
  description:
    'Use a Side Stories Keeper Code to find an artifact again and unlock Echoes.',
}

export default function KeeperCodePage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-yellow-950 via-black to-black p-6 text-white">
      <nav className="mx-auto mb-6 max-w-3xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm uppercase tracking-[0.25em] text-yellow-500 transition hover:text-yellow-300"
        >
          ✦ Archive
        </Link>
      </nav>

      <KeeperCodeForm />
    </main>
  )
}
