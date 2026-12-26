# Neighborhood Pulse

A mobile-first directory of San Francisco Bay Area community resources and neighborhood events. React and Vite in front; Supabase for the database, sign-in and Edge Functions.

The listings in `supabase/seed.sql` are fictional samples for local development only. Never load them into the hosted project.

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

Checks: `npm test`, `npm run lint`, `npm run build`.

## Deploy

```sh
npx supabase link --project-ref <ref>
npx supabase db push
npx supabase secrets set OPEN_ROUTER_API_KEY=...   # LLM_MODEL is optional, default qwen/qwen4-35b-a3b
npx supabase functions deploy
```

To use another OpenAI-compatible provider, leave out `OPEN_ROUTER_API_KEY` and set `LLM_API_KEY`, `LLM_MODEL` and, unless it's OpenAI, `LLM_BASE_URL`.

Real listings come from the `import-listings` function: health centers from HRSA, checked against the national provider registry, and San Francisco Public Library events from DataSF, checked against each event's page. It also brings in public schools from NCES, San Francisco parks from DataSF, San José library branches from the library's hours page, checked against the city's list, and Bay Area Legal Aid offices from LSC, checked against each office's page. Food listings in `_shared/checked.ts` were found in Overture Maps and filled in from each place's own website; each import rereads those pages and hides a listing whose details are no longer there. Listings both sources agree on show as Double-checked; the rest show as Official source. To refresh them daily, replace `<ref>` in `supabase/schedule_import.sql` and run it once in the SQL editor.

People sign in with Google and pick a public username. Turn Google on under Authentication → Providers; until then the app shows email sign-in. Submitted listings stay hidden until an owner approves them on the Review screen. To make someone an owner, run `insert into private.owners values ('their-email')` in the SQL editor, with the email in lowercase.

Build the site with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` set. In Supabase under Authentication → URL Configuration, set the Site URL to the site's address so email links return to it.

The AI provider needs an OpenAI-compatible chat API with JSON schema output and image input. Quick-Fill reads pasted text and flyer photos; it doesn't open links. Without a key, search falls back to keyword matching and Quick-Fill is unavailable; everything else works.
