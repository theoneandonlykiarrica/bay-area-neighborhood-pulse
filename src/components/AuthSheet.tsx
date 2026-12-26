import { type FormEvent, useEffect, useState } from 'react'
import { googleEnabled, supabase } from '../lib/supabase.ts'
import { Sheet } from './Sheet.tsx'

type Mode = 'in' | 'up' | 'forgot' | 'reset'
const copy: Record<Mode, { title: string; submit: string }> = {
  in: { title: 'Welcome back', submit: 'Sign in' },
  up: { title: 'Join your neighbors', submit: 'Create account' },
  forgot: { title: 'Reset your password', submit: 'Email me a link' },
  reset: { title: 'Choose a new password', submit: 'Save password' },
}

type Props = { initial: Mode; reason?: string; onLeave?: () => void; onClose: () => void }

export function AuthSheet({ initial, reason, onLeave, onClose }: Props) {
  const [mode, setMode] = useState(initial)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [google, setGoogle] = useState<boolean | null>(initial === 'reset' ? false : null)
  useEffect(() => {
    if (google === null) void googleEnabled().then(setGoogle)
  }, [google])

  async function withGoogle() {
    setBusy(true)
    setError('')
    onLeave?.()
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })
    if (error) {
      setBusy(false)
      setError(error.message)
    }
  }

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

  if (google !== false) {
    return (
      <Sheet label="Sign in" onClose={onClose}>
        <h2>Sign in</h2>
        <p>{reason ?? 'Keep your saved list, comment on places and share new ones.'}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="button outline wide" disabled={busy || !google} onClick={() => void withGoogle()}>
          <GoogleLogo /> {busy ? 'Opening Google…' : 'Continue with Google'}
        </button>
        <small>You'll pick a username next. Neighbors never see your real name or email.</small>
      </Sheet>
    )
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

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}
