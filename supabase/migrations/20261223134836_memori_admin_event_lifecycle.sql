-- Archive is non-destructive. Permanent deletion closes the event first,
-- drains in-flight uploads, removes actual objects via the Storage API,
-- and only then cascades event-local database rows.
alter table public.events add column purge_requested_at timestamptz;
alter table public.events drop constraint events_check1;
alter table public.events add constraint events_reveal_dates_check check (
 ((status in ('revealed','archived')) and revealed_at is not null and guest_access_until is not null and guest_access_until>revealed_at)
 or ((status in ('upcoming','collecting','preparing','archived')) and revealed_at is null and guest_access_until is null)
);
alter table public.events add constraint events_purge_archived_check check (purge_requested_at is null or status='archived');

-- Internal helper: called only by the two authorized routines below.
create function memori_private.close_for_archive(p_event uuid,p_actor uuid,p_delete boolean)
returns void language plpgsql security invoker set search_path='' as $$
declare e public.events%rowtype;
begin
 select * into e from public.events where id=p_event for update;
 if not found then raise exception 'Event not found' using errcode='22023';end if;
 if not p_delete and e.status='revealed' and e.guest_access_until>clock_timestamp() then
  raise exception 'Guest album access lasts seven days. Archive after it expires.' using errcode='22023';
 end if;
 if e.status<>'archived' then
  update public.events set status='archived',collection_closes_at=null,scheduled_reveal_at=null where id=p_event;
  insert into public.activity_logs(event_id,actor_id,action,details)
  values(p_event,p_actor,'event_archived',jsonb_build_object('previous',e.status,'source',case when p_delete then 'deletion' else 'admin' end));
 end if;
 -- Revoke all unfinished render upload leases and verifier tokens.
 update public.render_jobs set status='cancelled',lease_until=null,verification_token=null,verification_until=null,updated_at=now()
 where event_id=p_event and status in ('running','queued');
end $$;
revoke all on function memori_private.close_for_archive(uuid,uuid,boolean) from public,anon,authenticated,service_role;

create function memori_private.admin_archive_event(p_event uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not memori_private.is_admin() then raise exception 'Administrator access required' using errcode='42501';end if;
 perform memori_private.close_for_archive(p_event,auth.uid(),false);
end $$;
revoke all on function memori_private.admin_archive_event(uuid) from public,anon,authenticated,service_role;
grant execute on function memori_private.admin_archive_event(uuid) to authenticated;
create function public.memori_admin_archive_event(p_event uuid)
returns void language sql security invoker set search_path='' as $$select memori_private.admin_archive_event(p_event)$$;
revoke all on function public.memori_admin_archive_event(uuid) from public,anon,authenticated,service_role;
grant execute on function public.memori_admin_archive_event(uuid) to authenticated;

-- Only the authenticated Edge Function may call this service-only procedure.
-- Verify the actual actor against the current Auth record and admin table on
-- EVERY step, including retries. Never trust a browser's role claim.
create function memori_private.event_delete_step(p_event uuid,p_user uuid,p_title text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.events%rowtype; remaining int; items jsonb;
begin
 if not exists(select 1 from public.admins a join auth.users u on u.id=a.user_id
    where a.user_id=p_user and not coalesce(u.is_anonymous,false) and u.email_confirmed_at is not null and u.email is not null) then
  raise exception 'Administrator access required' using errcode='42501';
 end if;
 if p_event is null or p_title is null or char_length(p_title) not between 1 and 160 then
  raise exception 'Type the exact event name' using errcode='22023';
 end if;
 select * into e from public.events where id=p_event for update;
 if not found then return jsonb_build_object('status','deleted');end if;
 if e.title is distinct from p_title then raise exception 'Type the exact event name' using errcode='22023';end if;
 if e.purge_requested_at is null then
  perform memori_private.close_for_archive(p_event,p_user,true);
  update public.events set purge_requested_at=clock_timestamp() where id=p_event returning * into e;
 end if;
 -- Free-plan Edge Functions may run for 150 seconds. Wait five minutes
 -- after closing admission so an in-flight service upload cannot race cleanup.
 remaining:=greatest(0,ceil(extract(epoch from (e.purge_requested_at+interval '5 minutes'-clock_timestamp())))::int);
 if remaining>0 then return jsonb_build_object('status','waiting','retryAfter',remaining);end if;
 -- Storage metadata is read-only here. Include unreferenced/older portraits
 -- and interrupted uploads, but never any other event or bucket.
 select coalesce(jsonb_agg(jsonb_build_object('bucket',o.bucket_id,'key',o.name)),'[]'::jsonb) into items
 from (select bucket_id,name from storage.objects
       where bucket_id in ('memori-media','memori-albums') and name like p_event::text||'/%'
       order by bucket_id,name limit 100) o;
 if jsonb_array_length(items)>0 then return jsonb_build_object('status','cleanup','objects',items);end if;
 -- The event row (and its private records, via existing cascades) is removed
 -- only after there are no objects remaining under this exact UUID prefix.
 delete from public.events where id=p_event and status='archived' and purge_requested_at is not null;
 if not found then raise exception 'Deletion state changed' using errcode='22023';end if;
 return jsonb_build_object('status','deleted');
end $$;
revoke all on function memori_private.event_delete_step(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function memori_private.event_delete_step(uuid,uuid,text) to service_role;
create function public.memori_event_delete_step(p_event uuid,p_user uuid,p_title text)
returns jsonb language sql security invoker set search_path='' as $$select memori_private.event_delete_step(p_event,p_user,p_title)$$;
revoke all on function public.memori_event_delete_step(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.memori_event_delete_step(uuid,uuid,text) to service_role;
