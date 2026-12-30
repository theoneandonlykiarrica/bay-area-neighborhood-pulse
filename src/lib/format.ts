import { type Listing, sfParts } from '../../supabase/functions/_shared/domain.ts'

const SF = 'America/Los_Angeles'
const DAY_MS = 86_400_000

function daysAgo(iso: string, now = new Date()) {
  return Math.max(0, Math.round((Date.parse(sfParts(now).date) - Date.parse(sfParts(new Date(iso)).date)) / DAY_MS))
}

function ago(days: number) {
  return days === 0 ? 'today' : days === 1 ? '1 day ago' : `${days} days ago`
}

export const since = (iso: string) => ago(daysAgo(iso))

/** Listings nobody has confirmed since they were posted say "Added", not "Verified". */
export function freshness(l: Listing, now = new Date()) {
  const days = daysAgo(l.last_verified_at, now)
  if (l.source_type === 'official_dataset') {
    return { tone: days > 30 ? 'stale' : 'fresh', label: `${l.second_source_url ? 'Double-checked' : 'Official source, checked'} ${ago(days)}` }
  }
  if (l.last_verified_at === l.created_at) return { tone: 'new', label: `Added ${ago(days)}` }
  return { tone: days > 30 ? 'stale' : 'fresh', label: `Verified ${ago(days)}` }
}

export function eventWhen(l: Listing) {
  if (!l.event_date) return ''
  const time = { hour: 'numeric', minute: '2-digit', timeZone: SF } as const
  const start = new Date(l.event_date)
  const dayOf = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: SF })
  const day = dayOf(start)
  const clock = (d: Date) => d.toLocaleTimeString('en-US', time).replace(':00', '')
  if (!l.event_end) return `${day}, ${clock(start)}`
  const end = new Date(l.event_end)
  const overnight = +end - +start < DAY_MS / 2
  if (overnight || sfParts(start).date === sfParts(end).date) return `${day}, ${clock(start)}–${clock(end)}`
  return `${day}, ${clock(start)} – ${dayOf(end)}, ${clock(end)}`
}

export function dateBlock(iso: string) {
  const part = (o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleDateString('en-US', { ...o, timeZone: SF })
  return { weekday: part({ weekday: 'short' }), day: part({ day: 'numeric' }), month: part({ month: 'short' }) }
}

export function phoneLink(phone: string) {
  const parts = phone.split(/ext|x/i)
  const [main, ext] = parts.map((p) => p.replace(/\D/g, ''))
  const local = main.replace(/^1(?=\d{10}$)/, '')
  const us = local.length === 10 && !/^\s*\+(?!1)/.test(phone)
  const label = us ? `(${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6)}` : parts[0].trim()
  const number = us ? `+1${local}` : phone.trim().startsWith('+') ? `+${main}` : main
  return { label: ext ? `${label} ext. ${ext}` : label, href: `tel:${number}${ext ? `;ext=${ext}` : ''}` }
}

type Place = Pick<Listing, 'title' | 'address' | 'neighborhood' | 'city'>

/** Street, neighborhood and city, without the state and ZIP. */
export function shortAddress(l: Place) {
  const tail = new RegExp(`[,\\s]+${l.city}(,?\\s*(CA|California))?(\\s+\\d{5}(-\\d{4})?)?$`, 'i')
  return [l.address.replace(tail, ''), l.neighborhood, l.city].filter(Boolean).join(', ')
}

/** The address as given, with the city and state added when it leaves them out. */
export function fullAddress(l: Place) {
  return new RegExp(`\\b${l.city}(,?\\s*(CA|California)\\b.*|\\s+\\d{5}(-\\d{4})?)?$`, 'i').test(l.address)
    ? l.address
    : [l.address, l.neighborhood, `${l.city}, CA`].filter(Boolean).join(', ')
}

export function directionsUrl(l: Place) {
  const place = l.address ? fullAddress(l) : `${l.title}, ${fullAddress(l)}`
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`
}

export function calendarFile(l: Listing) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '')
  const esc = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
  const start = new Date(l.event_date!)
  const end = l.event_end ? new Date(l.event_end) : new Date(+start + 2 * 3_600_000)
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Neighborhood Pulse//EN', 'BEGIN:VEVENT',
    `UID:${l.id}@neighborhood-pulse`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(l.title)}`, `LOCATION:${esc(fullAddress(l))}`, `DESCRIPTION:${esc([l.eligibility, ...l.what_to_know].filter(Boolean).join('\n'))}`,
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', `DESCRIPTION:${esc(l.title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n')
}

export function downloadCalendar(l: Listing) {
  const url = URL.createObjectURL(new Blob([calendarFile(l)], { type: 'text/calendar' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'event.ics' })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Puts each group of days on its own line, such as "Mon 1 PM – 7 PM; Tue–Thu 10 AM – 7 PM". */
export const scheduleLines = (text: string) =>
  text.split('; ').every((part) => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/.test(part)) ? text.replaceAll('; ', '\n') : text
