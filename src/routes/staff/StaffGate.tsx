import { useState, type FormEvent } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { Logo } from '../../components/ui'
import { getClient, LIVE, useSync } from '../../lib/backend'

export default function StaffGate() {
  const { state, staff } = useSync()
  const { pathname } = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!LIVE || staff) return <Outlet />

  async function signIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      const client = await getClient()
      const result = await client.auth.signInWithPassword({
        email: String(form.get('email')).trim(),
        password: String(form.get('password')),
      })
      if (result.error || String(result.data.user?.app_metadata.preserve_staff) !== 'true') {
        if (!result.error) await client.auth.signOut({ scope: 'local' })
        setError('Sign in with the staff account for this demo.')
      }
    } catch {
      setError('Could not reach the sign-in server. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="paper-bg grid min-h-dvh place-items-center p-5">
      <form onSubmit={signIn} className="card w-full max-w-sm space-y-4 p-6">
        <Logo />
        <h1 className="font-display text-2xl font-extrabold text-indigo">{pathname.startsWith('/stage') ? 'Presenter sign-in' : 'Kitchen sign-in'}</h1>
        <label className="block text-sm font-semibold">
          Staff email
          <input name="email" type="email" required autoComplete="username" className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base" />
        </label>
        <label className="block text-sm font-semibold">
          Password
          <input name="password" type="password" required autoComplete="current-password" className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base" />
        </label>
        {(error || state === 'offline') && <p role="alert" className="text-sm text-chili">{error || 'Could not connect to the shared demo.'}</p>}
        <button disabled={busy} className="tap w-full rounded-xl bg-indigo px-4 py-3 font-bold text-white disabled:opacity-60">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <Link to="/" className="block text-sm font-semibold text-indigo">Back to student app</Link>
      </form>
    </main>
  )
}
