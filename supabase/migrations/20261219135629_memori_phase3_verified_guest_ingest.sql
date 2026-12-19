-- Phase 3: validated ingest is service-only. Browser cannot reserve or verify arbitrary assets.
alter table public.contributions add column content_sha256 text check (content_sha256 is null or content_sha256 ~ '^[0-9a-f]{64}$');
revoke execute on function public.memori_reserve_contribution(uuid,uuid,text,jsonb) from authenticated;
revoke execute on function memori_private.reserve_contribution(uuid,uuid,text,jsonb) from authenticated;

create function public.memori_ingest_begin(p_user uuid,p_event uuid,p_client uuid,p_kind text,p_text text,p_bytes int,p_duration numeric,p_digest text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.events%rowtype; g public.guests%rowtype; s public.event_settings%rowtype; c public.contributions%rowtype; cid uuid:=gen_random_uuid();
begin
 if p_user is null or p_event is null or p_client is null or p_digest is null or p_digest !~ '^[0-9a-f]{64}$' then raise exception 'Invalid input' using errcode='22023'; end if;
 if p_kind='note' then
   if p_text is null or char_length(btrim(p_text)) not between 1 and 500 or p_bytes is not null or p_duration is not null then raise exception 'Invalid note' using errcode='22023'; end if;
 elsif p_kind='photo' then
   if p_text is not null or p_bytes is null or p_bytes not between 1 and 400000 or p_duration is not null then raise exception 'Invalid photograph' using errcode='22023'; end if;
 elsif p_kind='tape' then
   if p_text is not null or p_bytes is null or p_duration is null or p_duration<=0 or p_duration>60 or p_bytes not between 46 and 1920044 or p_bytes<>44+p_duration*32000 then raise exception 'Invalid recording' using errcode='22023'; end if;
 else raise exception 'Invalid kind' using errcode='22023'; end if;
 -- A short global lock prevents parallel reservations from overrunning the project media budget.
 perform pg_catalog.pg_advisory_xact_lock(18039431);
 select * into e from public.events where id=p_event for share;
 if not found then raise exception 'Event not found' using errcode='22023'; end if;
 select * into s from public.event_settings where event_id=p_event for share;
 select * into g from public.guests where event_id=p_event and user_id=p_user for update;
 if not found then raise exception 'Join event first' using errcode='42501'; end if;
 select * into c from public.contributions where event_id=p_event and guest_id=g.id and client_id=p_client;
 if found then
   if c.kind<>p_kind or c.content_sha256 is distinct from p_digest or c.media_bytes is distinct from p_bytes or c.duration_seconds is distinct from p_duration then raise exception 'Client ID already used' using errcode='22023'; end if;
   if c.status='removed' or c.status='failed' then raise exception 'Memory no longer available' using errcode='22023'; end if;
   if c.status='pending' and e.status not in ('collecting','preparing') then raise exception 'Collection closed' using errcode='22023'; end if;
   return jsonb_build_object('id',c.id,'status',c.status,'key',c.media_key);
 end if;
 if e.status<>'collecting' or (coalesce(e.collection_closes_at,e.scheduled_reveal_at) is not null and coalesce(e.collection_closes_at,e.scheduled_reveal_at)<=clock_timestamp()) then raise exception 'Collection closed' using errcode='22023';end if;
 if (p_kind='photo' and s.photo_limit is not null and g.photo_count>=s.photo_limit)
 or (p_kind='note' and s.note_limit is not null and g.note_count>=s.note_limit)
 or (p_kind='tape' and s.tape_limit is not null and g.tape_count>=s.tape_limit) then raise exception 'Contribution limit reached' using errcode='22023';end if;
 if p_kind='tape' and p_duration>s.tape_max_seconds then raise exception 'Recording too long' using errcode='22023';end if;
 if p_bytes is not null and ((select coalesce(sum(media_bytes),0) from public.contributions)+(select coalesce(sum(media_bytes),0) from public.albums)+p_bytes)>800000000 then raise exception 'Project media budget reached' using errcode='22023';end if;
 insert into public.contributions(id,event_id,guest_id,client_id,kind,status,note_payload,media_key,media_bytes,duration_seconds,verified_at,content_sha256)
 values(cid,p_event,g.id,p_client,p_kind,case when p_kind='note' then 'ready' else 'pending' end,
 case when p_kind='note' then jsonb_build_object('text',btrim(p_text)) else null end,
 case when p_kind='note' then null else p_event::text||'/contributions/'||cid::text end,
 p_bytes,p_duration,case when p_kind='note' then now() else null end,p_digest)
 returning * into c;
 update public.guests set photo_count=photo_count+(p_kind='photo')::int,note_count=note_count+(p_kind='note')::int,tape_count=tape_count+(p_kind='tape')::int where id=g.id;
 return jsonb_build_object('id',c.id,'status',c.status,'key',c.media_key);
end $$;
revoke all on function public.memori_ingest_begin(uuid,uuid,uuid,text,text,int,numeric,text) from public,anon,authenticated,service_role;
grant execute on function public.memori_ingest_begin(uuid,uuid,uuid,text,text,int,numeric,text) to service_role;

create function public.memori_ingest_finish(p_user uuid,p_event uuid,p_id uuid,p_digest text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.events%rowtype; c public.contributions%rowtype;
begin
 select * into e from public.events where id=p_event for share;
 select x.* into c from public.contributions x join public.guests g on g.id=x.guest_id and g.event_id=x.event_id
 where x.id=p_id and x.event_id=p_event and g.user_id=p_user and x.content_sha256=p_digest for update of x;
 if not found then raise exception 'Memory not found' using errcode='42501';end if;
 if c.status='ready' then return jsonb_build_object('id',c.id,'status','ready');end if;
 if e.status not in ('collecting','preparing') or c.status<>'pending' or c.kind='note' then raise exception 'Memory no longer available' using errcode='22023';end if;
 update public.contributions set status='ready',verified_at=now(),error_code=null where id=c.id;
 return jsonb_build_object('id',c.id,'status','ready');
end $$;
revoke all on function public.memori_ingest_finish(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.memori_ingest_finish(uuid,uuid,uuid,text) to service_role;

-- No browser write policies for media. Read only verified contributions visible under contribution RLS.
create policy memori_verified_media_read on storage.objects for select to authenticated
using (bucket_id='memori-media' and exists(select 1 from public.contributions c where c.media_key=storage.objects.name and c.status='ready'));

