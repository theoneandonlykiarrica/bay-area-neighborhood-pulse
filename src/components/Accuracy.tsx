import { Check, Flag } from 'lucide-react'
import { useState } from 'react'
import type { Listing } from '../../supabase/functions/_shared/domain.ts'
import { supabase } from '../lib/supabase.ts'

type Step = 'ask' | 'verified' | 'note' | 'flagged'

type Props = {
  listing: Listing
  signedIn: boolean
  askToSignIn: (reason: string) => void
  onChange: (id: string, change: Partial<Listing>) => void
}

export function Accuracy({ listing, signedIn, askToSignIn, onChange }: Props) {
  const [step, setStep] = useState<Step>('ask')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const target = { p_listing: listing.id }

  async function run(action: () => PromiseLike<{ error: unknown }>, next: Step) {
    if (!signedIn) return askToSignIn('Sign in to confirm or flag a listing. It keeps these reports trustworthy.')
    setBusy(true)
    setError(false)
    const { error } = await action()
    setBusy(false)
    if (error) setError(true)
    else setStep(next)
  }
  const verify = () =>
    run(async () => {
      const res = await supabase.rpc('verify_listing', target)
      if (!res.error) onChange(listing.id, { last_verified_at: res.data })
      return res
    }, 'verified')
  const flag = () =>
    run(async () => {
      const res = await supabase.rpc('flag_listing', target)
      if (!res.error) onChange(listing.id, { flag_count: res.data })
      return res
    }, 'note')
  const sendNote = () => run(() => supabase.rpc('add_flag_note', { ...target, p_note: note }), 'flagged')

  return (
    <div className="accuracy" aria-live="polite">
      {step === 'ask' && (
        <>
          <span>Still accurate?</span>
          <button type="button" className="text-button" disabled={busy} onClick={verify}>
            <Check size={16} /> {listing.type === 'event' ? "Yes, it's on" : 'Yes, Open'}
          </button>
          <button type="button" className="text-button quiet" disabled={busy} onClick={flag}>
            <Flag size={15} /> Flag Change
          </button>
        </>
      )}
      {step === 'verified' && <span className="thanks">Thank you. Your neighbors will see this was checked today.</span>}
      {step === 'note' && (
        <form
          className="note"
          onSubmit={(e) => {
            e.preventDefault()
            void sendNote()
          }}
        >
          <label htmlFor={`note-${listing.id}`}>Flagged. What changed?</label>
          <textarea
            id={`note-${listing.id}`}
            autoFocus
            rows={2}
            maxLength={500}
            value={note}
            placeholder="e.g., now closes at 4 PM on Fridays"
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="row">
            <button className="button small" disabled={busy || !note.trim()}>Send note</button>
            <button type="button" className="text-button quiet" onClick={() => setStep('flagged')}>Skip</button>
          </div>
        </form>
      )}
      {step === 'flagged' && <span className="thanks">Thank you. We recorded the change.</span>}
      {error && <span className="error" role="alert">That didn't go through. Please try again.</span>}
    </div>
  )
}
