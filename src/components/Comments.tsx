import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { since } from '../lib/format.ts'
import { supabase, tabStore } from '../lib/supabase.ts'

type Comment = { id: string; username: string; body: string; created_at: string; mine: boolean }
export type Viewer = { signedIn: boolean; username: string | null; isOwner: boolean; askForUsername: () => void }

const DRAFT_KEY = 'np.comment'

type Props = { listingId: string; viewer: Viewer; askToSignIn: (reason: string) => void }

export function Comments({ listingId, viewer, askToSignIn }: Props) {
  const [comments, setComments] = useState<Comment[] | null>(null)
  const [body, setBody] = useState(() => {
    const draft = tabStore.get<{ listingId: string; body: string }>(DRAFT_KEY)
    return draft?.listingId === listingId ? draft.body : ''
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reported, setReported] = useState<string[]>([])

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('listing_comments', { p_listing: listingId })
    if (error) setError("We couldn't load comments.")
    else setComments(data as Comment[])
  }, [listingId])
  useEffect(() => {
    void load()
  }, [load, viewer.signedIn, viewer.username])

  useEffect(() => tabStore.set(DRAFT_KEY, { listingId, body }), [listingId, body])

  async function run(action: PromiseLike<{ error: { code: string; message: string } | null }>) {
    setBusy(true)
    setError('')
    const { error } = await action
    setBusy(false)
    if (error) setError(error.code === 'P0001' ? error.message : "That didn't go through. Please try again.")
    return !error
  }

  async function post(e: FormEvent) {
    e.preventDefault()
    if (!viewer.signedIn) return askToSignIn('Sign in to comment. Neighbors only see your username.')
    if (!viewer.username) return viewer.askForUsername()
    if (await run(supabase.rpc('add_comment', { p_listing: listingId, p_body: body }))) {
      setBody('')
      await load()
    }
  }
  async function remove(c: Comment) {
    if (!window.confirm('Delete this comment?')) return
    if (await run(supabase.rpc('delete_comment', { p_comment: c.id }))) await load()
  }
  async function report(c: Comment) {
    if (!viewer.signedIn) return askToSignIn('Sign in to report a comment.')
    if (await run(supabase.rpc('report_comment', { p_comment: c.id }))) setReported((all) => [...all, c.id])
  }

  return (
    <section className="comments" aria-label="Comments">
      <h3>Comments{comments?.length ? ` (${comments.length})` : ''}</h3>
      {comments?.length === 0 && <p className="hint">No comments yet. Been here? Share what it was like.</p>}
      {!!comments?.length && (
        <ul>
          {comments.map((c) => (
            <li key={c.id}>
              <p className="byline"><strong>{c.username}</strong> <small>{since(c.created_at)}</small></p>
              <p className="lines">{c.body}</p>
              {!c.mine && (reported.includes(c.id)
                ? <small role="status">Reported. Thank you.</small>
                : <button type="button" className="text-button quiet" disabled={busy} onClick={() => void report(c)}>Report</button>)}
              {(c.mine || viewer.isOwner) && (
                <button type="button" className="text-button quiet" disabled={busy} onClick={() => void remove(c)}>Delete</button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form className="form" onSubmit={post}>
        <label>
          Add a comment
          <textarea required rows={2} maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} />
          <small>Everyone can read this. Leave out personal details.</small>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" disabled={busy || !body.trim()}>Post comment</button>
      </form>
    </section>
  )
}
