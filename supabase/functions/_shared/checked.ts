import { type Found, plain, ZIP_NEIGHBORHOODS } from './sources.ts'

/**
 * Places found in Overture Maps or community guides, with details read by a person or AI from each place's own website,
 * or from the state or federal agency that lists it.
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
  /** Official pages about the place. The first one is shown as the source. */
  pages: string[]
  /** The hours and rules as the website words them. */
  proof: string[]
  schedule: string
  /** Only when the website gives a price. */
  cost?: string
  eligibility: string
  know: [string, string]
  /** "Free" only when the website says it is free. */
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
  {
    id: 'alameda-county-elections', title: 'Alameda County Registrar of Voters', category: 'City & State Services',
    city: 'Oakland', address: '1225 Fallon St, Room G-1, Oakland, CA 94612', phone: '(510) 272-6933',
    pages: ['https://www.sos.ca.gov/elections/voting-resources/county-elections-offices'],
    proof: ['(510) 272-6982 Fax Hours: 8:30 a.m. - 5:00 p.m.'],
    schedule: '8:30 AM–5 PM. Call for days and holidays',
    eligibility: 'Alameda County voters, including Oakland and Berkeley',
    know: ['The county office for voting and elections.', 'Office hours come from the California Secretary of State.'],
  },
  {
    id: 'san-francisco-elections', title: 'San Francisco Department of Elections', category: 'City & State Services',
    city: 'San Francisco', address: '1 Dr. Carlton B. Goodlett Pl, Room 48, San Francisco, CA 94102', phone: '(415) 558-6100',
    pages: ['https://www.sf.gov/departments--department-elections'],
    proof: ['Friday 8:00 am to 5:00 pm', 'City Hall, Room 48'],
    schedule: 'Mon–Fri, 8 AM–5 PM',
    eligibility: 'San Francisco voters',
    know: ['The city office for voting and elections.', 'It is in Room 48 of City Hall and closes on public holidays.'],
  },
  {
    id: 'santa-clara-county-elections', title: 'Santa Clara County Registrar of Voters', category: 'City & State Services',
    city: 'San Jose', address: '1555 Berger Dr, Building 2, San Jose, CA 95112', phone: '(408) 299-8683',
    pages: ['https://www.sos.ca.gov/elections/voting-resources/county-elections-offices'],
    proof: ['(408) 998-7314 Fax Hours: 8:00 a.m. - 5:00 p.m.'],
    schedule: '8 AM–5 PM. Call for days and holidays',
    eligibility: 'Santa Clara County voters, including San Jose',
    know: ['The county office for voting and elections.', 'Office hours come from the California Secretary of State.'],
  },
  {
    id: 'san-francisco-city-hall', title: 'San Francisco City Hall and 311', category: 'City & State Services',
    city: 'San Francisco', address: '1 Dr. Carlton B. Goodlett Pl, San Francisco, CA 94102', phone: '(415) 701-2311',
    pages: ['https://www.sf.gov/location--san-francisco-city-hall', 'https://www.sf.gov/departments--311-customer-service-center'],
    proof: ['Friday 8:00 am to 6:00 pm', '24 hours a day, 7 days a week', 'over 160 languages'],
    schedule: 'City Hall: Mon–Fri, 8 AM–6 PM. 311 by phone: 24 hours a day',
    eligibility: 'Residents, visitors and businesses',
    know: ['Call 311 in the city, or this number from outside it, to report a problem or ask about a service.', 'Phone help is available in over 160 languages.'],
  },
  {
    id: 'oakland-city-hall', title: 'Oakland City Hall and OAK 311', category: 'City & State Services',
    city: 'Oakland', address: '1 Frank H. Ogawa Plaza, Oakland, CA 94612', phone: '(510) 615-5566',
    pages: ['https://www.oaklandca.gov/My-Household/Report-an-Issue-OAK-311'],
    proof: ['For urgent issues, call 311', 'Illegal Dumping'],
    schedule: 'Call for hours',
    eligibility: 'Anyone with an Oakland city question or problem',
    know: ['Call 311 or this number about urgent problems such as flooding, downed trees or broken traffic signals.', 'Report illegal dumping, graffiti and other problems on the website.'],
  },
  {
    id: 'berkeley-city-hall', title: 'Berkeley City Offices and 311', category: 'City & State Services',
    city: 'Berkeley', address: '2180 Milvia St, Berkeley, CA 94704', phone: '(510) 981-2489',
    pages: ['https://berkeleyca.gov/your-government/about-us/contact-us'],
    proof: ['311 Customer Service'],
    schedule: 'Call for hours',
    eligibility: 'Anyone with a Berkeley city question or problem',
    know: ['Call for help with city services or to reach the right department.', 'City offices close on holidays and some other days, so call before you visit.'],
  },
  {
    id: 'san-jose-city-hall', title: 'San José City Hall', category: 'City & State Services',
    city: 'San Jose', address: '200 E Santa Clara St, San Jose, CA 95113', phone: '(408) 535-3500',
    pages: ['https://www.sanjoseca.gov/'],
    proof: ['Report an issue'],
    schedule: 'Call for hours',
    eligibility: 'Anyone with a San José city question or problem',
    know: ['Call for help with city services or to reach the right department.', 'You can also report a problem on the city website.'],
  },
  {
    id: 'ac-transit-customer-service', title: 'AC Transit Customer Service Center', category: 'City & State Services',
    city: 'Oakland', address: '1600 Franklin St, Oakland, CA 94612', phone: '(510) 891-4777',
    pages: ['https://www.actransit.org/contact-us'],
    proof: ['Monday through Friday, excluding holidays, 8am to 5pm', 'third Tuesday of every month from 2pm to 3pm', 'Mon-Fri 6 am to 7 pm, and Sat-Sun 9 am to 5 pm'],
    schedule: 'Office: Mon–Fri, 8 AM–5 PM. Phone: Mon–Fri, 6 AM–7 PM; Sat–Sun, 9 AM–5 PM',
    eligibility: 'Everyone',
    know: ['Help with East Bay buses and trip planning. Choose option 2 when you call.', 'The office closes on holidays and from 2 to 3 PM on the third Tuesday of each month.'],
  },
  {
    id: 'muni-customer-service', title: 'Muni Customer Service Center', category: 'City & State Services',
    city: 'San Francisco', address: '11 South Van Ness Ave, San Francisco, CA 94103', phone: '(415) 701-3000',
    pages: ['https://www.sfmta.com/places/sfmta-customer-service-center'],
    proof: ['Monday - Friday from 8:00 A.M. - 5:00 P.M.', 'Closed on Federal Holidays'],
    schedule: 'Mon–Fri, 8 AM–5 PM',
    eligibility: 'Everyone',
    know: ['In-person help from the agency that runs Muni buses and trains.', 'Closed on federal holidays. The entrance has wheelchair access.'],
  },
  {
    id: 'vta-headquarters', title: 'VTA Headquarters', category: 'City & State Services',
    city: 'San Jose', address: '3331 N First St, San Jose, CA 95134', phone: '(408) 321-2300',
    pages: ['https://www.vta.org/about/contact'],
    proof: ['Monday - Friday 8:30 am to 4 pm', '6:00 am to 7:00 pm from Monday to Friday and Saturday from 7:30 am to 4:00 pm'],
    schedule: 'Lobby: Mon–Fri, 8:30 AM–4 PM. Phone: Mon–Fri, 6 AM–7 PM; Sat, 7:30 AM–4 PM',
    eligibility: 'Everyone',
    know: ['Help with Santa Clara County buses and light rail, maps and Clipper cards.', 'The lobby is closed on weekends and major holidays.'],
  },
  {
    id: 'vta-downtown', title: 'VTA Downtown Customer Service Center', category: 'City & State Services',
    city: 'San Jose', address: '2 North Market St, San Jose, CA 95113', phone: '(408) 321-2300',
    pages: ['https://www.vta.org/about/contact'],
    proof: ['Monday - Friday 9 am to 6 pm', 'Inquire about Lost & Found items'],
    schedule: 'Mon–Fri, 9 AM–6 PM',
    eligibility: 'Everyone',
    know: ['Buy Clipper cards, pick up maps and ask about lost items.', 'Call about holiday closures before you go.'],
  },
  {
    id: 'highland-hospital', title: 'Highland Hospital (Wilma Chan Campus)', category: 'Hospitals & Clinics',
    city: 'Oakland', address: '1411 E 31st St, Oakland, CA 94602', phone: '(510) 437-4800',
    pages: ['https://www.alamedahealthsystem.org/locations/highland-hospital/'],
    proof: ['regional trauma center', 'If you have a serious emergency, call 911'],
    schedule: 'Call for clinic and visiting hours',
    eligibility: 'Call to check coverage and appointments',
    know: ['For a serious emergency, call 911.', 'A public hospital with a trauma center, emergency care and specialty clinics.'],
  },
  {
    id: 'mandela-grocery', title: 'Mandela Grocery Cooperative', category: 'Food & Essentials',
    city: 'Oakland', neighborhood: 'West Oakland', address: '1430 7th St, Oakland, CA 94607', phone: '(510) 452-1133',
    pages: ['https://www.mandelagrocery.coop/'],
    proof: ['worker-owned grocery store', '50% off CA grown fruits & vegetables for customers with EBT'],
    schedule: 'Open Mon–Sat. Call for hours and Sunday opening',
    eligibility: 'Everyone',
    know: ['A worker-owned grocery store, with 50% off California-grown fruits and vegetables if you use EBT.', 'Its website shows two different sets of hours, so call before you go.'],
  },
  {
    id: 'oakland-african-american-chamber', title: 'Oakland African American Chamber of Commerce', category: 'Career & Workshops',
    city: 'Oakland', address: '654 13th St, Suites 201 and 202, Oakland, CA 94612', phone: '(510) 268-1600',
    pages: ['https://oaacc.org/'],
    proof: ['support Black-owned businesses', 'Suites 201 & 202'],
    schedule: 'Call for hours',
    eligibility: 'Call to ask about membership and events',
    know: ['Programs and events that support Black-owned businesses.', 'The office is in Preservation Park.'],
  },
  {
    id: 'sf-african-american-chamber', title: 'San Francisco African American Chamber of Commerce', category: 'Career & Workshops',
    city: 'San Francisco', address: '1485 Bayshore Blvd, Suite 427, San Francisco, CA 94124', phone: '(415) 749-6400',
    pages: ['https://www.sfaacc.org/'],
    proof: ['our doors are open to every small business in San Francisco', 'Membership starts at $300'],
    schedule: 'Call before visiting',
    eligibility: 'Every small business in San Francisco',
    know: ['Helps Black-owned businesses find customers, contracts and funding.', 'Membership starts at $300. You can search its member directory online.'],
  },
  {
    id: 'la-cocina', title: 'La Cocina', category: 'Career & Workshops',
    city: 'San Francisco', neighborhood: 'Mission', address: '2948 Folsom St, San Francisco, CA 94110', phone: '(415) 824-2729',
    pages: ['https://www.lacocinasf.org/how-the-program-works', 'https://www.lacocinasf.org/commercial-kitchen-rental'],
    proof: ['works exclusively with low and very low income entrepreneurs', 'Requirements for Commercial Rental', 'Kitchen rental starts at $30/hour', 'Minimum rental commitment: 10 hours per month'],
    schedule: 'Call for hours',
    cost: 'Kitchen rental: from $30 an hour, 10 hours a month minimum',
    eligibility: 'Training program: low-income food entrepreneurs only. Kitchen rental: apply separately',
    know: ['Its training program helps people start a food business, mainly women, immigrants and people of color.', 'Renting a kitchen needs a business registration, permits and insurance.'],
  },
  {
    id: 'gardens-at-lake-merritt', title: 'Gardens at Lake Merritt', category: 'Parks & Outdoors',
    city: 'Oakland', address: '666 Bellevue Ave, Oakland, CA 94610', phone: '',
    pages: ['https://gardensatlakemerritt.org/'],
    proof: ['Monday Thru Friday: 7:30 am – 3:00 pm', 'Weekends : 8:00 am – 4:00 pM', 'ENTRY IS FREE'],
    schedule: 'Mon–Fri, 7:30 AM–3 PM. Sat–Sun, 8 AM–4 PM',
    eligibility: 'Everyone',
    know: ['Themed gardens in Lakeside Park, including a bonsai garden.', 'Closed on Thanksgiving, Christmas Day and New Year’s Day.'],
    tags: ['Free'],
  },
  {
    id: 'berkeley-rose-garden', title: 'Berkeley Rose Garden', category: 'Parks & Outdoors',
    city: 'Berkeley', address: '1201 Euclid Ave, Berkeley, CA 94708', phone: '',
    pages: ['https://berkeleyca.gov/community-recreation/parks-recreation/parks/berkeley-rose-garden-park'],
    proof: ['Hours: 6 AM to 10 PM', 'Entry is free', 'upper overlook is accessible by wheelchair'],
    schedule: 'Daily, 6 AM–10 PM, unless posted otherwise',
    eligibility: 'Everyone',
    know: ['1,500 rose bushes and Bay views. Roses are best from mid-May through September.', 'Paths can be steep, but the upper overlook is wheelchair accessible.'],
    tags: ['Free'],
  },
  {
    id: 'salesforce-park', title: 'Salesforce Park', category: 'Parks & Outdoors',
    city: 'San Francisco', neighborhood: 'SOMA', address: '425 Mission St, San Francisco, CA 94105', phone: '(415) 597-4620',
    pages: ['https://www.tjpa.org/salesforce-transit-center/salesforce-park', 'https://www.tjpa.org/about-tjpa/contact-us'],
    proof: ['May 1 - October 31 | 6 a.m. to 9 p.m.', 'November 1 - April 30 | 6 a.m. to 8 p.m.', 'Everyone’s welcome to enjoy this 5.4 acre public park'],
    schedule: 'May–Oct: 6 AM–9 PM. Nov–Apr: 6 AM–8 PM. Hours can change',
    eligibility: 'Everyone',
    know: ['A 5.4-acre public park on the roof of the Salesforce Transit Center.', 'The phone number is the transit center office, open Mon–Fri, 8 AM–5 PM.'],
  },
  {
    id: 'east-bay-regional-parks', title: 'East Bay Regional Park District (Main Office)', category: 'Parks & Outdoors',
    city: 'Oakland', address: '2950 Peralta Oaks Ct, Oakland, CA 94605', phone: '1-888-327-2757',
    pages: ['https://www.ebparks.org/contact'],
    proof: ['Monday through Friday, 8:30am to 5pm', 'Park District Headquarters Hours'],
    schedule: 'Office: Mon–Fri, 8:30 AM–5 PM',
    eligibility: 'Everyone',
    know: ['Call for park information and brochures.', 'This is the office, not a park. Find parks and trails on its website.'],
  },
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
    cost: p.cost ?? (p.tags?.includes('Free') ? 'Free' : "Website doesn't say. Ask before you go"),
    eligibility: p.eligibility,
    schedule_text: p.schedule,
    what_to_know: p.know,
    tags: p.tags ?? [],
    source_url: p.pages[0],
  }
}
