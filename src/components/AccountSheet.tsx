import { type FormEvent, useState } from 'react'
import { supabase, tabStore } from '../lib/supabase.ts'
import { Sheet } from './Sheet.tsx'

type Props = { username: string | null; onSaved: (username: string) => void; onClose: () => void }

export function AccountSheet({ username, onSaved, onClose }: Props) {
  const [name, setName] = useState(username ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const title = username ? 'Your account' : 'Choose a username'

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { data, error } = await supabase.rpc('set_username', { p_username: name })
    setBusy(false)
    if (error) return setError(error.code === 'P0001' ? error.message : "That didn't save. Please try again.")
    onSaved(data as string)
    onClose()
  }

  /** Reloads so the next person on this device can't see unsent drafts. */
  async function signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) return setError("That didn't sign you out. Please try again.")
    tabStore.clear()
    window.location.reload()
  }

  return (
    <Sheet label={title} onClose={onClose}>
      <h2>{title}</h2>
      <form className="form" onSubmit={submit}>
        <label>
          Username
          <input
            required
            minLength={3}
            maxLength={20}
            pattern="[A-Za-z0-9_]+"
            title="Letters, numbers and underscores"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <small>This is the only name neighbors see. Your real name and email stay private.</small>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button wide" disabled={busy || name.trim() === username}>{busy ? 'One moment…' : 'Save username'}</button>
      </form>
      <button type="button" className="text-button quiet" onClick={() => void signOut()}>Sign out</button>
    </Sheet>
  )
}
