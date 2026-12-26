-- Run once per project, after replacing <ref>. Refreshes imported listings every morning (12:00 UTC is 4 or 5 AM in California).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('import-listings', '0 12 * * *', $$
  select net.http_post(
    url := 'https://<ref>.supabase.co/functions/v1/import-listings',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-import-token', (select token::text from private.import_token limit 1)),
    body := jsonb_build_object('source', source),
    timeout_milliseconds := 150000
  )
  from unnest(array['health-centers', 'library-events', 'schools', 'parks', 'san-jose-libraries', 'legal-aid', 'checked-places']) as source;
$$);
