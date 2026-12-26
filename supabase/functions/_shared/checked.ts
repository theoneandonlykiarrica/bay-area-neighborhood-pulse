import { type Found, plain, ZIP_NEIGHBORHOODS } from './sources.ts'

/**
 * Places found in Overture Maps, with details read by a person or AI from each place's own website.
 * Every import opens `pages` again. A listing stays up only while its address, phone and `proof` are still there.
 */
export type Checked = {
  id: string
  title: string
  category: string
  city: string
  neighborhood?: string
  address: string
  phone: string
  /** Pages on the place's own website. The first one is shown as the source. */
  pages: string[]
  /** The hours and rules as the website words them. */
  proof: string[]
  schedule: string
  eligibility: string
  know: [string, string]
  /** "Free" only when the website says the food is free. */
  tags?: string[]
}

const LOAVES = { phone: '(408) 922-9085', city: 'San Jose', category: 'Food & Essentials', pages: ['https://www.loavesfishes.org/find-a-meal'], eligibility: 'Call to check who can come' }
const LOAVES_KNOW: [string, string] = ['Hot meals from Loaves & Fishes Family Kitchen.', 'Holiday weeks can be skipped, so check the website first.']
const OPEN_HAND = {
  category: 'Food & Essentials',
  pages: ['https://www.openhand.org/contact', 'https://www.openhand.org/get-meals'],
  eligibility: 'For people living with a critical illness. Apply first',
  know: ['Healthy groceries and meals to pick up, with home delivery for people who are homebound.', 'You need to apply before your first visit. Holiday hours differ.'] as [string, string],
}

export const CHECKED: Checked[] = [
  {
    id: 'st-anthonys-dining-room', title: "St. Anthony's Dining Room", category: 'Food & Essentials',
    city: 'San Francisco', neighborhood: 'Tenderloin', address: '121 Golden Gate Ave, San Francisco, CA 94102', phone: '(415) 241-2600',
    pages: ['https://www.stanthonysf.org/services/dining-room/', 'https://www.stanthonysf.org/about/contact/'],
    proof: ['Open 7 Days a Week', 'starting at 7am', '10:00am–1:30pm', '2:00pm, Monday – Friday', 'everyone is invited'],
    schedule: 'Daily: breakfast from 7 AM, lunch 10 AM–1:30 PM. Mon–Fri: to-go hot meal at 2 PM',
    eligibility: 'Everyone is invited',
    know: ['Breakfast is dine-in or to go, and lunch is dine-in.', 'The 2 PM hot meal is to go only.'],
  },
  {
    id: 'the-food-pantry', title: 'The Food Pantry', category: 'Food Banks',
    city: 'San Francisco', address: '500 De Haro St, San Francisco, CA 94107', phone: '(760) 410-3086',
    pages: ['https://www.thefoodpantry.org/get-food', 'https://www.thefoodpantry.org/'],
    proof: ['free, healthy groceries', 'Saturday 10:30am – 12:30pm', 'photo id', '94102, 94103, 94107, 94110, 94112, 94114, 94124, 94158'],
    schedule: 'Sat, 10:30 AM–12:30 PM',
    eligibility: 'San Francisco ZIP codes 94102, 94103, 94107, 94110, 94112, 94114, 94124 and 94158',
    know: ['To register, bring a photo ID and mail with your address.', "Free groceries, market style, inside St. Gregory's Episcopal Church."],
    tags: ['Free'],
  },
  {
    id: 'haight-ashbury-food-program', title: 'Haight Ashbury Food Program', category: 'Food Banks',
    city: 'San Francisco', address: '1525 Waller St, San Francisco, CA 94117', phone: '',
    pages: ['https://www.thefoodprogram.org/get-food/'],
    proof: ['Saturdays from 11:30 a.m. – 1:15 p.m.', '11:00 am – 12:00 pm to sign up', 'do not turn people away for lack of ID'],
    schedule: 'Sat, 11:30 AM–1:15 PM',
    eligibility: 'Anyone who is hungry',
    know: ['First visit? Come between 11 AM and noon to sign up.', "They don't turn people away for lack of ID or a permanent address."],
    tags: ['No ID Needed'],
  },
  {
    id: 'mission-food-hub', title: 'Mission Food Hub', category: 'Food Banks',
    city: 'San Francisco', neighborhood: 'Mission', address: '701 Alabama St, San Francisco, CA 94110', phone: '(415) 206-0577',
    pages: ['https://www.missionfoodhub.org/our-programs', 'https://www.missionfoodhub.org/'],
    proof: ['Provides Free Groceries', 'Friday Food Distribution starting at 11:00 am', 'registered in advanced and living in 94110'],
    schedule: 'Fri, from 11 AM',
    eligibility: 'People living in ZIP code 94110',
    know: ['You must register before you go.', 'Groceries are heavy, so bring a cart.'],
    tags: ['Free'],
  },
  { ...OPEN_HAND, id: 'open-hand-sf', title: 'Project Open Hand, San Francisco', city: 'San Francisco', address: '730 Polk St, San Francisco, CA 94109', phone: '(415) 447-2300', proof: ['Monday: Closed Tuesday: 9am – 4pm Wednesday – Friday: 11am – 4pm', 'For People Living with Critical Illness'], schedule: 'Tue, 9 AM–4 PM; Wed–Fri, 11 AM–4 PM' },
  { ...OPEN_HAND, id: 'open-hand-oakland', title: 'Project Open Hand, Oakland', city: 'Oakland', address: '1921 San Pablo Ave, Oakland, CA 94612', phone: '(510) 622-0221', proof: ['Monday, Tuesday, Thursday, Friday: 10am – 2pm', 'For People Living with Critical Illness'], schedule: 'Mon, Tue, Thu, Fri, 10 AM–2 PM' },
  {
    id: 'sf-marin-food-bank', title: 'San Francisco-Marin Food Bank', category: 'Food Banks',
    city: 'San Francisco', address: '900 Pennsylvania Ave, San Francisco, CA 94107', phone: '(415) 282-1900',
    pages: ['https://www.sfmfoodbank.org/find-food/', 'https://www.sfmfoodbank.org/contact-us/'],
    proof: ['Use our Food Locator tool', 'weekly free groceries', 'we do not collect the immigration status of participants'],
    schedule: 'Call or use the online Food Locator for pickup times',
    eligibility: 'San Francisco and Marin residents, whatever their immigration status',
    know: ['Call or use the Food Locator first. This is the main office, and pickups are at sites around the city.', 'They also help people apply for CalFresh.'],
    tags: ['Free'],
  },
  {
    id: 'svdp-dining-hall', title: 'St. Vincent de Paul Dining Hall', category: 'Food & Essentials',
    city: 'Oakland', address: '675 23rd St, Oakland, CA 94612', phone: '(510) 638-7600',
    pages: ['https://www.svdp-alameda.org/contact', 'https://www.svdp-alameda.org/services'],
    proof: ['Tuesday–Saturday 10:45 AM–12:45 PM', 'free lunches to individuals and families'],
    schedule: 'Tue–Sat, 10:45 AM–12:45 PM',
    eligibility: 'Individuals and families',
    know: ['Free lunch in the Nancy Hollister Dining Hall.', 'Their community center at 2272 San Pablo Ave has showers, laundry and diapers.'],
    tags: ['Free'],
  },
  {
    id: 'word-of-mouth-pantry', title: 'Word of Mouth Food Pantry', category: 'Food Banks',
    city: 'Oakland', address: '8400 Enterprise Way, Oakland, CA 94621', phone: '(510) 633-6316',
    pages: ['https://www.cityofrefugeucc.org/', 'https://www.cityofrefugeucc.org/acknowledge-visit'],
    proof: ['Fourth Saturday of each month 11 am to 2 pm'],
    schedule: 'Fourth Saturday of each month, 11 AM–2 PM',
    eligibility: 'Call to check who can come',
    know: ['Open one day a month, so check the date before you go.', 'Run by City of Refuge United Church of Christ.'],
  },
  {
    id: 'alameda-county-food-bank', title: 'Alameda County Community Food Bank', category: 'Food Banks',
    city: 'Oakland', address: '7900 Edgewater Dr, Oakland, CA 94621', phone: '(510) 635-3663',
    pages: ['https://www.accfb.org/about-us/contact/', 'https://www.accfb.org/about-us/financials/'],
    proof: ['at no cost to those we serve', 'Emergency Food Helpline: Monday – Friday, 9 a.m. to 4 p.m.'],
    schedule: 'Food helpline: Mon–Fri, 9 AM–4 PM',
    eligibility: 'Call to check who can get food',
    know: ['Call the helpline to find food near you, in Oakland, Berkeley and the rest of the county.', 'They also screen people for CalFresh, Mon–Fri, 9 AM–4 PM.'],
    tags: ['Free'],
  },
  {
    id: 'second-harvest-curtner', title: 'Second Harvest of Silicon Valley', category: 'Food Banks',
    city: 'San Jose', address: '750 Curtner Ave, San Jose, CA 95125', phone: '1-800-984-3663',
    pages: ['https://www.shfb.org/get-food/', 'https://www.shfb.org/about-us/contact-us/'],
    proof: ['Use our Food Locator below to find free', 'Monday to Friday, 8:30 a.m. – 5 p.m.'],
    schedule: 'Office: Mon–Fri, 8:30 AM–5 PM',
    eligibility: 'Call to check who can get food',
    know: ['Call the Food Connection hotline or use the online Food Locator to find free food near you.', 'This is an office, and pickups are at sites around the county.'],
    tags: ['Free'],
  },
  {
    id: 'salvation-army-san-jose', title: 'Salvation Army Food Pantry, San Jose', category: 'Food Banks',
    city: 'San Jose', address: '359 N 4th St, San Jose, CA 95112', phone: '(408) 282-1165',
    pages: ['https://siliconvalley.salvationarmy.org/silicon_valley/family-services', 'https://siliconvalley.salvationarmy.org/'],
    proof: ['Mondays & Wednesdays: Drive-Thru (Entrance on 3rd Street) — 9:00 AM to 12:00 PM', 'Tuesdays, Thursdays & Fridays: Walk-Up (Client Choice) (Entrance on 4th Street) — 9:00 AM to 12:00 PM', 'photo ID, proof of address'],
    schedule: 'Mon–Fri, 9 AM–noon. Drive-through Mon and Wed, walk-up Tue, Thu and Fri',
    eligibility: 'Households, once a week',
    know: ['On your first visit, bring a photo ID and proof of address.', 'Drive-through is on 3rd St, and walk-up is on 4th St.'],
  },
  {
    id: 'lighthouse-food-rescue', title: 'Lighthouse Food Rescue & Distribution', category: 'Food Banks',
    city: 'San Jose', address: '309 N 17th St, San Jose, CA 95112', phone: '(408) 492-1323',
    pages: ['https://www.lfoodrescue.org/', 'https://www.lfoodrescue.org/contact'],
    proof: ['open every day except Wednesday and Sunday, from 12 – 5 PM', 'There are no requirements to visit'],
    schedule: 'Mon, Tue, Thu, Fri, Sat, noon–5 PM',
    eligibility: 'No requirements to visit',
    know: ['Bring your own grocery bags.', 'Hours can change with how much food they have.'],
  },
  { ...LOAVES, id: 'loaves-goodwill', title: 'Loaves & Fishes Hot Meal, Goodwill', address: '1080 N 7th St, San Jose, CA 95112', proof: ['1080 North 7th Street, San Jose, CA 95112 3:00 PM - 4:00 PM MONDAYS ONLY'], schedule: 'Mon, 3–4 PM', know: LOAVES_KNOW },
  { ...LOAVES, id: 'loaves-piedmont-hills', title: 'Loaves & Fishes Hot Meal, Piedmont Hills High School', address: '1377 Piedmont Rd, San Jose, CA 95132', proof: ['1377 Piedmont Road, San Jose, CA 95132 4:00 PM - 5:00 PM MONDAY - FRIDAY'], schedule: 'Mon–Fri, 4–5 PM', know: LOAVES_KNOW },
  { ...LOAVES, id: 'loaves-st-leos', title: "Loaves & Fishes Hot Meal, St. Leo's", address: '88 Race St, San Jose, CA 95126', proof: ['88 Race St, San Jose, CA 5:00 PM - 6:00 PM THURSDAYS ONLY'], schedule: 'Thu, 5–6 PM', know: LOAVES_KNOW },
  { ...LOAVES, id: 'loaves-garland', title: 'Loaves & Fishes Hot Meal, Jerry Larson FoodBasket', address: '1043 Garland Ave, San Jose, CA 95126', proof: ['1043 Garland Avenue, San Jose, CA 95126 1:00 PM - 2:00 PM FRIDAYS ONLY'], schedule: 'Fri, 1–2 PM', know: LOAVES_KNOW },
]

const words = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const DIRECTIONS: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west' }

/** What the place's pages no longer say. Empty means everything still checks out. */
export function missingFrom(place: Checked, html: string[]) {
  const page = html.map((h) => plain(h.replace(/<(script|style)[\s\S]*?<\/\1>/g, '')).replace(/&#?\w+;/g, ' ')).join(' ')
  const text = squash(page)
  // The number and street name, without "St" or "Street", which sites write either way.
  const street = place.address.split(',')[0].replace(/ \w+$/, '')
  const long = street.replace(/ ([NSEW]) /, (_, d: string) => ` ${DIRECTIONS[d.toLowerCase()]} `)
  return [
    ...(words(page).includes(words(street)) || words(page).includes(words(long)) ? [] : [street]),
    ...(text.includes(squash(place.phone).slice(-10)) ? [] : [place.phone]),
    ...place.proof.filter((p) => !text.includes(squash(p))),
  ]
}

export function checkedListing(p: Checked): Found {
  return {
    external_id: `checked:${p.id}`,
    type: 'resource',
    title: p.title,
    category: p.category,
    city: p.city,
    neighborhood: p.neighborhood ?? ZIP_NEIGHBORHOODS[p.address.slice(-5)] ?? '',
    address: p.address,
    phone: p.phone,
    cost: p.tags?.includes('Free') ? 'Free' : "Website doesn't say. Ask before you go",
    eligibility: p.eligibility,
    schedule_text: p.schedule,
    what_to_know: p.know,
    tags: p.tags ?? [],
    source_url: p.pages[0],
  }
}
