-- Real video preparation: reserve space before upload, freeze the event, and
-- only a trusted verifier may publish a stored video. No public storage bucket.
alter table public.event_cinema_settings
 add column portrait_key text unique,
 add column portrait_bytes integer check (portrait_bytes between 1 and 400000),
 add column portrait_sha256 text check (portrait_sha256 ~ '^[0-9a-f]{64}$'),
 add constraint cinema_portrait_metadata check ((portrait_key is null and portrait_bytes is null and portrait_sha256 is null) or
 (portrait_key ~ ('^'||event_id::text||'/portrait/[0-9a-f-]{36}\.jpg$') and portrait_bytes is not null and portrait_sha256 is not null));
alter table public.event_cinema_settings drop constraint event_cinema_settings_finale_style_check;
alter table public.event_cinema_settings add constraint event_cinema_settings_finale_style_check
 check (finale_style in ('auto','guest','portrait','signature','collage'));
alter table public.render_jobs add column requested_by uuid references auth.users(id) on delete set null,
 add column verification_token uuid,
 add column verification_until timestamptz;
alter table public.albums add column content_sha256 text check (content_sha256 ~ '^[0-9a-f]{64}$');
create index if not exists render_jobs_album_id_idx on public.render_jobs(album_id,created_at desc);
create index if not exists event_cinema_photo_idx on public.event_cinema_settings(finale_photo_id) where finale_photo_id is not null;

-- For server-only RPCs, verify the actual actor supplied by the authenticated
-- Edge Function. Do not rely on a service role's auth.uid().
create function memori_private.manager_user(p_event uuid,p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=p_user and not coalesce(u.is_anonymous,false)
   and u.email_confirmed_at is not null and (exists(select 1 from public.admins a where a.user_id=u.id)
     or exists(select 1 from public.organizers o where o.event_id=p_event and o.email=lower(u.email))))
$$;
revoke all on function memori_private.manager_user(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function memori_private.manager_user(uuid,uuid) to service_role;

create or replace function memori_private.set_cinema_finale(p_event uuid,p_style text,p_photo uuid)
returns void language plpgsql security definer set search_path='' as $$
declare event_status text;
begin
 if not memori_private.can_manage(p_event) then raise exception 'Event manager required' using errcode='42501';end if;
 select status into event_status from public.events where id=p_event for update;
 if not found or event_status not in ('upcoming','collecting','preparing') or
 exists(select 1 from public.albums where event_id=p_event and status in ('rendering','ready')) or
 exists(select 1 from public.render_jobs where event_id=p_event and status in ('queued','running','succeeded')) then
 raise exception 'Finale settings are locked during video preparation' using errcode='22023';end if;
 if p_style is null or p_style not in ('auto','guest','portrait','signature','collage') then raise exception 'Invalid finale style' using errcode='22023';end if;
 if p_style='guest' then
  if p_photo is null or not exists(select 1 from public.contributions where id=p_photo and event_id=p_event and kind='photo' and status='ready') then raise exception 'Choose a verified photo from this event' using errcode='22023';end if;
 elsif p_photo is not null then raise exception 'A photo is only used for the chosen-photo finale' using errcode='22023';end if;
 if p_style='portrait' and not exists(select 1 from public.event_cinema_settings where event_id=p_event and portrait_key is not null) then raise exception 'Upload a portrait first' using errcode='22023';end if;
 insert into public.event_cinema_settings(event_id,finale_style,finale_photo_id,updated_at) values(p_event,p_style,p_photo,now())
 on conflict(event_id) do update set finale_style=excluded.finale_style,finale_photo_id=excluded.finale_photo_id,updated_at=now();
end $$;

create function public.memori_set_verified_portrait(p_event uuid,p_user uuid,p_sha text,p_bytes integer,p_upload uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare e text; old_key text; new_key text:=p_event::text||'/portrait/'||p_upload::text||'.jpg';
begin
 if not memori_private.manager_user(p_event,p_user) then raise exception 'Event manager required' using errcode='42501';end if;
 if p_upload is null or p_sha is null or p_sha !~ '^[0-9a-f]{64}$' or p_bytes is null or p_bytes not between 1 and 400000 then raise exception 'Invalid portrait' using errcode='22023';end if;
 perform pg_catalog.pg_advisory_xact_lock(18039431);
 select status into e from public.events where id=p_event for update;
 if not found or e not in ('upcoming','collecting','preparing') or exists(select 1 from public.albums where event_id=p_event and status in ('rendering','ready')) or exists(select 1 from public.render_jobs where event_id=p_event and status in ('queued','running','succeeded')) then raise exception 'Finale settings are locked' using errcode='22023';end if;
 if not exists(select 1 from storage.objects where bucket_id='memori-media' and name=new_key and (metadata->>'size')::bigint=p_bytes) then raise exception 'Portrait not stored' using errcode='22023';end if;
 if (select coalesce(sum(portrait_bytes),0) from public.event_cinema_settings where event_id<>p_event)+p_bytes>20000000 then raise exception 'Portrait storage budget reached' using errcode='22023';end if;
 select portrait_key into old_key from public.event_cinema_settings where event_id=p_event;
 insert into public.event_cinema_settings(event_id,portrait_key,portrait_bytes,portrait_sha256,finale_style,updated_at)
 values(p_event,new_key,p_bytes,p_sha,'portrait',now())
 on conflict(event_id) do update set portrait_key=excluded.portrait_key,portrait_bytes=excluded.portrait_bytes,portrait_sha256=excluded.portrait_sha256,finale_style='portrait',finale_photo_id=null,updated_at=now();
 return old_key;
end $$;
revoke all on function public.memori_set_verified_portrait(uuid,uuid,text,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.memori_set_verified_portrait(uuid,uuid,text,integer,uuid) to service_role;
create policy memori_private_portrait_read on storage.objects for select to authenticated using
 (bucket_id='memori-media' and exists(select 1 from public.event_cinema_settings s where s.portrait_key=objects.name and memori_private.can_manage(s.event_id)));

-- The album row reserves at most 45 MB in the existing project media budget.
-- Its canonical path is immutable; a failed/interrupted upload can be retried.
create function memori_private.begin_video(p_event uuid,p_aspect text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e text; a public.albums%rowtype; j public.render_jobs%rowtype; aid uuid:=gen_random_uuid(); k text; reservation constant integer:=45000000;
begin
 if not memori_private.can_manage(p_event) then raise exception 'Event manager required' using errcode='42501';end if;
 if p_aspect not in ('portrait','landscape') or p_aspect is null then raise exception 'Invalid aspect' using errcode='22023';end if;
 perform pg_catalog.pg_advisory_xact_lock(18039431);
 select status into e from public.events where id=p_event for update;
 if not found or e<>'preparing' then raise exception 'Close collection before generating the videos' using errcode='22023';end if;
 if exists(select 1 from public.contributions where event_id=p_event and status in ('pending','failed')) or not exists(select 1 from public.contributions where event_id=p_event and status='ready') then raise exception 'Resolve waiting memories and add at least one verified memory' using errcode='22023';end if;
 k:=case when p_aspect='portrait' then 'complete' else 'highlight' end;
 select * into a from public.albums where event_id=p_event and kind=k and aspect=p_aspect for update;
 if found and a.status='ready' then return jsonb_build_object('album',a.id,'status','ready','key',a.media_key);end if;
 if a.id is not null then
  select * into j from public.render_jobs where album_id=a.id order by created_at desc,id desc limit 1 for update;
  if j.verification_until>now() then raise exception 'Verification in progress; try again shortly' using errcode='22023';end if;
  if j.status='running' and j.lease_until>now() and j.requested_by is distinct from auth.uid() then raise exception 'Another manager is preparing this video' using errcode='22023';end if;
 end if;
 if (select coalesce(sum(media_bytes),0) from public.contributions)+(select coalesce(sum(media_bytes),0) from public.albums)-coalesce(a.media_bytes,0)+reservation>800000000 then raise exception 'Project media budget reached' using errcode='22023';end if;
 if a.id is null then
 insert into public.albums(id,event_id,kind,aspect,status,media_key,media_bytes)
 values(aid,p_event,k,p_aspect,'rendering',p_event::text||'/albums/'||aid::text||'.mp4',reservation) returning * into a;
 else update public.albums set status='rendering',media_key=p_event::text||'/albums/'||a.id::text||'.mp4',media_bytes=reservation,duration_seconds=null,verified_at=null,content_sha256=null where id=a.id returning * into a;end if;
 if j.id is null then insert into public.render_jobs(event_id,album_id,status,attempt,progress,lease_until,requested_by) values(p_event,a.id,'running',1,0,now()+interval '30 minutes',auth.uid()) returning * into j;
 else update public.render_jobs set status='running',attempt=attempt+1,progress=0,lease_until=now()+interval '30 minutes',requested_by=auth.uid(),verification_token=null,verification_until=null,error_code=null,updated_at=now() where id=j.id returning * into j;end if;
 return jsonb_build_object('album',a.id,'job',j.id,'status','rendering','key',a.media_key);
end $$;
revoke all on function memori_private.begin_video(uuid,text) from public,anon,authenticated,service_role;
grant execute on function memori_private.begin_video(uuid,text) to authenticated;
create function public.memori_begin_video(p_event uuid,p_aspect text) returns jsonb language sql security invoker set search_path='' as $$select memori_private.begin_video(p_event,p_aspect)$$;
revoke all on function public.memori_begin_video(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.memori_begin_video(uuid,text) to authenticated;

create policy memori_video_upload on storage.objects for insert to authenticated with check
 (bucket_id='memori-albums' and exists(select 1 from public.albums a join public.render_jobs j on j.album_id=a.id and j.event_id=a.event_id
 where a.media_key=objects.name and a.status='rendering' and j.status='running' and j.requested_by=(select auth.uid()) and j.lease_until>now()
 and (j.verification_until is null or j.verification_until<=now()) and memori_private.can_manage(a.event_id)));
create policy memori_manager_video_read on storage.objects for select to authenticated using
 (bucket_id='memori-albums' and exists(select 1 from public.albums a where a.media_key=objects.name and memori_private.can_manage(a.event_id)));

create function public.memori_video_verify_begin(p_event uuid,p_album uuid,p_user uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare a public.albums%rowtype;j public.render_jobs%rowtype;v uuid:=gen_random_uuid();
begin
 if not memori_private.manager_user(p_event,p_user) then raise exception 'Event manager required' using errcode='42501';end if;
 perform 1 from public.events where id=p_event and status in ('preparing','revealed','archived') for update;
 if not found then raise exception 'Event not preparing' using errcode='22023';end if;
 select * into a from public.albums where id=p_album and event_id=p_event for update;
 if not found then raise exception 'Album not found' using errcode='22023';end if;
 if a.status='ready' then return jsonb_build_object('status','ready','key',a.media_key);end if;
 if a.status<>'rendering' then raise exception 'Start video preparation first' using errcode='22023';end if;
 select * into j from public.render_jobs where album_id=a.id and status='running' order by created_at desc,id desc limit 1 for update;
 if not found or j.verification_until>now() then raise exception 'Verification in progress or job unavailable' using errcode='22023';end if;
 if not exists(select 1 from storage.objects where bucket_id='memori-albums' and name=a.media_key) then return jsonb_build_object('status','missing');end if;
 update public.render_jobs set verification_token=v,verification_until=now()+interval '3 minutes',updated_at=now() where id=j.id;
 return jsonb_build_object('status','verify','key',a.media_key,'aspect',a.aspect,'job',j.id,'token',v);
end $$;
revoke all on function public.memori_video_verify_begin(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.memori_video_verify_begin(uuid,uuid,uuid) to service_role;

create function public.memori_video_verify_end(p_event uuid,p_album uuid,p_user uuid,p_token uuid,p_sha text,p_bytes bigint,p_seconds numeric,p_outcome text)
returns text language plpgsql security invoker set search_path='' as $$
declare a public.albums%rowtype;j public.render_jobs%rowtype;
begin
 if not memori_private.manager_user(p_event,p_user) then raise exception 'Event manager required' using errcode='42501';end if;
 perform 1 from public.events where id=p_event and status='preparing' for update;
 if not found then raise exception 'Event not preparing' using errcode='22023';end if;
 select * into a from public.albums where event_id=p_event and id=p_album for update;
 if not found or a.status<>'rendering' then raise exception 'Album not rendering' using errcode='22023';end if;
 select * into j from public.render_jobs where album_id=a.id and status='running' and verification_token=p_token and verification_until>now() for update;
 if not found then raise exception 'Verification expired' using errcode='22023';end if;
 if p_outcome='ready' then
  if p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 1024 and 45000000 or p_seconds is null or p_seconds not between 10 and 545
  or not exists(select 1 from storage.objects where bucket_id='memori-albums' and name=a.media_key and (metadata->>'size')::bigint=p_bytes) then raise exception 'Invalid video metadata' using errcode='22023';end if;
  update public.albums set status='ready',media_bytes=p_bytes,duration_seconds=p_seconds,content_sha256=p_sha,verified_at=now() where id=a.id;
  update public.render_jobs set status='succeeded',progress=100,verification_token=null,verification_until=null,lease_until=null,updated_at=now() where id=j.id;
  return 'ready';
 elsif p_outcome='invalid' then
  if exists(select 1 from storage.objects where bucket_id='memori-albums' and name=a.media_key) then raise exception 'Invalid file cleanup not complete' using errcode='22023';end if;
  update public.albums set status='failed',media_bytes=null,duration_seconds=null,verified_at=null,content_sha256=null where id=a.id;
  update public.render_jobs set status='failed',progress=0,error_code='invalid_video',verification_token=null,verification_until=null,lease_until=null,updated_at=now() where id=j.id;
  return 'failed';
 elsif p_outcome='retry' then
  update public.render_jobs set verification_token=null,verification_until=null,updated_at=now() where id=j.id;return 'rendering';
 else raise exception 'Invalid verification result' using errcode='22023';end if;
end $$;
revoke all on function public.memori_video_verify_end(uuid,uuid,uuid,uuid,text,bigint,numeric,text) from public,anon,authenticated,service_role;
grant execute on function public.memori_video_verify_end(uuid,uuid,uuid,uuid,text,bigint,numeric,text) to service_role;

-- Require the trusted verification metadata as part of the existing release gate.
create or replace function memori_private.can_publish(p_event uuid)
returns boolean language sql stable set search_path='' as $$
 select not exists(select 1 from public.contributions c where c.event_id=p_event and c.status in ('pending','failed'))
 and exists(select 1 from public.contributions c where c.event_id=p_event and c.status='ready')
 and exists(select 1 from public.albums a where a.event_id=p_event and a.status='ready' and a.kind='highlight' and a.aspect='landscape' and a.verified_at is not null and a.content_sha256 is not null)
 and exists(select 1 from public.albums a where a.event_id=p_event and a.status='ready' and a.kind='complete' and a.aspect='portrait' and a.verified_at is not null and a.content_sha256 is not null)
$$;
