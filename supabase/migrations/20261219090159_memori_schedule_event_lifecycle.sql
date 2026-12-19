-- Schedule lifecycle checks server-side; no browser needs to stay open.
-- The worker does not render media or publish before verified albums exist.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
revoke all on schema cron from public, anon, authenticated;
select cron.schedule('memori-event-lifecycle','* * * * *','select memori_private.advance_due_events();');
