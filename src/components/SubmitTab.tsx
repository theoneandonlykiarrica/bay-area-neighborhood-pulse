import { Camera, X } from 'lucide-react'
import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from 'react'
import {
  AREAS,
  COUNTIES,
  CATEGORIES,
  type HoursRow,
  MAX_HOURS_ROWS,
  PHONE_PATTERN,
  sfLocalToIso,
  sfTimeExists,
  STORED_TAGS,
} from '../../supabase/functions/_shared/domain.ts'
import { since } from '../lib/format.ts'
import { callFunction, supabase, tabStore } from '../lib/supabase.ts'

type Extracted = {
  type: 'resource' | 'event'
  title: string
  category: string | null
  city: string | null
  neighborhood: string | null
  address: string
  phone: string
  transit_note: string
  cost: string
  eligibility: string
  schedule_text: string
  hours: HoursRow[]
  event_start_local: string | null
  event_end_local: string | null
  what_to_know: string[]
  tags: string[]
  source_url: string | null
}

const blank = {
  type: 'resource' as 'resource' | 'event',
  title: '',
  category: '',
  city: '',
  neighborhood: '',
  address: '',
  phone: '',
  transit_note: '',
  cost: 'Free',
  schedule_text: '',
  hours: [] as HoursRow[],
  start: '',
  end: '',
  eligibility: '',
  bring: '',
  rules: '',
  tags: [] as string[],
  source_url: '',
}
type Draft = typeof blank
type Sent = { id: string; title: string; status: 'pending' | 'approved' | 'rejected'; created_at: string }

const STATUS: Record<Sent['status'], string> = { pending: 'Waiting for review', approved: 'Published', rejected: 'Not published' }
const DRAFT_KEY = 'np.draft'
const PHOTO_KEY = 'np.photo'

const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const flip = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

async function shrinkPhoto(file: File) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

function problemWith(d: Draft) {
  if (d.type === 'event') {
    if ([d.start, d.end].some((t) => t && !sfTimeExists(t))) return "That time doesn't exist because clocks spring forward then. Pick another time."
    const start = sfLocalToIso(d.start)
    if (Date.parse(d.end ? sfLocalToIso(d.end) : start) < Date.now()) return 'That event date has already passed.'
    if (d.end && sfLocalToIso(d.end) <= start) return 'The event has to end after it starts.'
  } else if (d.hours.some((h) => !h.days.length || !h.open || !h.close || h.open === h.close)) {
    return 'Pick the days and times for each set of hours, or remove it.'
  }
  return ''
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label>
      {label}
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

type Props = { signedIn: boolean; askToSignIn: (reason: string) => void; onSent: () => void }

export function SubmitTab({ signedIn, askToSignIn, onSent }: Props) {
  const [d, setD] = useState<Draft>(() => ({ ...blank, ...tabStore.get<{ d: Draft }>(DRAFT_KEY)?.d }))
  const [source, setSource] = useState(() => tabStore.get<{ source: string }>(DRAFT_KEY)?.source ?? '')
  const [mine, setMine] = useState<Sent[]>([])
  const [photo, setPhoto] = useState<string | null>(() => tabStore.get(PHOTO_KEY))
  const [busy, setBusy] = useState<'fill' | 'publish' | null>(null)
  const [fillNote, setFillNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [error, setError] = useState('')
  const set = (change: Partial<Draft>) => setD((prev) => ({ ...prev, ...change }))
  const setHours = (i: number, change: Partial<HoursRow>) =>
    set({ hours: d.hours.map((h, j) => (j === i ? { ...h, ...change } : h)) })

  useEffect(() => tabStore.set(DRAFT_KEY, { d, source }), [d, source])
  useEffect(() => tabStore.set(PHOTO_KEY, photo), [photo])

  const loadMine = useCallback(async () => {
    const { data } = await supabase.rpc('my_submissions')
    if (data) setMine(data as Sent[])
  }, [])
  useEffect(() => {
    if (signedIn) void loadMine()
    else setMine([])
  }, [signedIn, loadMine])

  async function choosePhoto(file?: File) {
    if (!file) return
    setFillNote(null)
    try {
      setPhoto(await shrinkPhoto(file))
    } catch {
      setFillNote({ ok: false, text: "We couldn't open that photo. Try a JPEG or PNG." })
    }
  }

  async function quickFill() {
    if (!signedIn) return askToSignIn('Sign in to use AI Quick-Fill.')
    setBusy('fill')
    setFillNote(null)
    try {
      const x = await callFunction<Extracted>('extract-listing', { input: source.trim(), image: photo })
      setD({
        type: x.type,
        title: x.title,
        category: x.category ?? '',
        city: x.city ?? '',
        neighborhood: x.neighborhood ?? '',
        address: x.address,
        phone: x.phone,
        transit_note: x.transit_note,
        cost: x.cost,
        schedule_text: x.schedule_text,
        hours: x.hours,
        start: x.event_start_local ?? '',
        end: x.event_end_local ?? '',
        eligibility: x.eligibility,
        bring: x.what_to_know[0] ?? '',
        rules: x.what_to_know[1] ?? '',
        tags: x.tags,
        source_url: x.source_url ?? '',
      })
      setFillNote({ ok: true, text: 'Filled in below. Please check every field; blank ones were not in the source.' })
    } catch (e) {
      setFillNote({ ok: false, text: (e as Error).message })
    }
    setBusy(null)
  }

  async function publish(e: FormEvent) {
    e.preventDefault()
    const problem = problemWith(d)
    setError(problem)
    if (problem) return
    if (!signedIn) return askToSignIn('Sign in to send this. Your draft will stay right here.')
    setBusy('publish')
    const event = d.type === 'event'
    const { error } = await supabase
      .from('listings')
      .insert({
        type: d.type,
        title: d.title.trim(),
        category: d.category,
        city: d.city,
        neighborhood: d.neighborhood,
        address: d.address.trim(),
        phone: d.phone.trim(),
        transit_note: d.transit_note.trim(),
        cost: d.cost.trim(),
        eligibility: d.eligibility.trim(),
        schedule_text: d.schedule_text.trim(),
        hours: !event && d.hours.length ? d.hours : null,
        event_date: event ? sfLocalToIso(d.start) : null,
        event_end: event && d.end ? sfLocalToIso(d.end) : null,
        what_to_know: [d.bring.trim(), d.rules.trim()],
        tags: d.tags,
        source_url: d.source_url.trim() || null,
      })
    setBusy(null)
    if (error) {
      console.error(error)
      return setError("We couldn't send that. Check the fields and try again.")
    }
    setD(blank)
    setSource('')
    setPhoto(null)
    setFillNote(null)
    void loadMine()
    onSent()
  }

  return (
    <main className="page">
      <h1>Share something good</h1>
      <p className="hint">We check every listing before neighbors see it.</p>
      <section className="quickfill">
        <h2>AI Quick-Fill</h2>
        <label htmlFor="source">Paste the text of a post or web page, or add a photo of a flyer.</label>
        <textarea id="source" rows={3} maxLength={8000} value={source} onChange={(e) => setSource(e.target.value)} placeholder="Free art class this Saturday at 11 AM…" />
        {photo && (
          <div className="photo">
            <img src={photo} alt="Your flyer" />
            <button type="button" className="icon-button" aria-label="Remove photo" onClick={() => setPhoto(null)}><X size={18} /></button>
          </div>
        )}
        <div className="row">
          <label className="button outline file">
            <Camera size={16} /> {photo ? 'Change photo' : 'Add photo'}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                void choosePhoto(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
          <button type="button" className="button" disabled={busy !== null || (!source.trim() && !photo)} onClick={quickFill}>
            {busy === 'fill' ? 'Reading…' : 'Fill in the form'}
          </button>
        </div>
        {fillNote && <p className={fillNote.ok ? 'thanks' : 'error'} role="status">{fillNote.text}</p>}
      </section>

      <form className="form" onSubmit={publish}>
        <h2>Check and send</h2>
        <fieldset className="segmented">
          <legend>What is it?</legend>
          {(['resource', 'event'] as const).map((t) => (
            <label key={t}>
              <input type="radio" name="type" checked={d.type === t} onChange={() => set({ type: t })} />
              <span>{t === 'resource' ? 'Ongoing resource' : 'One-time event'}</span>
            </label>
          ))}
        </fieldset>
        <Field label="Name"><input required minLength={3} maxLength={140} value={d.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Category">
          <select required value={d.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="" disabled>Choose one</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <div className="pair">
          <Field label="City">
            <select required value={d.city} onChange={(e) => set({ city: e.target.value, neighborhood: '' })}>
              <option value="" disabled>Choose one</option>
              {Object.entries(COUNTIES).map(([county, cities]) => (
                <optgroup key={county} label={`${county} County`}>{cities.map((c) => <option key={c}>{c}</option>)}</optgroup>
              ))}
            </select>
          </Field>
          <Field label="Neighborhood (optional)">
            <select disabled={!AREAS[d.city]} value={d.neighborhood} onChange={(e) => set({ neighborhood: e.target.value })}>
              <option value="">Not listed</option>
              {(AREAS[d.city] ?? []).map((n) => <option key={n}>{n}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Address"><input required maxLength={200} autoComplete="off" value={d.address} onChange={(e) => set({ address: e.target.value })} /></Field>
        <Field label="Phone (optional)"><input type="tel" pattern={PHONE_PATTERN} title="Digits, such as 415-555-0101 or 415-555-0101 x12" autoComplete="off" placeholder="415-555-0101" value={d.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
        <div className="pair">
          <Field label="Nearest transit (optional)"><input maxLength={200} placeholder="2 blocks from 16th St BART" value={d.transit_note} onChange={(e) => set({ transit_note: e.target.value })} /></Field>
          <Field label="Cost"><input required maxLength={60} value={d.cost} onChange={(e) => set({ cost: e.target.value })} /></Field>
        </div>
        {d.type === 'event' ? (
          <div className="pair">
            <Field label="Starts"><input type="datetime-local" required value={d.start} onChange={(e) => set({ start: e.target.value })} /></Field>
            <Field label="Ends (optional)"><input type="datetime-local" value={d.end} onChange={(e) => set({ end: e.target.value })} /></Field>
          </div>
        ) : (
          <fieldset>
            <legend>Weekly hours (optional)</legend>
            <small>These decide when the listing shows as Open Now.</small>
            {d.hours.map((h, i) => (
              <div className="hours-row" key={i}>
                <div className="days">
                  {DAYS.map((name, day) => (
                    <button key={name} type="button" className="day" aria-pressed={h.days.includes(day)} aria-label={DAY_NAMES[day]} onClick={() => setHours(i, { days: flip(h.days, day) })}>{name}</button>
                  ))}
                </div>
                <div className="times">
                  <input type="time" aria-label="Opens" value={h.open} onChange={(e) => setHours(i, { open: e.target.value })} />
                  <span>to</span>
                  <input type="time" aria-label="Closes" value={h.close} onChange={(e) => setHours(i, { close: e.target.value })} />
                  <button type="button" className="icon-button" aria-label="Remove these hours" onClick={() => set({ hours: d.hours.filter((_, j) => j !== i) })}><X size={18} /></button>
                </div>
              </div>
            ))}
            {d.hours.length < MAX_HOURS_ROWS && (
              <button type="button" className="text-button" onClick={() => set({ hours: [...d.hours, { days: [1, 2, 3, 4, 5], open: '09:00', close: '17:00' }] })}>Add hours</button>
            )}
          </fieldset>
        )}
        <Field label="Schedule in words"><input required maxLength={300} placeholder="Mon–Fri, 9 AM–5 PM" value={d.schedule_text} onChange={(e) => set({ schedule_text: e.target.value })} /></Field>
        <Field label="Who can come?"><input required maxLength={200} placeholder="Open to all; no ID required" value={d.eligibility} onChange={(e) => set({ eligibility: e.target.value })} /></Field>
        <Field label="What should people bring or know?"><textarea required rows={2} maxLength={280} placeholder="Bring a bag for groceries." value={d.bring} onChange={(e) => set({ bring: e.target.value })} /></Field>
        <Field label="Any rules or insider tips?"><textarea required rows={2} maxLength={280} placeholder="Walk-ins welcome; arrive before noon." value={d.rules} onChange={(e) => set({ rules: e.target.value })} /></Field>
        <fieldset>
          <legend>Tags</legend>
          <small>Pick only what the place says about itself.</small>
          <div className="wrap">
            {STORED_TAGS.map((t) => (
              <button key={t} type="button" className="chip" aria-pressed={d.tags.includes(t)} onClick={() => set({ tags: flip(d.tags, t) })}>{t}</button>
            ))}
          </div>
        </fieldset>
        <Field label="Link (optional)"><input type="url" pattern="https?://.+" maxLength={2000} placeholder="https://" value={d.source_url} onChange={(e) => set({ source_url: e.target.value })} /></Field>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button wide" disabled={busy !== null}>{busy === 'publish' ? 'Sending…' : 'Send for review'}</button>
      </form>
      {mine.length > 0 && (
        <section>
          <h2>What you've sent</h2>
          <ul className="sent">
            {mine.map((s) => <li key={s.id}><strong>{s.title}</strong><small>{STATUS[s.status]} · sent {since(s.created_at)}</small></li>)}
          </ul>
        </section>
      )}
    </main>
  )
}
