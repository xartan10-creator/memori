-- Trusted authenticated Edge Function needs to commit a validated portrait.
-- No guest or manager client receives write privileges.
grant select,insert,update on public.event_cinema_settings to service_role;
