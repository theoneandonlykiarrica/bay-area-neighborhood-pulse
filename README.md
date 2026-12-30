# Neighborhood Pulse

A free, open source directory of community resources and events across the San Francisco Bay Area: all nine counties and their 101 cities and towns.

**[Open the app](https://neighborhood-pulse.netlify.app)**

<p>
  <img src="docs/home.png" width="250" alt="Home screen with a search box and category buttons">
  <img src="docs/food.png" width="250" alt="Food listings with hours, address and phone">
  <img src="docs/listing.png" width="250" alt="Full details for one listing">
</p>

## Why

Benefit and resource websites are often cluttered and hard to sort through. This one puts the hours, address, phone, cost and who can come on every card, and says where the information came from.

## What it does

- **Browse without an account:** food, health care, legal aid, parks, schools, libraries and events, by city or neighborhood.
- **Search in plain words**, such as "same-day food pantry". AI matches the request to listings already in the directory.
- **Look on the web** for places the directory is missing. AI finds a place, reads its own website and keeps only details written there. An owner reviews each one before it joins the directory.
- **Save places, get directions and add events to a calendar.**
- **Contribute:** sign in, pick a public username, then comment or submit a listing. AI can fill in the form from pasted text or a flyer photo. An owner reviews every submission before it appears.

## How listings are checked

| Label | Meaning |
|---|---|
| Double-checked | Two sources agree on the key details |
| Official source | The details come from one official source, such as a public dataset or the place's own website |

A daily job imports each source again and hides listings that are no longer there.

| Listings | Source | Checked against |
|---|---|---|
| Health centers | [HRSA](https://data.hrsa.gov/data/download?titleFilter=health+center+program+service+delivery) | [National provider registry](https://npiregistry.cms.hhs.gov/) |
| San Francisco library events | [DataSF](https://data.sf.gov/Economy-and-Community/Our415-Events-and-Activities/8i3s-ih2a) | Each event's page |
| Public schools | [NCES](https://nces.ed.gov/ccd/schoolsearch/) | |
| San Francisco parks | [DataSF](https://data.sf.gov/d/gtr9-ntp6) | |
| San José libraries | [Library hours page](https://www.sjpl.org/locations-table/) | [City of San José](https://data.sanjoseca.gov/dataset/library) |
| Legal aid | [Legal Services Corporation](https://www.lsc.gov/about-lsc/what-legal-aid/get-legal-help) | Each office's page |
| Food | Each place's own website | Found through [Overture Maps](https://docs.overturemaps.org/guides/places/) |

Food listings, city offices, transit centers and other hand-checked places live in `supabase/functions/_shared/checked.ts`. Each import rereads the official page and hides the listing if its address, phone or hours are no longer there.

## Built with

React, TypeScript and Vite in front. Supabase for the database, sign-in and Edge Functions. Postgres row-level security keeps unreviewed submissions and private account details out of public reach.

## Run locally

Needs Node 24 and Docker.

```sh
npm install
npx supabase start                                     # database, auth and seed data
cp supabase/functions/.env.example supabase/functions/.env   # add your AI key and model
npx supabase functions serve
cp .env.example .env.local                             # add the publishable key from `npx supabase status`
npm run dev
```

The listings in `supabase/seed.sql` are fictional samples for local development only. Never load them into the hosted project.

Checks: `npm test`, `npm run lint`, `npm run build`.

## Deploy

```sh
npx supabase link --project-ref <ref>
npx supabase db push
npx supabase secrets set OPEN_ROUTER_API_KEY=...   # LLM_MODEL is optional, default qwen/qwen4-35b-a3b
npx supabase secrets set EXA_API_KEY=...           # optional, turns on web lookup
npx supabase functions deploy
```

To use another OpenAI-compatible provider, leave out `OPEN_ROUTER_API_KEY` and set `LLM_API_KEY`, `LLM_MODEL` and, unless it's OpenAI, `LLM_BASE_URL`.

To load the real listings and refresh them daily, replace `<ref>` in `supabase/schedule_import.sql` and run it once in the SQL editor.

People sign in with Google and pick a public username. Turn Google on under Authentication → Providers; until then the app shows email sign-in. Submitted listings stay hidden until an owner approves them on the Review screen. To make someone an owner, run `insert into private.owners values ('their-email')` in the SQL editor, with the email in lowercase.

Build the site with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` set. In Supabase under Authentication → URL Configuration, set the Site URL to the site's address so email links return to it.

The AI provider needs an OpenAI-compatible chat API with JSON schema output and image input. Quick-Fill reads pasted text and flyer photos; it doesn't open links. Without a key, search falls back to keyword matching and Quick-Fill is unavailable; everything else works.

Web lookup uses [Exa](https://exa.ai), a paid service with free monthly credit, and also needs the AI key. It makes up to four searches per lookup and stops at 40 lookups a day (`PER_DAY` in `supabase/functions/lookup-listings/index.ts`).

## Make a version for your city

Copy or fork the repo, then create your own Supabase project, hosting, AI key and Google sign-in as described above. Your version shares nothing with the Bay Area one.

1. **Cities and neighborhoods:** edit `COUNTIES` and `AREAS` in `supabase/functions/_shared/domain.ts`. The database checks city names too, so add a migration that replaces the `listings_city_check` constraint, like `supabase/migrations/20261226150000_whole_bay_area.sql`, and the column's default city.
2. **Time zone:** search the code for `America/Los_Angeles` and replace it. In the database, add a migration that changes the default of `listing_reports.reported_on`.
3. **Wording:** search for `Bay Area` in `index.html`, `src` and `supabase/functions`. The AI prompts mention it too.
4. **Listings:** the import jobs are in `JOBS` in `supabase/functions/import-listings/index.ts`. Remove the ones you don't use there and in `supabase/schedule_import.sql`.

| Job | For another city |
|---|---|
| `health-centers`, `schools` | National data. Change the `CA` filters and addresses, the San Francisco neighborhood lookup and the ZIP code neighborhoods in `_shared/sources.ts` |
| `legal-aid` | National data. Replace the organization name and `LEGAL_OFFICES` in `_shared/places.ts` with your local offices |
| `library-events`, `parks`, `san-jose-libraries` | Local data. Write a new job for your city's own sources |
| `checked-places` | Replace the places in `_shared/checked.ts` with ones you have checked on their own websites |

Each job has an `atLeast` number and stops if a source returns fewer listings than that. Lower it for a smaller city. Check each new source's terms before reusing its data, and update the tests in `src/lib` to match your places.

Keep the copyright notice in `LICENSE`.

## Contributing

Found a wrong phone number or a closed place? Use "Flag Change" in the app or open an issue. Code changes are welcome as pull requests; please run the checks above first.

## License

The code is under the [MIT License](LICENSE). Listing data belongs to the sources above and keeps their terms.
