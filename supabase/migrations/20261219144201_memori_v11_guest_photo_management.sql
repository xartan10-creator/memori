-- Guest-only photo removal, service-authenticated; never expose arbitrary writes to browsers.
-- Lock event first, then guest and contribution, in the same ordering as ingest.
create function public.memori_guest_remove_photo(p_user uuid,p_event uuid,p_photo uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.events%rowtype; g public.guests%rowtype; c public.contributions%rowtype;
begin
 if p_user is null or p_event is null or p_photo is null then raise exception 'Invalid request' using errcode='22023';end if;
 select * into e from public.events where id=p_event for share;
 if not found then raise exception 'Photo not found' using errcode='42501';end if;
 select * into g from public.guests where event_id=p_event and user_id=p_user for update;
 if not found then raise exception 'Photo not found' using errcode='42501';end if;
 select * into c from public.contributions where id=p_photo and event_id=p_event and guest_id=g.id and kind='photo' for update;
 if not found then raise exception 'Photo not found' using errcode='42501';end if;
 -- Retries may finish cleanup after closure; they never change a frozen album or refund twice.
 if c.status='removed' and c.error_code='guest_removed' then
   return jsonb_build_object('id',c.id,'key',c.media_key);
 end if;
 if e.status<>'collecting' or (coalesce(e.collection_closes_at,e.scheduled_reveal_at) is not null and coalesce(e.collection_closes_at,e.scheduled_reveal_at)<=clock_timestamp())
 or exists(select 1 from public.albums where event_id=p_event and status in ('rendering','ready'))
 or exists(select 1 from public.render_jobs where event_id=p_event and status in ('queued','running','succeeded')) then
   raise exception 'Collection closed' using errcode='22023';
 end if;
 if c.status<>'ready' then raise exception 'Photo no longer available' using errcode='22023';end if;
 update public.contributions set status='removed',pinned=false,error_code='guest_removed' where id=c.id;
 update public.guests set photo_count=greatest(0,photo_count-1) where id=g.id;
 insert into public.activity_logs(event_id,actor_id,action,details) values(p_event,p_user,'guest_photo_removed',jsonb_build_object('contribution_id',c.id));
 return jsonb_build_object('id',c.id,'key',c.media_key);
end $$;
revoke all on function public.memori_guest_remove_photo(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.memori_guest_remove_photo(uuid,uuid,uuid) to service_role;

-- Keep the tombstone/idempotency key; free storage accounting only after Storage API confirms deletion.
create function public.memori_guest_photo_purged(p_user uuid,p_event uuid,p_photo uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 update public.contributions c set media_key=null,media_bytes=null
 where c.id=p_photo and c.event_id=p_event and c.kind='photo' and c.status='removed' and c.error_code='guest_removed'
 and exists(select 1 from public.guests g where g.id=c.guest_id and g.event_id=c.event_id and g.user_id=p_user);
 if not found then raise exception 'Photo not found' using errcode='42501';end if;
end $$;
revoke all on function public.memori_guest_photo_purged(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.memori_guest_photo_purged(uuid,uuid,uuid) to service_role;
