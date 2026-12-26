import { keywordsOf } from '../../supabase/functions/_shared/domain.ts'

/** `words` are other things people type when they need this number. */
export type KeyNumber = { name: string; phone: string; note: string; source: string; words?: string }

/** Phone lines without a place to visit. Each number was read on its `source` page, last checked December 25, 2026. */
export const KEY_NUMBERS: { title: string; urgent?: boolean; numbers: KeyNumber[] }[] = [
  {
    title: 'Emergencies',
    urgent: true,
    numbers: [
      { name: 'Police, fire or medical emergency', phone: '911', note: 'Call first if anyone is in danger', source: 'https://www.911.gov/' },
      { name: 'Suicide & Crisis Lifeline', phone: '988', note: 'Emotional support', words: 'suicidal mental therapy depression depressed anxiety', source: 'https://988lifeline.org/' },
      { name: 'Poison Control', phone: '1-800-222-1222', note: 'Free and confidential', words: 'poisoning swallowed', source: 'https://calpoison.org/' },
      { name: 'National Domestic Violence Hotline', phone: '1-800-799-7233', note: 'Or text START to 88788', words: 'abuse', source: 'https://www.thehotline.org/get-help/' },
      { name: 'PG&E gas smell or downed power line', phone: '1-800-743-5000', note: 'Move away and call 911 first', words: 'leak outage', source: 'https://www.pge.com/en/contact-us.html' },
    ],
  },
  {
    title: 'Food, benefits and health coverage',
    numbers: [
      { name: '211', phone: '211', note: 'Find food, shelter, housing and other local help', words: 'food shelter housing homeless rent eviction utility bill', source: 'https://www.211.org/' },
      { name: 'Santa Clara County shelter hotline', phone: '408-385-2400', note: 'Here4You, 9 AM–7 PM every day', words: 'homeless housing bed', source: 'https://www.homefirstservices.org/get-help' },
      { name: 'CalFresh (food stamps)', phone: '1-877-847-3663', note: 'Help buying groceries', words: 'groceries snap ebt', source: 'https://www.cdss.ca.gov/inforesources/calfresh' },
      { name: 'Covered California', phone: '1-800-300-1506', note: 'Health insurance', words: 'health insurance medi-cal', source: 'https://www.coveredca.com/get-help' },
      { name: 'Medicare', phone: '1-800-633-4227', note: '24 hours a day, except some federal holidays', source: 'https://www.medicare.gov/talk-to-someone' },
      { name: 'Social Security', phone: '1-800-772-1213', note: 'Mon–Fri, 8 AM–7 PM', words: 'ssi retirement', source: 'https://www.ssa.gov/agency/contact/phone.html' },
    ],
  },
  {
    title: 'Work and taxes',
    numbers: [
      { name: 'Unemployment (EDD)', phone: '1-800-300-5616', note: 'Mon–Fri, 8 AM–5 PM, except state holidays', source: 'https://edd.ca.gov/en/about_edd/contact_edd/' },
      { name: 'State disability (EDD)', phone: '1-800-480-3287', note: 'Spanish: 1-866-658-8846', source: 'https://edd.ca.gov/en/disability/contact_sdi/' },
      { name: 'Paid Family Leave (EDD)', phone: '1-877-238-4373', note: 'Spanish: 1-877-379-3819', source: 'https://edd.ca.gov/en/disability/contact_sdi/' },
      { name: 'IRS', phone: '1-800-829-1040', note: 'Federal taxes, 7 AM–7 PM', words: 'federal tax taxes', source: 'https://www.irs.gov/help/let-us-help-you' },
    ],
  },
  {
    title: 'Getting around',
    numbers: [
      { name: '511', phone: '511', note: 'Transit and traffic', words: 'transit traffic bus train bart ferry', source: 'https://511.org/' },
      { name: 'Clipper card', phone: '1-877-878-8883', note: 'Mon–Fri, 7 AM–6 PM. Sat, 9 AM–1 PM', source: 'https://www.clippercard.com/' },
      { name: 'Oakland airport', phone: '510-563-3300', note: 'Main office', source: 'https://www.iflyoak.com/business/contact-us/' },
      { name: 'San José airport', phone: '408-392-3600', note: 'Customer service', source: 'https://www.flysanjose.com/contact' },
      { name: 'SFO airport', phone: '650-821-8211', note: 'Paging someone in the airport', source: 'https://www.flysfo.com/contact-sfo' },
      { name: 'Amtrak', phone: '1-800-872-7245', note: 'Train tickets', words: 'train ticket', source: 'https://www.amtrak.com/contact-us' },
      { name: 'Greyhound', phone: '1-800-231-2222', note: '24 hours a day. Booking by phone costs $25', words: 'bus ticket', source: 'https://www.greyhound.com/help-and-info/contact-us' },
    ],
  },
  {
    title: 'Home and utilities',
    numbers: [
      { name: 'PG&E home billing', phone: '1-877-660-6789', note: 'Gas and electric bills', words: 'gas electric electricity bill', source: 'https://www.pge.com/en/contact-us.html' },
      { name: 'PG&E business', phone: '1-800-468-4743', note: 'Business customers', source: 'https://www.pge.com/en/contact-us.html' },
      { name: 'East Bay water (EBMUD)', phone: '1-866-403-2683', note: 'Water emergencies, 24 hours a day', source: 'https://www.ebmud.com/contact-us' },
      { name: 'San Francisco water (SFPUC)', phone: '415-551-3000', note: 'Mon–Fri, 9 AM–4:30 PM, except holidays', words: 'bill', source: 'https://www.sfpuc.gov/about-us/contact-us' },
      { name: 'San Francisco trash (Recology)', phone: '415-330-1300', note: 'Help finding your trash company', words: 'garbage recycling compost', source: 'https://www.recology.com/recology-san-francisco/contact/' },
      { name: 'Call before you dig', phone: '811', note: 'Before any digging in your yard', words: 'digging', source: 'https://usanorth811.org/' },
    ],
  },
  {
    title: 'Mail, documents and complaints',
    numbers: [
      { name: 'US Postal Service', phone: '1-800-275-8777', note: 'Mail and package problems', words: 'mail package post office usps', source: 'https://www.usps.com/help/contact-us.htm' },
      { name: 'US passports', phone: '1-877-487-2778', note: 'Passport questions', source: 'https://www.usa.gov/agencies/bureau-of-consular-affairs' },
      { name: 'Voter hotline', phone: '1-800-345-8683', note: 'Spanish: 1-800-232-8682', words: 'vote voting election register', source: 'https://www.sos.ca.gov/elections/contact' },
      { name: 'Consumer Affairs', phone: '1-800-952-5210', note: 'Businesses and professional licenses', words: 'complaint license contractor scam', source: 'https://www.dca.ca.gov/about_us/contactus.shtml' },
    ],
  },
]

const ADDRESS = /\b\d+\s+([\w.]+\s+){1,3}(street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|way|lane|ln)\b/gi
const NON_EMERGENCY = /\bnon[\s-]?emergency\b/gi
/** Whole phrases, because words like "hurt" alone usually mean something else. */
const CRISIS = /\bself[\s-]?harm|\b(kill|hurt|harm|cut)(ing|ting)? myself\b|\b(end|ending|take|taking) (my (own )?life|it all)\b|\bwant to die\b/i
const FILLER = new Set(['support', 'help', 'line', 'hotline', 'call', 'phone', 'number'])

/** Numbers the search names, then those whose name or extra words share a whole word with it. A crisis always gets 988 first. */
export function numbersFor(query: string, limit = 3) {
  const calm = query.search(NON_EMERGENCY) >= 0
  const crisis = CRISIS.test(query)
  const text = query.replace(ADDRESS, ' ').replace(NON_EMERGENCY, ' ')
  const stem = (w: string) => (w.length > 4 ? w.replace(/s$/, '') : w)
  const wordsIn = (t: string) => keywordsOf(t).filter((w) => !FILLER.has(w)).map(stem)
  const wanted = wordsIn(text)
  const named = (phone: string) =>
    phone.length === 3
      ? new RegExp(`(?<![$\\d-])\\b${phone}\\b(?!-)`).test(text)
      : text.replace(/\D/g, '').includes(phone.replace(/\D/g, '').slice(-10))
  return KEY_NUMBERS.flatMap((g) => g.numbers)
    .filter((n) => !(calm && n.phone === '911'))
    .map((n) => {
      const has = new Set(wordsIn(`${n.name} ${n.words ?? ''}`))
      const shared = wanted.filter((w) => has.has(w)).length
      return { n, score: shared + (named(n.phone) ? 100 : 0) + (crisis && n.phone === '988' ? 1000 : 0) }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.n)
}
