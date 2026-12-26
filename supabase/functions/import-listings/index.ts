import { CITIES, CITY_SPELLINGS, type Listing, sfLocalToIso, sfParts } from '../_shared/domain.ts'
import { admin, PublicError, readJson, serve } from '../_shared/http.ts'
import { CHECKED, checkedListing, missingFrom } from '../_shared/checked.ts'
import { type Branch, branchesFrom, LEGAL_OFFICES, legalOfficeFrom, type Park, parkFrom, parkName, type School, schoolFrom } from '../_shared/places.ts'
import { eventFrom, healthCenterFrom, pageConfirms, parseCsvLine, providerFor, type CityEvent, type Provider, type Row } from '../_shared/sources.ts'

const HRSA = 'https://data.hrsa.gov/DataDownload/DD_Files/Health_Center_Service_Delivery_and_LookAlike_Sites.csv'
const NPI = 'https://npiregistry.cms.hhs.gov/api/'
const EVENTS = 'https://data.sf.gov/resource/8i3s-ih2a.json'
const NEIGHBORHOOD_SHAPES = 'https://data.sf.gov/resource/j2bu-swwd.json'
const SCHOOLS = 'https://nces.ed.gov/opengis/rest/services/K12_School_Locations/EDGE_ADMINDATA_PUBLICSCH_2425/MapServer/1/query'
const PARKS = 'https://data.sf.gov/resource/gtr9-ntp6.json?$limit=5000'
const PARK_FACILITIES = 'https://data.sf.gov/resource/ib5c-xgwu.json?$select=property_id,facility_type&$limit=50000'
const SJ_LIBRARIES = 'https://geo.sanjoseca.gov/server/rest/services/OPN/OPN_OpenDataService/MapServer/337/query'
const SJ_LIBRARY_HOURS = 'https://www.sjpl.org/locations-table/'
const LEGAL_AID = 'https://services3.arcgis.com/n7h3cEoHTyNCwjCf/arcgis/rest/services/LSC_offices_grantees_main_branch_(Public)/FeatureServer/0/query'
const EVENT_DAYS = 7

type Imported = Partial<Listing> & { external_id: string }

async function get(url: string, retries = 2): Promise<Response> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'NeighborhoodPulse/1.0' }, signal: AbortSignal.timeout(60_000) })
    if (res.ok) return res
    await res.body?.cancel()
    throw new Error(`${res.status} from ${new URL(url).host}`)
  } catch (error) {
    if (!retries) throw error
    await new Promise((resolve) => setTimeout(resolve, 2000))
    return get(url, retries - 1)
  }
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

/** All matching rows of an ArcGIS layer. */
async function arcgis<T>(layer: string, where: string, outFields: string): Promise<T[]> {
  const query = new URLSearchParams({ f: 'json', where, outFields, returnGeometry: 'false' })
  const { features, error, exceededTransferLimit } = await (await get(`${layer}?${query}`)).json()
  if (error || exceededTransferLimit) throw new Error(`Incomplete answer from ${new URL(layer).host}`)
  return features.map((f: { attributes: T }) => f.attributes)
}

async function sfNeighborhood(x: number, y: number) {
  if (!x || !y) return ''
  const query = new URLSearchParams({ $select: 'nhood', $where: `intersects(the_geom, 'POINT (${x} ${y})')` })
  const [match] = await (await get(`${NEIGHBORHOOD_SHAPES}?${query}`)).json()
  return match?.nhood ?? ''
}

const coordinates = (row: Row) =>
  ['X', 'Y'].map((k) => Number(row[`Geocoding Artifact Address Primary ${k} Coordinate`])) as [number, number]

async function healthCenters() {
  const rows = (await healthRows()).filter(healthCenterFrom)
  const zips = [...new Set(rows.map((r) => r['Site Postal Code'].slice(0, 5)))]
  const providers = new Map(await mapLimit(zips, 6, async (zip) => [zip, await providersIn(zip)] as const))
  return await mapLimit(rows, 6, async (row) => {
    const listing = healthCenterFrom(row, row['Site City'].toLowerCase() === 'san francisco' ? await sfNeighborhood(...coordinates(row)) : '')!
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

async function schools() {
  const where = `LSTATE = 'CA' AND LCITY IN (${[...CITIES, ...Object.keys(CITY_SPELLINGS)].map((c) => `'${c}'`).join(', ')})`
  const rows = (await arcgis<School>(SCHOOLS, where, '*')).filter((s) => schoolFrom(s))
  return await mapLimit(rows, 6, async (s) =>
    schoolFrom(s, s.LCITY === 'San Francisco' ? await sfNeighborhood(Number(s.LONCOD), Number(s.LATCOD)) : '')!)
}

async function parks() {
  const [properties, facilities]: [Park[], { property_id?: string; facility_type?: string }[]] =
    await Promise.all([PARKS, PARK_FACILITIES].map(async (url) => (await get(url)).json())) as never
  const nameOf = new Map(properties.map((p) => [p.property_id, parkName(p)]))
  return properties
    .map((p) => parkFrom(p, facilities.filter((f) => nameOf.get(f.property_id ?? '') === parkName(p)).map((f) => f.facility_type ?? '')))
    .filter((l) => l !== null)
}

async function sanJoseLibraries() {
  const [page, city] = await Promise.all([
    get(SJ_LIBRARY_HOURS).then((r) => r.text()),
    arcgis<Branch>(SJ_LIBRARIES, "STATUS = 'Open'", 'NAME,FULLADDR,PHONE'),
  ])
  return branchesFrom(page, city)
}

async function legalAid() {
  const records = await arcgis<Row>(LEGAL_AID, "State = 'CA' AND orgName = 'Bay Area Legal Aid'", 'recipOffID,address,ZIP')
  const offices = await mapLimit(LEGAL_OFFICES, 3, async (o) =>
    legalOfficeFrom(o, records.find((r) => r.recipOffID === o.id), await (await get(o.page)).text()))
  return offices.filter((l) => l !== null)
}

/** A website that can't be opened keeps its listing as it was; one that changed its details loses it until someone looks. */
async function checkedPlaces() {
  const kept: string[] = []
  const rows = await mapLimit(CHECKED, 6, async (place) => {
    const listing = checkedListing(place)
    try {
      const html = await Promise.all(place.pages.map(async (url) => (await get(url, 1)).text()))
      const missing = missingFrom(place, html)
      if (!missing.length) return listing
      console.warn(`${place.id} no longer says: ${missing.join(' | ')}`)
    } catch (error) {
      console.warn(`${place.id} couldn't be checked: ${error}`)
      kept.push(listing.external_id)
    }
    return null
  })
  return { rows: rows.filter((l) => l !== null), kept }
}

type Job = { prefix: string; atLeast: number; run: (now: Date) => Promise<Imported[] | { rows: Imported[]; kept: string[] }> }

const JOBS: Record<string, Job> = {
  'health-centers': { prefix: 'hrsa:', atLeast: 200, run: healthCenters },
  'library-events': { prefix: 'our415:', atLeast: 1, run: libraryEvents },
  schools: { prefix: 'nces:', atLeast: 1000, run: schools },
  parks: { prefix: 'sfparks:', atLeast: 100, run: parks },
  'san-jose-libraries': { prefix: 'sjpl:', atLeast: 15, run: sanJoseLibraries },
  'legal-aid': { prefix: 'lsc:', atLeast: 1, run: legalAid },
  'checked-places': { prefix: 'checked:', atLeast: 1, run: checkedPlaces },
}

serve(async (req) => {
  const db = admin()
  const { data: allowed, error: tokenError } = await db.rpc('is_import_token', { p_token: req.headers.get('x-import-token') ?? '' })
  if (tokenError) throw tokenError
  if (!allowed) throw new PublicError(401, 'not_allowed', 'This import needs a valid token.')
  const { source } = await readJson(req, 1000)
  const job = Object.hasOwn(JOBS, String(source)) ? JOBS[String(source)] : null
  if (!job) throw new PublicError(400, 'bad_request', `Choose one of: ${Object.keys(JOBS).join(', ')}.`)

  const now = new Date()
  const result = await job.run(now)
  const { rows, kept } = Array.isArray(result) ? { rows: result, kept: [] } : result
  // A sudden drop means the source broke, so keep what we have.
  if (rows.length < job.atLeast) throw new Error(`Only ${rows.length} rows from ${source}`)
  const checkedAt = now.toISOString()
  const { error } = await db.from('listings').upsert(
    rows.map((r) => ({ ...r, source_type: 'official_dataset', status: 'approved', last_verified_at: checkedAt, imported_at: checkedAt, submitted_by: null })),
    { onConflict: 'external_id' },
  )
  if (error) throw error
  const { error: hideError, count } = await db.from('listings').update({ imported_at: null }, { count: 'exact' })
    .like('external_id', `${job.prefix}%`).lt('imported_at', checkedAt)
    .or(`type.eq.resource,event_date.gt.${checkedAt}`)
    .not('external_id', 'in', `(${kept.join(',')})`)
  if (hideError) throw hideError
  return { imported: rows.length, double_checked: rows.filter((r) => r.second_source_url).length, hidden: count, unreachable: kept }
})
