# Neighborhood Pulse

A free, open source directory of community resources and events in San Francisco, Oakland, San Jose and Berkeley.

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

Food listings live in `supabase/functions/_shared/checked.ts`. Each import rereads the place's website and hides the listing if its address, phone or hours are no longer there.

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
npx supabase functions deploy
```

To use another OpenAI-compatible provider, leave out `OPEN_ROUTER_API_KEY` and set `LLM_API_KEY`, `LLM_MODEL` and, unless it's OpenAI, `LLM_BASE_URL`.

To load the real listings and refresh them daily, replace `<ref>` in `supabase/schedule_import.sql` and run it once in the SQL editor.

People sign in with Google and pick a public username. Turn Google on under Authentication → Providers; until then the app shows email sign-in. Submitted listings stay hidden until an owner approves them on the Review screen. To make someone an owner, run `insert into private.owners values ('their-email')` in the SQL editor, with the email in lowercase.

Build the site with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` set. In Supabase under Authentication → URL Configuration, set the Site URL to the site's address so email links return to it.

The AI provider needs an OpenAI-compatible chat API with JSON schema output and image input. Quick-Fill reads pasted text and flyer photos; it doesn't open links. Without a key, search falls back to keyword matching and Quick-Fill is unavailable; everything else works.

## Contributing

Found a wrong phone number or a closed place? Use "Flag Change" in the app or open an issue. Code changes are welcome as pull requests; please run the checks above first.

## License

The code is under the [MIT License](LICENSE). Listing data belongs to the sources above and keeps their terms.
