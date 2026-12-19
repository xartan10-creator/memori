-- Phase 2: manager-only statistics, with RLS still applied to every table.
create function public.memori_manage_stats(p_event uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
  if not memori_private.can_manage(p_event) then
    raise exception 'Event manager required' using errcode='42501';
  end if;
  if not exists(select 1 from public.events where id=p_event) then
    raise exception 'Event not found' using errcode='22023';
  end if;
  select jsonb_build_object(
    'guests',(select count(*) from public.guests where event_id=p_event),
    'contributors',count(distinct guest_id) filter(where status='ready'),
    'photos',count(*) filter(where kind='photo' and status='ready'),
    'notes',count(*) filter(where kind='note' and status='ready'),
    'tapes',count(*) filter(where kind='tape' and status='ready'),
    'pending',count(*) filter(where status='pending'),
    'failed',count(*) filter(where status='failed'),
    'removed',count(*) filter(where status='removed'),
    'contribution_bytes',coalesce(sum(media_bytes),0),
    'album_bytes',(select coalesce(sum(media_bytes),0) from public.albums where event_id=p_event),
    'reveal_ready',count(*) filter(where status='ready')>0
      and count(*) filter(where status in ('pending','failed'))=0
      and exists(select 1 from public.albums where event_id=p_event and kind='highlight' and aspect='landscape' and status='ready')
      and exists(select 1 from public.albums where event_id=p_event and kind='complete' and aspect='portrait' and status='ready')
  ) into result from public.contributions where event_id=p_event;
  return result;
end $$;
revoke all on function public.memori_manage_stats(uuid) from public, anon, authenticated, service_role;
grant execute on function public.memori_manage_stats(uuid) to authenticated;

-- Atomic metadata and settings changes, without escalating existing admin privileges.
create function public.memori_update_event(p_event uuid,p_title text,p_date date,p_type text,
 p_photo int,p_note int,p_tape int,p_seconds int,p_appearance jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare event_status text;
begin
  if not memori_private.is_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  select status into event_status from public.events where id=p_event for update;
  if not found or event_status not in ('upcoming','collecting') then
    raise exception 'Event settings are locked once preparation begins' using errcode='22023';
  end if;
  update public.events set title=btrim(p_title),event_date=p_date,event_type=p_type where id=p_event;
  update public.event_settings set photo_limit=p_photo,note_limit=p_note,tape_limit=p_tape,
    tape_max_seconds=p_seconds,appearance=p_appearance where event_id=p_event;
end $$;
revoke all on function public.memori_update_event(uuid,text,date,text,int,int,int,int,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.memori_update_event(uuid,text,date,text,int,int,int,int,jsonb) to authenticated;

