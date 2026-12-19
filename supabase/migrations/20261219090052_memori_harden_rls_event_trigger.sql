-- Remove browser execution grants from Supabase's automatic RLS event-trigger function.
-- The ensure_rls trigger continues to run for new tables.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
