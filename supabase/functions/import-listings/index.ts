import { type Listing, sfLocalToIso, sfParts } from '../_shared/domain.ts'
import { admin, PublicError, readJson, serve } from '../_shared/http.ts'
import { eventFrom, healthCenterFrom, pageConfirms, parseCsvLine, providerFor, type CityEvent, type Provider, type Row } from '../_shared/sources.ts'

const HRSA = 'https://data.hrsa.gov/DataDownload/DD_Files/Health_Center_Service_Delivery_and_LookAlike_Sites.csv'
const NPI = 'https://npiregistry.cms.hhs.gov/api/'
const EVENTS = 'https://data.sf.gov/resource/8i3s-ih2a.json'
const NEIGHBORHOOD_SHAPES = 'https://data.sf.gov/resource/j2bu-swwd.json'
const EVENT_DAYS = 7

type Imported = Partial<Listing> & { external_id: string }

async function get(url: string) {
  const res = await fetch(url, { headers: { 'User-Agent': 'NeighborhoodPulse/1.0' }, signal: AbortSignal.timeout(60_000) })
  if (!res.ok) {
    await res.body?.cancel()
    throw new Error(`${res.status} from ${new URL(url).host}`)
  }
  return res
}

async function mapLimit<T, R>(items: T[], limit: number, run: (item: T) => Promise<R>) {
  const out: R[] = []
  let next = 0
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await run(items[i])
    }
  }))
  return out
}

/** Reads the national file line by line, keeping only California rows. */
async function healthRows() {
  const lines = (await get(HRSA)).body!.pipeThrough(new TextDecoderStream())
  let rest = ''
  let header: string[] | null = null
  const rows: Row[] = []
  for await (const chunk of lines) {
    const parts = (rest + chunk).split('\n')
    rest = parts.pop()!
    for (const line of parts) {
      if (!header) header = parseCsvLine(line.replace(/^\uFEFF/, ''))
      else if (/,"?CA"?,/.test(line)) {
        const cells = parseCsvLine(line)
        rows.push(Object.fromEntries(header.map((h, i) => [h, cells[i]?.trim() ?? ''])))
      }
    }
  }
  return rows
}

async function providersIn(zip: string) {
  const found: Provider[] = []
  for (let skip = 0; skip <= 1000; skip += 200) {
    const { results = [] } = await (await get(`${NPI}?version=2.1&enumeration_type=NPI-2&postal_code=${zip}&limit=200&skip=${skip}`)).json()
    found.push(...results)
    if (results.length < 200) break
  }
  return found
}

async function sfNeighborhood(row: Row) {
  const [x, y] = ['X', 'Y'].map((k) => Number(row[`Geocoding Artifact Address Primary ${k} Coordinate`]))
  if (!x || !y) return ''
  const query = new URLSearchParams({ $select: 'nhood', $where: `intersects(the_geom, 'POINT (${x} ${y})')` })
  const [match] = await (await get(`${NEIGHBORHOOD_SHAPES}?${query}`)).json()
  return match?.nhood ?? ''
}

async function healthCenters() {
  const rows = (await healthRows()).filter(healthCenterFrom)
  const zips = [...new Set(rows.map((r) => r['Site Postal Code'].slice(0, 5)))]
  const providers = new Map(await mapLimit(zips, 6, async (zip) => [zip, await providersIn(zip)] as const))
  return await mapLimit(rows, 6, async (row) => {
    const listing = healthCenterFrom(row, row['Site City'].toLowerCase() === 'san francisco' ? await sfNeighborhood(row) : '')!
    const match = providerFor(row, providers.get(row['Site Postal Code'].slice(0, 5)) ?? [])
    return { ...listing, second_source_url: match ? `https://npiregistry.cms.hhs.gov/provider-view/${match.number}` : null }
  })
}

async function libraryEvents(now: Date) {
  const from = sfParts(now).date
  const until = sfParts(new Date(+now + EVENT_DAYS * 86_400_000)).date
  const query = new URLSearchParams({
    $limit: '1000',
    $where: `org_name = 'SF Public Library' and event_start_date = event_end_date and event_start_date between '${from}' and '${until}'`,
  })
  const events: CityEvent[] = await (await get(`${EVENTS}?${query}`)).json()
  const upcoming = events.filter((e) => eventFrom(e) && Date.parse(sfLocalToIso(`${e.event_start_date.slice(0, 10)}T${e.start_time}`)) > +now)
  const checked = await mapLimit(upcoming, 5, async (e) => {
    const page = await get(e.more_info!).then((r) => r.text()).catch(() => null)
    // Unreachable pages leave the city's data as the only source. A page that disagrees drops the event.
    if (page === null) return eventFrom(e)
    return pageConfirms(e, page) ? { ...eventFrom(e)!, second_source_url: e.more_info } : null
  })
  return checked.filter((l) => l !== null)
}

const JOBS = {
  'health-centers': { prefix: 'hrsa:', atLeast: 100, run: healthCenters },
  'library-events': { prefix: 'our415:', atLeast: 1, run: libraryEvents },
}

serve(async (req) => {
  const db = admin()
  const { data: allowed, error: tokenError } = await db.rpc('is_import_token', { p_token: req.headers.get('x-import-token') ?? '' })
  if (tokenError) throw tokenError
  if (!allowed) throw new PublicError(401, 'not_allowed', 'This import needs a valid token.')
  const { source } = await readJson(req, 1000)
  const job = JOBS[source as keyof typeof JOBS]
  if (!job) throw new PublicError(400, 'bad_request', 'Choose health-centers or library-events.')

  const now = new Date()
  const rows: Imported[] = await job.run(now)
  // A sudden drop means the source broke, so keep what we have.
  if (rows.length < job.atLeast) throw new Error(`Only ${rows.length} rows from ${source}`)
  const checkedAt = now.toISOString()
  const { error } = await db.from('listings').upsert(
    rows.map((r) => ({ ...r, source_type: 'official_dataset', last_verified_at: checkedAt, imported_at: checkedAt, submitted_by: null })),
    { onConflict: 'external_id' },
  )
  if (error) throw error
  const { error: hideError, count } = await db.from('listings').update({ imported_at: null }, { count: 'exact' })
    .like('external_id', `${job.prefix}%`).lt('imported_at', checkedAt)
    .or(`type.eq.resource,event_date.gt.${checkedAt}`)
  if (hideError) throw hideError
  return { imported: rows.length, double_checked: rows.filter((r) => r.second_source_url).length, hidden: count }
})
