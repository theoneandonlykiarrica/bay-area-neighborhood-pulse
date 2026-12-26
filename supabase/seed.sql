-- Sample data: organizations and details are fictional. Replace before a public launch.
-- Event dates are relative to when the seed runs.
with clock as (
  select now() at time zone 'America/Los_Angeles' as local_now,
         date_trunc('day', now() at time zone 'America/Los_Angeles') as today
), dates as (
  select
    least(greatest(date_trunc('hour', local_now) + interval '2 hours', today + interval '18 hours'),
          today + interval '23 hours 30 minutes') as tonight,
    -- Next Saturday strictly after today.
    today + make_interval(days => 1 + (12 - extract(dow from local_now)::int) % 7) as saturday,
    today
  from clock
)
insert into public.listings (
  id, type, title, category, neighborhood, address, transit_note, cost, schedule_text,
  hours, event_date, event_end, what_to_know, tags, last_verified_at, eligibility, phone, status
)
select v.id::uuid, v.type, v.title, v.category, v.neighborhood, v.address, v.transit_note, v.cost,
  v.schedule_text, v.hours::jsonb,
  v.starts at time zone 'America/Los_Angeles',
  v.ends at time zone 'America/Los_Angeles',
  v.what_to_know, v.tags, now() - v.verified_ago, v.eligibility, v.phone, 'approved'
from dates d cross join lateral (values
  ('a0000000-0000-4000-8000-000000000001', 'resource', 'Mission Table Community Pantry',
   'Food Banks', 'Mission', '2900 16th St, San Francisco, CA 94103', '2 blocks from 16th St BART',
   'Free', 'Mon–Sat, 9 AM–6 PM',
   '[{"days":[1,2,3,4,5,6],"open":"09:00","close":"18:00"}]', null::timestamp, null::timestamp,
   array['Bring a bag or cart for your groceries.', 'Same-day pickup; come any time during open hours.'],
   array['Free','Walk-Ins Welcome','Family-Friendly','Transit Accessible','No ID Needed'], interval '1 day', 'No ID or proof of address required', '415-555-0101'),
  ('a0000000-0000-4000-8000-000000000002', 'resource', 'SOMA Commons Work Room',
   'Workspaces & Wi-Fi', 'SOMA', '900 Folsom St, San Francisco, CA 94107', '6-minute walk from Powell St BART',
   'Free', 'Daily, 8 AM–9 PM',
   '[{"days":[0,1,2,3,4,5,6],"open":"08:00","close":"21:00"}]', null, null,
   array['Quiet tables, outlets and free Wi-Fi. Bring your own laptop.', 'Two-hour limit when it is full.'],
   array['Free','Walk-Ins Welcome','Transit Accessible'], interval '3 days', 'Open to all; no membership needed', '415-555-0102'),
  ('a0000000-0000-4000-8000-000000000003', 'resource', 'Tenderloin Neighbors Health Clinic',
   'Hospitals & Clinics', 'Tenderloin', '300 Turk St, San Francisco, CA 94102', '5-minute walk from Civic Center BART',
   'Sliding Scale', 'Mon–Fri, 8:30 AM–5 PM; walk-ins until 3 PM',
   '[{"days":[1,2,3,4,5],"open":"08:30","close":"17:00"}]', null, null,
   array['Walk-ins are seen in order of arrival until 3 PM.', 'Fees depend on income, and staff never ask about immigration status.'],
   array['Walk-Ins Welcome','Transit Accessible'], interval '6 days', 'No insurance needed', '415-555-0103'),
  ('a0000000-0000-4000-8000-000000000004', 'resource', 'Bayview Family Resource Hub',
   'Family Support', 'Bayview', '4900 3rd St, San Francisco, CA 94124', 'Steps from the T Third St stop at Palou',
   'Free', 'Tue–Sat, 10 AM–6 PM',
   '[{"days":[2,3,4,5,6],"open":"10:00","close":"18:00"}]', null, null,
   array['Diapers, school supplies and a supervised playroom; no referral needed.', 'One supply pickup per week.'],
   array['Free','Walk-Ins Welcome','Family-Friendly','Transit Accessible'], interval '12 days', 'San Francisco families with children under 18', '415-555-0104'),
  ('a0000000-0000-4000-8000-000000000005', 'event', 'Neighbors'' Supper at the Mission',
   'Community Gatherings', 'Mission', '3200 24th St, San Francisco, CA 94110', '3 blocks from 24th St BART',
   'Free', 'Tonight only; doors open at the start time', null, d.tonight, d.tonight + interval '2 hours',
   array['No RSVP needed; just show up.', 'Hot vegetarian and meat options until the food runs out.'],
   array['Free','Walk-Ins Welcome','Family-Friendly','Transit Accessible'], interval '5 hours', 'Open to all', '415-555-0105'),
  ('a0000000-0000-4000-8000-000000000006', 'event', 'Free Resume & Interview Workshop',
   'Career & Workshops', 'SOMA', '1000 Howard St, San Francisco, CA 94103', '7-minute walk from Civic Center BART',
   'Free', 'Saturday, 11 AM–1 PM', null, d.saturday + interval '11 hours', d.saturday + interval '13 hours',
   array['Bring a resume on paper or your phone.', 'Laptops are available to borrow.'],
   array['Free','Walk-Ins Welcome','Transit Accessible'], interval '2 days', 'Open to all job seekers', '415-555-0106'),
  ('a0000000-0000-4000-8000-000000000007', 'event', 'Sunset Garden Skill-Share',
   'Community Gatherings', 'Sunset', '1900 Irving St, San Francisco, CA 94122', '1 block from the N Judah at 20th Ave',
   'Free', 'Sunday, 10 AM–12:30 PM', null, d.saturday + interval '34 hours', d.saturday + interval '36 hours 30 minutes',
   array['No experience needed; tools and gloves are provided.', 'Swap seeds or take some home.'],
   array['Free','Walk-Ins Welcome','Family-Friendly','Transit Accessible'], interval '4 days', 'All ages; children need an adult with them', '415-555-0107'),
  ('a0000000-0000-4000-8000-000000000008', 'event', 'Bayview Makers Pop-Up & Kids'' Craft Table',
   'Community Gatherings', 'Bayview', '5000 3rd St, San Francisco, CA 94124', 'T Third St stop at Quesada',
   'Free entry', 'Saturday, 12–4 PM', null, d.saturday + interval '7 days 12 hours', d.saturday + interval '7 days 16 hours',
   array['Bring cash if you want to buy from local makers.', 'The craft table is first come, first served, and supplies are included.'],
   array['Free','Family-Friendly','Transit Accessible'], interval '1 day', 'Open to all', '415-555-0108')
) as v(id, type, title, category, neighborhood, address, transit_note, cost, schedule_text,
  hours, starts, ends, what_to_know, tags, verified_ago, eligibility, phone)
on conflict (id) do update set
  category = excluded.category, what_to_know = excluded.what_to_know, tags = excluded.tags,
  eligibility = excluded.eligibility, phone = excluded.phone,
  event_date = excluded.event_date, event_end = excluded.event_end, last_verified_at = excluded.last_verified_at;
