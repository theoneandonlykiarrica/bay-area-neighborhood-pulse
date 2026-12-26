import type { User } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { allRows, type Listing } from '../../supabase/functions/_shared/domain.ts'
import { LISTING_COLUMNS, supabase } from './supabase.ts'

const SAVED_KEY = 'np.saved'

function localSaved(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]')
    return Array.isArray(ids) ? ids : []
  } catch {
    return []
  }
}

export function useUser() {
  const [user, setUser] = useState<User | null>(null)
  const [recovering, setRecovering] = useState(false)
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser((prev) => (prev?.id === session?.user.id ? prev : (session?.user ?? null)))
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return { user, recovering, doneRecovering: useCallback(() => setRecovering(false), []) }
}

export type Account = { username: string | null; is_owner: boolean }

/** Null until loaded, and while signed out. */
export function useAccount(user: User | null) {
  const [loaded, setLoaded] = useState<{ userId: string; account: Account } | null>(null)
  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    let current = true
    void supabase.rpc('my_account').single().then(({ data }) => {
      if (current && data) setLoaded({ userId, account: data as Account })
    })
    return () => {
      current = false
    }
  }, [userId])
  const setUsername = useCallback(
    (username: string) => setLoaded((prev) => prev && { ...prev, account: { ...prev.account, username } }),
    [],
  )
  return { account: loaded && loaded.userId === userId ? loaded.account : null, setUsername }
}

export function useListings() {
  const [listings, setListings] = useState<Listing[] | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(async () => {
    setFailed(false)
    try {
      setListings(await allRows<Listing>((from, to) =>
        supabase.from('active_listings').select(LISTING_COLUMNS).order('last_verified_at', { ascending: false }).order('id').range(from, to)))
    } catch {
      setFailed(true)
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])
  const patch = useCallback(
    (id: string, change: Partial<Listing>) =>
      setListings((all) => all?.map((l) => (l.id === id ? { ...l, ...change } : l)) ?? null),
    [],
  )
  return { listings, failed, load, patch }
}

/** Saved ids live in this browser for guests, and in the profile once signed in. */
export function useSaved(user: User | null, onError: (message: string) => void) {
  const [saved, setSaved] = useState<string[]>(localSaved)
  const userId = user?.id

  useEffect(() => {
    if (!userId) {
      setSaved(localSaved())
      return
    }
    let current = true
    void (async () => {
      const guest = localSaved()
      for (const listing_id of guest) {
        const { error } = await supabase.from('saved_listings').insert({ listing_id })
        // 23505: already saved. 23503: the listing is gone.
        if (error && error.code !== '23505' && error.code !== '23503') return onError("We couldn't sync your saved list.")
      }
      localStorage.removeItem(SAVED_KEY)
      const { data, error } = await supabase.from('saved_listings').select('listing_id').order('created_at', { ascending: false })
      if (!current) return
      if (error) onError("We couldn't load your saved list.")
      else setSaved(data.map((r) => r.listing_id as string))
    })()
    return () => {
      current = false
    }
  }, [userId, onError])

  const toggle = useCallback(
    async (id: string) => {
      const adding = !saved.includes(id)
      const next = adding ? [id, ...saved] : saved.filter((x) => x !== id)
      setSaved(next)
      if (!userId) {
        localStorage.setItem(SAVED_KEY, JSON.stringify(next))
        return true
      }
      const table = supabase.from('saved_listings')
      const { error } = adding ? await table.insert({ listing_id: id }) : await table.delete().eq('listing_id', id)
      if (error && error.code !== '23505') {
        setSaved(saved)
        onError("That didn't save. Please try again.")
        return false
      }
      return true
    },
    [saved, userId, onError],
  )
  return { saved, toggle }
}
