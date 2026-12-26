import { type FormEvent, useState } from 'react'
import { supabase } from '../lib/supabase.ts'
import { Sheet } from './Sheet.tsx'

type Mode = 'in' | 'up' | 'forgot' | 'reset'
const copy: Record<Mode, { title: string; submit: string }> = {
  in: { title: 'Welcome back', submit: 'Sign in' },
  up: { title: 'Join your neighbors', submit: 'Create account' },
  forgot: { title: 'Reset your password', submit: 'Email me a link' },
  reset: { title: 'Choose a new password', submit: 'Save password' },
}

export function AuthSheet({ initial, reason, onClose }: { initial: Mode; reason?: string; onClose: () => void }) {
  const [mode, setMode] = useState(initial)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const redirect = window.location.origin
    const { auth } = supabase
    let failure: { message: string } | null
    let wait = false
    if (mode === 'in') {
      failure = (await auth.signInWithPassword({ email, password })).error
    } else if (mode === 'up') {
      const res = await auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
      failure = res.error
      wait = !res.data.session
    } else if (mode === 'forgot') {
      failure = (await auth.resetPasswordForEmail(email, { redirectTo: redirect })).error
      wait = true
    } else {
      failure = (await auth.updateUser({ password })).error
    }
    setBusy(false)
    if (failure) setError(failure.message)
    else if (wait) setSent(true)
    else onClose()
  }
  const go = (m: Mode) => {
    setMode(m)
    setError('')
  }

  return (
    <Sheet label={copy[mode].title} onClose={onClose}>
      <h2>{sent ? 'Check your email' : copy[mode].title}</h2>
      {sent ? (
        <p>We sent a link to {email}. Open it on this device to continue.</p>
      ) : (
        <form className="form" onSubmit={submit}>
          {reason && <p>{reason}</p>}
          {mode !== 'reset' && (
            <label>
              Email
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
          )}
          {mode !== 'forgot' && (
            <label>
              Password
              <input
                type="password"
                required
                minLength={mode === 'in' ? undefined : 8}
                autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {mode !== 'in' && <small>At least 8 characters.</small>}
            </label>
          )}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button wide" disabled={busy}>{busy ? 'One moment…' : copy[mode].submit}</button>
          {mode !== 'reset' && (
            <div className="links">
              <button type="button" className="text-button" onClick={() => go(mode === 'in' ? 'up' : 'in')}>
                {mode === 'in' ? 'Create an account' : 'Sign in instead'}
              </button>
              {mode === 'in' && (
                <button type="button" className="text-button quiet" onClick={() => go('forgot')}>Forgot password?</button>
              )}
            </div>
          )}
        </form>
      )}
    </Sheet>
  )
}
