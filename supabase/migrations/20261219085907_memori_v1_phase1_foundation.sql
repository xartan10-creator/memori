-- Memori V1.0 Phase 1: database foundation. No frontend or billing changes.
create schema memori_private;
revoke all on schema memori_private from public, anon, authenticated, service_role;
grant usage on schema memori_private to authenticated, service_role;

create table public.admins (
 user_id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table public.events (
 id uuid primary key default gen_random_uuid(),
 join_code uuid not null unique default gen_random_uuid(),
 title text not null check (char_length(btrim(title)) between 1 and 160),
 event_type text not null default 'wedding' check (char_length(btrim(event_type)) between 1 and 60),
 event_date date not null,
 status text not null default 'upcoming' check (status in ('upcoming','collecting','preparing','revealed','archived')),
 collection_closes_at timestamptz,
 scheduled_reveal_at timestamptz,
 revealed_at timestamptz,
 guest_access_until timestamptz,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 check (collection_closes_at is null or scheduled_reveal_at is null or collection_closes_at <= scheduled_reveal_at),
 check ((status in ('revealed','archived') and revealed_at is not null and guest_access_until is not null and guest_access_until > revealed_at)
     or (status in ('upcoming','collecting','preparing') and revealed_at is null and guest_access_until is null))
);
create table public.organizers (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 email text not null check (email = lower(btrim(email)) and char_length(email) between 3 and 254 and position('@' in email)>1),
 created_at timestamptz not null default now(),
 unique(event_id,email)
);
create table public.guests (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 user_id uuid references auth.users(id) on delete set null,
 display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
 photo_count int not null default 0 check (photo_count >= 0),
 note_count int not null default 0 check (note_count >= 0),
 tape_count int not null default 0 check (tape_count >= 0),
 created_at timestamptz not null default now(),
 unique(event_id,user_id),
 unique(event_id,id)
);
create table public.event_settings (
 event_id uuid primary key references public.events(id) on delete cascade,
 photo_limit int default 6 check (photo_limit between 0 and 10000),
 note_limit int default 2 check (note_limit between 0 and 10000),
 tape_limit int default 1 check (tape_limit between 0 and 10000),
 tape_max_seconds int not null default 60 check (tape_max_seconds between 1 and 60),
 appearance jsonb not null default '{}'::jsonb check (jsonb_typeof(appearance)='object' and octet_length(appearance::text)<=16384)
);
comment on column public.event_settings.photo_limit is 'NULL means no per-guest count limit; storage and abuse controls still apply.';
comment on column public.event_settings.note_limit is 'NULL means no per-guest count limit.';
comment on column public.event_settings.tape_limit is 'NULL means no per-guest count limit.';
create table public.contributions (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 guest_id uuid not null,
 client_id uuid not null,
 kind text not null check (kind in ('photo','note','tape')),
 status text not null default 'pending' check (status in ('pending','ready','failed','removed')),
 note_payload jsonb check (note_payload is null or (kind='note' and jsonb_typeof(note_payload)='object' and octet_length(note_payload::text)<=131072)),
 media_key text unique,
 media_bytes bigint check (media_bytes > 0),
 duration_seconds numeric check (duration_seconds > 0 and duration_seconds <= 60),
 verified_at timestamptz,
 error_code text check (char_length(error_code)<=100),
 pinned boolean not null default false,
 created_at timestamptz not null default now(),
 foreign key(event_id,guest_id) references public.guests(event_id,id) on delete cascade,
 unique(event_id,guest_id,client_id),
 check (kind='tape' or duration_seconds is null),
 check (media_key is null or media_key = event_id::text || '/contributions/' || id::text),
 check (status <> 'ready' or (verified_at is not null and ((kind='note' and note_payload is not null) or (media_key is not null and media_bytes is not null and (kind<>'tape' or duration_seconds is not null)))))
);
create table public.albums (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 kind text not null check (kind in ('highlight','complete')),
 aspect text not null check (aspect in ('landscape','portrait')),
 status text not null default 'pending' check (status in ('pending','rendering','ready','failed')),
 media_key text unique,
 media_bytes bigint check (media_bytes>0),
 duration_seconds numeric check (duration_seconds>0),
 verified_at timestamptz,
 created_at timestamptz not null default now(),
 unique(event_id,kind,aspect),
 unique(event_id,id),
 check (media_key is null or media_key = event_id::text || '/albums/' || id::text || '.mp4'),
 check (status<>'ready' or (media_key is not null and media_bytes is not null and duration_seconds is not null and verified_at is not null))
);
create table public.render_jobs (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 album_id uuid not null,
 status text not null default 'queued' check (status in ('queued','running','succeeded','failed','cancelled')),
 attempt int not null default 0 check (attempt>=0),
 progress int not null default 0 check (progress between 0 and 100),
 lease_until timestamptz,
 error_code text check (char_length(error_code)<=100),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(event_id,album_id) references public.albums(event_id,id) on delete cascade,
 check (status<>'succeeded' or progress=100)
);
create unique index render_jobs_one_active_per_album on public.render_jobs(album_id) where status in ('queued','running');
create table public.activity_logs (
 id uuid primary key default gen_random_uuid(),
 event_id uuid references public.events(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null,
 action text not null check (char_length(action) between 1 and 100),
 details jsonb not null default '{}'::jsonb check (jsonb_typeof(details)='object' and octet_length(details::text)<=16384),
 created_at timestamptz not null default now()
);
create index events_schedule_idx on public.events(status,scheduled_reveal_at);
create index events_close_idx on public.events(status,collection_closes_at);
create index events_created_by_idx on public.events(created_by);
create index organizers_email_idx on public.organizers(email,event_id);
create index guests_user_idx on public.guests(user_id,event_id);
create index contributions_event_status_idx on public.contributions(event_id,status,created_at);
create index render_jobs_event_idx on public.render_jobs(event_id,album_id);
create index activity_logs_event_idx on public.activity_logs(event_id,created_at desc);
create index activity_logs_actor_idx on public.activity_logs(actor_id);

-- Every public table starts with no browser privileges. RLS applies to every row.
alter table public.admins enable row level security;
revoke all on table public.admins from public, anon, authenticated, service_role;
grant select on table public.admins to authenticated;
grant select, insert, update, delete on table public.admins to service_role;
alter table public.events enable row level security;
revoke all on table public.events from public, anon, authenticated, service_role;
grant select on table public.events to authenticated;
grant select, insert, update, delete on table public.events to service_role;
alter table public.organizers enable row level security;
revoke all on table public.organizers from public, anon, authenticated, service_role;
grant select on table public.organizers to authenticated;
grant select, insert, update, delete on table public.organizers to service_role;
alter table public.guests enable row level security;
revoke all on table public.guests from public, anon, authenticated, service_role;
grant select on table public.guests to authenticated;
grant select, insert, update, delete on table public.guests to service_role;
alter table public.event_settings enable row level security;
revoke all on table public.event_settings from public, anon, authenticated, service_role;
grant select on table public.event_settings to authenticated;
grant select, insert, update, delete on table public.event_settings to service_role;
alter table public.contributions enable row level security;
revoke all on table public.contributions from public, anon, authenticated, service_role;
grant select on table public.contributions to authenticated;
grant select, insert, update, delete on table public.contributions to service_role;
alter table public.albums enable row level security;
revoke all on table public.albums from public, anon, authenticated, service_role;
grant select on table public.albums to authenticated;
grant select, insert, update, delete on table public.albums to service_role;
alter table public.render_jobs enable row level security;
revoke all on table public.render_jobs from public, anon, authenticated, service_role;
grant select on table public.render_jobs to authenticated;
grant select, insert, update, delete on table public.render_jobs to service_role;
alter table public.activity_logs enable row level security;
revoke all on table public.activity_logs from public, anon, authenticated, service_role;
grant select on table public.activity_logs to authenticated;
grant select, insert, update, delete on table public.activity_logs to service_role;

-- Authorization is based on server-controlled rows and verified user identity.
create function memori_private.verified_email() returns text
language sql stable security definer set search_path='' as $$
 select lower(u.email) from auth.users u
 where u.id=(select auth.uid()) and u.email_confirmed_at is not null and not u.is_anonymous
$$;
create function memori_private.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and (select memori_private.verified_email()) is not null
 and exists(select 1 from public.admins a where a.user_id=(select auth.uid()))
$$;
create function memori_private.can_manage(p_event uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and
 ((select memori_private.is_admin()) or exists(select 1 from public.organizers o
 where o.event_id=p_event and o.email=(select memori_private.verified_email())))
$$;
create function memori_private.is_guest(p_event uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and exists(select 1 from public.guests g
 where g.event_id=p_event and g.user_id=(select auth.uid()))
$$;
create function memori_private.owns_guest(p_event uuid,p_guest uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and exists(select 1 from public.guests g
 where g.event_id=p_event and g.id=p_guest and g.user_id=(select auth.uid()))
$$;
create function memori_private.guest_album_open(p_event uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select memori_private.is_guest(p_event) and exists(select 1 from public.events e
 where e.id=p_event and e.status='revealed' and e.guest_access_until>now())
$$;

create policy admins_read on public.admins for select to authenticated
using (user_id=(select auth.uid()) and (select memori_private.is_admin()));
create policy events_read on public.events for select to authenticated
using (memori_private.can_manage(id) or memori_private.is_guest(id));
create policy organizers_read on public.organizers for select to authenticated
using ((select memori_private.is_admin()) or email=(select memori_private.verified_email()));
create policy guests_read on public.guests for select to authenticated
using (user_id=(select auth.uid()) or memori_private.can_manage(event_id));
create policy settings_read on public.event_settings for select to authenticated
using (memori_private.can_manage(event_id) or memori_private.is_guest(event_id));
create policy contributions_read on public.contributions for select to authenticated
using (memori_private.can_manage(event_id) or (status<>'removed' and memori_private.owns_guest(event_id,guest_id) and exists(select 1 from public.events e where e.id=event_id and (e.status in ('upcoming','collecting','preparing') or (e.status='revealed' and e.guest_access_until>now())))));
create policy albums_read on public.albums for select to authenticated
using (memori_private.can_manage(event_id) or (status='ready' and memori_private.guest_album_open(event_id)));
create policy render_jobs_read on public.render_jobs for select to authenticated
using (memori_private.can_manage(event_id));
create policy logs_read on public.activity_logs for select to authenticated
using ((select memori_private.is_admin()) or (event_id is not null and memori_private.can_manage(event_id)));

-- Narrow, RLS-protected editing permissions; no direct browser writes to counters,
-- organizer grants, state, render verification flags, or contribution records.
grant update(title,event_type,event_date) on public.events to authenticated;
create policy events_admin_edit on public.events for update to authenticated
using ((select memori_private.is_admin())) with check ((select memori_private.is_admin()));
grant update(photo_limit,note_limit,tape_limit,tape_max_seconds,appearance) on public.event_settings to authenticated;
create policy settings_admin_edit on public.event_settings for update to authenticated
using ((select memori_private.is_admin())) with check ((select memori_private.is_admin()));

-- Automatically initialize event defaults, including trusted SQL imports.
create function memori_private.initialize_event() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.event_settings(event_id) values(new.id);
 return new;
end $$;
create trigger initialize_event_settings after insert on public.events
for each row execute function memori_private.initialize_event();

-- All privileged routines live outside the exposed public schema. Invoker
-- wrappers below expose only explicitly authorized operations.
create function memori_private.create_event(p_title text,p_event_date date,p_event_type text default 'wedding') returns uuid
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if not memori_private.is_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 insert into public.events(title,event_date,event_type,created_by)
 values(btrim(p_title),p_event_date,btrim(p_event_type),auth.uid()) returning id into v_id;
 insert into public.activity_logs(event_id,actor_id,action) values(v_id,auth.uid(),'event_created');
 return v_id;
end $$;

create function memori_private.set_organizer(p_event uuid,p_email text,p_enabled boolean default true) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not memori_private.is_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 if p_enabled is null then raise exception 'Enabled flag required'; end if;
 if p_enabled then
   insert into public.organizers(event_id,email) values(p_event,lower(btrim(p_email))) on conflict(event_id,email) do nothing;
 else
   delete from public.organizers where event_id=p_event and email=lower(btrim(p_email));
 end if;
 insert into public.activity_logs(event_id,actor_id,action) values(p_event,auth.uid(),case when p_enabled then 'organizer_assigned' else 'organizer_revoked' end);
end $$;

create function memori_private.lookup_event(p_code uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_result jsonb;
begin
 if auth.uid() is null then raise exception 'Session required' using errcode='42501'; end if;
 select jsonb_build_object('id',e.id,'title',e.title,'event_type',e.event_type,'event_date',e.event_date,'status',
 case when e.status='revealed' and e.guest_access_until<=now() then 'archived' else e.status end,
 'collection_closes_at',e.collection_closes_at,'scheduled_reveal_at',e.scheduled_reveal_at,'guest_access_until',e.guest_access_until,
 'photo_limit',s.photo_limit,'note_limit',s.note_limit,'tape_limit',s.tape_limit,'tape_max_seconds',s.tape_max_seconds,'appearance',s.appearance)
 into v_result from public.events e join public.event_settings s on s.event_id=e.id where e.join_code=p_code;
 if v_result is null then raise exception 'Event not found' using errcode='P0002'; end if;
 return v_result;
end $$;

create function memori_private.join_event(p_code uuid,p_display_name text) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_event public.events%rowtype; v_guest uuid;
begin
 if auth.uid() is null then raise exception 'Session required' using errcode='42501'; end if;
 select * into v_event from public.events where join_code=p_code for share;
 if not found then raise exception 'Event not found' using errcode='P0002'; end if;
 select id into v_guest from public.guests where event_id=v_event.id and user_id=auth.uid();
 if found then return v_guest; end if;
 if v_event.status='archived' or (v_event.status='revealed' and v_event.guest_access_until<=now()) then
   raise exception 'Event expired' using errcode='22023';
 end if;
 insert into public.guests(event_id,user_id,display_name)
 values(v_event.id,auth.uid(),btrim(p_display_name))
 on conflict(event_id,user_id) do nothing returning id into v_guest;
 if v_guest is null then select id into v_guest from public.guests where event_id=v_event.id and user_id=auth.uid(); end if;
 return v_guest;
end $$;

create function memori_private.reserve_contribution(p_event uuid,p_client_id uuid,p_kind text,p_note_payload jsonb default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_event public.events%rowtype; v_guest public.guests%rowtype; v_settings public.event_settings%rowtype;
 v_existing public.contributions%rowtype; v_id uuid:=gen_random_uuid();
begin
 if auth.uid() is null or p_client_id is null then raise exception 'Session and client ID required' using errcode='42501'; end if;
 if p_kind is null or p_kind not in ('photo','note','tape') or (p_kind<>'note' and p_note_payload is not null) then raise exception 'Invalid contribution kind or payload' using errcode='22023'; end if;
 if not memori_private.is_guest(p_event) then raise exception 'Join event first' using errcode='42501'; end if;
 -- Lock order: event, settings, guest. Shared event/settings locks allow
 -- concurrent different guests; guest row lock serializes quota reservations.
 select * into v_event from public.events where id=p_event for share;
 select * into v_settings from public.event_settings where event_id=p_event for share;
 if not found then raise exception 'Missing event settings'; end if;
 select * into v_guest from public.guests where event_id=p_event and user_id=auth.uid() for update;
 if not found then raise exception 'Join event first' using errcode='42501'; end if;
 select * into v_existing from public.contributions where event_id=p_event and guest_id=v_guest.id and client_id=p_client_id;
 if found then
   if v_existing.kind<>p_kind or v_existing.note_payload is distinct from p_note_payload then raise exception 'Client ID already used for a different memory' using errcode='22023'; end if;
   return v_existing.id;
 end if;
 if v_event.status<>'collecting' or (coalesce(v_event.collection_closes_at,v_event.scheduled_reveal_at) is not null and coalesce(v_event.collection_closes_at,v_event.scheduled_reveal_at)<=clock_timestamp()) then
   raise exception 'Collection closed' using errcode='22023';
 end if;
 if (p_kind='photo' and v_settings.photo_limit is not null and v_guest.photo_count>=v_settings.photo_limit)
 or (p_kind='note' and v_settings.note_limit is not null and v_guest.note_count>=v_settings.note_limit)
 or (p_kind='tape' and v_settings.tape_limit is not null and v_guest.tape_count>=v_settings.tape_limit) then
   raise exception 'Contribution limit reached' using errcode='22023';
 end if;
 -- Pending media is NOT verified. A later trusted upload service must validate bytes.
 -- Inline notes are reserved pending too, so validation and moderation are uniform.
 insert into public.contributions(id,event_id,guest_id,client_id,kind,note_payload,media_key)
 values(v_id,p_event,v_guest.id,p_client_id,p_kind,p_note_payload,
 case when p_kind='note' and p_note_payload is not null then null else p_event::text||'/contributions/'||v_id::text end);
 update public.guests set photo_count=photo_count+(p_kind='photo')::int,
 note_count=note_count+(p_kind='note')::int,tape_count=tape_count+(p_kind='tape')::int where id=v_guest.id;
 return v_id;
end $$;

create function memori_private.set_schedule(p_event uuid,p_close timestamptz,p_reveal timestamptz) returns void
language plpgsql security definer set search_path='' as $$
declare v_status text;
begin
 if not memori_private.can_manage(p_event) then raise exception 'Event manager required' using errcode='42501'; end if;
 select status into v_status from public.events where id=p_event for update;
 if not found or v_status in ('revealed','archived') then raise exception 'Event cannot be scheduled'; end if;
 update public.events set collection_closes_at=p_close,scheduled_reveal_at=p_reveal where id=p_event;
 insert into public.activity_logs(event_id,actor_id,action,details) values(p_event,auth.uid(),'schedule_changed',jsonb_build_object('close',p_close,'reveal',p_reveal));
end $$;

create function memori_private.can_publish(p_event uuid) returns boolean
language sql stable set search_path='' as $$
 select not exists(select 1 from public.contributions c where c.event_id=p_event and c.status in ('pending','failed'))
 and exists(select 1 from public.contributions c where c.event_id=p_event and c.status='ready')
 and exists(select 1 from public.albums a where a.event_id=p_event and a.status='ready' and a.kind='highlight' and a.aspect='landscape')
 and exists(select 1 from public.albums a where a.event_id=p_event and a.status='ready' and a.kind='complete' and a.aspect='portrait')
$$;

create function memori_private.transition_event(p_event uuid,p_action text) returns text
language plpgsql security definer set search_path='' as $$
declare v_event public.events%rowtype; v_next text; v_now timestamptz:=clock_timestamp();
begin
 if not memori_private.can_manage(p_event) then raise exception 'Event manager required' using errcode='42501'; end if;
 select * into v_event from public.events where id=p_event for update;
 if not found then raise exception 'Event not found'; end if;
 v_next:=case
  when p_action='start' and v_event.status='upcoming' then 'collecting'
  when p_action='prepare' and v_event.status='collecting' then 'preparing'
  when p_action='reveal' and v_event.status='preparing' and memori_private.can_publish(p_event) then 'revealed'
  when p_action='archive' and v_event.status='revealed' and v_event.guest_access_until<=v_now then 'archived'
  else null end;
 if v_next is null then raise exception 'Invalid transition or album not ready' using errcode='22023'; end if;
 update public.events set status=v_next,
 revealed_at=case when v_next='revealed' then v_now else revealed_at end,
 guest_access_until=case when v_next='revealed' then v_now+interval '7 days' else guest_access_until end
 where id=p_event;
 insert into public.activity_logs(event_id,actor_id,action,details) values(p_event,auth.uid(),'event_'||v_next,jsonb_build_object('previous',v_event.status));
 return v_next;
end $$;

-- Trusted scheduler hook; deliberately not scheduled or publicly executable yet.
-- Safe to invoke repeatedly. Expiry is independently enforced by RLS.
create function memori_private.advance_due_events() returns int
language plpgsql set search_path='' as $$
declare v_event public.events%rowtype; v_next text; v_count int:=0; v_now timestamptz:=clock_timestamp();
begin
 for v_event in select * from public.events e where
  (e.status='collecting' and coalesce(e.collection_closes_at,e.scheduled_reveal_at)<=v_now)
  or (e.status='preparing' and e.scheduled_reveal_at<=v_now)
  or (e.status='revealed' and e.guest_access_until<=v_now)
  for update skip locked
 loop
   v_next:=case when v_event.status='collecting' then 'preparing'
     when v_event.status='preparing' and memori_private.can_publish(v_event.id) then 'revealed'
     when v_event.status='revealed' then 'archived' else null end;
   if v_next is not null then
     update public.events set status=v_next,
       revealed_at=case when v_next='revealed' then v_now else revealed_at end,
       guest_access_until=case when v_next='revealed' then v_now+interval '7 days' else guest_access_until end where id=v_event.id;
     insert into public.activity_logs(event_id,action,details) values(v_event.id,'event_'||v_next,jsonb_build_object('source','scheduler','previous',v_event.status));
     v_count:=v_count+1;
   end if;
 end loop;
 return v_count;
end $$;

-- Moderation is allowed before rendering begins. Once rendering starts,
-- invalidating the render snapshot must be handled by the renderer workflow.
create function memori_private.moderate_contribution(p_event uuid,p_contribution uuid,p_remove boolean,p_pinned boolean default false) returns void
language plpgsql security definer set search_path='' as $$
declare v_status text;
begin
 if not memori_private.can_manage(p_event) then raise exception 'Event manager required' using errcode='42501'; end if;
 if p_remove is null or p_pinned is null then raise exception 'Invalid moderation request'; end if;
 select status into v_status from public.events where id=p_event for update;
 if not found or v_status not in ('collecting','preparing') or exists(select 1 from public.albums where event_id=p_event and status in ('rendering','ready'))
 or exists(select 1 from public.render_jobs where event_id=p_event and status in ('queued','running','succeeded')) then
   raise exception 'Memories frozen for rendering';
 end if;
 update public.contributions set status=case when p_remove then 'removed' else status end,
 pinned=case when p_remove then false else p_pinned end where event_id=p_event and id=p_contribution and status<>'removed';
 if not found then raise exception 'Contribution not found'; end if;
 insert into public.activity_logs(event_id,actor_id,action,details) values(p_event,auth.uid(),'contribution_moderated',jsonb_build_object('contribution_id',p_contribution,'removed',p_remove,'pinned',p_pinned));
end $$;

-- Serialize asset updates against event publication; prevent modifications
-- to the published snapshot. Actual object verification belongs to the future worker.
create function memori_private.guard_asset_write() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_status text; v_tape_max int;
begin
 if tg_op='UPDATE' and new.event_id is distinct from old.event_id then
   raise exception 'Asset event cannot change';
 end if;
 select status into v_status from public.events where id=new.event_id for share;
 if not found or v_status in ('revealed','archived') then raise exception 'Published event assets are frozen'; end if;
 if tg_table_name='contributions' then
   if tg_op='INSERT' and v_status<>'collecting' then raise exception 'Collection closed'; end if;
   if tg_op='UPDATE' and (new.id is distinct from old.id or new.guest_id is distinct from old.guest_id or new.client_id is distinct from old.client_id or new.kind is distinct from old.kind) then
     raise exception 'Contribution identity cannot change';
   end if;
   if tg_op='UPDATE' and old.status='removed' and new.status<>'removed' then raise exception 'Removed contribution cannot be restored'; end if;
   if new.kind='tape' and new.status='ready' then
     select tape_max_seconds into v_tape_max from public.event_settings where event_id=new.event_id;
     if new.duration_seconds is null or new.duration_seconds>v_tape_max then raise exception 'Tape duration exceeds event limit'; end if;
   end if;
 elsif tg_table_name='albums' then
   if v_status<>'preparing' then raise exception 'Albums can only be generated during preparation'; end if;
   if tg_op='UPDATE' and (new.id is distinct from old.id or new.kind is distinct from old.kind or new.aspect is distinct from old.aspect) then raise exception 'Album identity cannot change'; end if;
 end if;
 return new;
end $$;
create trigger guard_contribution_writes before insert or update on public.contributions
for each row execute function memori_private.guard_asset_write();
create trigger guard_album_writes before insert or update on public.albums
for each row execute function memori_private.guard_asset_write();

-- Revoke default execution grants before exposing narrowly scoped entrypoints.
revoke all on all functions in schema memori_private from public, anon, authenticated, service_role;
grant execute on function memori_private.verified_email(), memori_private.is_admin(), memori_private.can_manage(uuid), memori_private.is_guest(uuid), memori_private.owns_guest(uuid,uuid), memori_private.guest_album_open(uuid) to authenticated;
grant execute on function memori_private.can_publish(uuid), memori_private.advance_due_events() to service_role;

grant execute on function memori_private.create_event(text,date,text) to authenticated;
create function public.memori_create_event(p_title text,p_event_date date,p_event_type text default 'wedding') returns uuid
language sql security invoker set search_path='' as $$ select memori_private.create_event(p_title,p_event_date,p_event_type) $$;
revoke all on function public.memori_create_event(text,date,text) from public, anon, authenticated, service_role;
grant execute on function public.memori_create_event(text,date,text) to authenticated;

grant execute on function memori_private.set_organizer(uuid,text,boolean) to authenticated;
create function public.memori_set_organizer(p_event uuid,p_email text,p_enabled boolean default true) returns void
language sql security invoker set search_path='' as $$ select memori_private.set_organizer(p_event,p_email,p_enabled) $$;
revoke all on function public.memori_set_organizer(uuid,text,boolean) from public, anon, authenticated, service_role;
grant execute on function public.memori_set_organizer(uuid,text,boolean) to authenticated;

grant execute on function memori_private.lookup_event(uuid) to authenticated;
create function public.memori_lookup_event(p_code uuid) returns jsonb
language sql security invoker set search_path='' as $$ select memori_private.lookup_event(p_code) $$;
revoke all on function public.memori_lookup_event(uuid) from public, anon, authenticated, service_role;
grant execute on function public.memori_lookup_event(uuid) to authenticated;

grant execute on function memori_private.join_event(uuid,text) to authenticated;
create function public.memori_join_event(p_code uuid,p_display_name text) returns uuid
language sql security invoker set search_path='' as $$ select memori_private.join_event(p_code,p_display_name) $$;
revoke all on function public.memori_join_event(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.memori_join_event(uuid,text) to authenticated;

grant execute on function memori_private.reserve_contribution(uuid,uuid,text,jsonb) to authenticated;
create function public.memori_reserve_contribution(p_event uuid,p_client_id uuid,p_kind text,p_note_payload jsonb default null) returns uuid
language sql security invoker set search_path='' as $$ select memori_private.reserve_contribution(p_event,p_client_id,p_kind,p_note_payload) $$;
revoke all on function public.memori_reserve_contribution(uuid,uuid,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.memori_reserve_contribution(uuid,uuid,text,jsonb) to authenticated;

grant execute on function memori_private.set_schedule(uuid,timestamptz,timestamptz) to authenticated;
create function public.memori_set_schedule(p_event uuid,p_close timestamptz,p_reveal timestamptz) returns void
language sql security invoker set search_path='' as $$ select memori_private.set_schedule(p_event,p_close,p_reveal) $$;
revoke all on function public.memori_set_schedule(uuid,timestamptz,timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.memori_set_schedule(uuid,timestamptz,timestamptz) to authenticated;

grant execute on function memori_private.transition_event(uuid,text) to authenticated;
create function public.memori_transition_event(p_event uuid,p_action text) returns text
language sql security invoker set search_path='' as $$ select memori_private.transition_event(p_event,p_action) $$;
revoke all on function public.memori_transition_event(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.memori_transition_event(uuid,text) to authenticated;

grant execute on function memori_private.moderate_contribution(uuid,uuid,boolean,boolean) to authenticated;
create function public.memori_moderate_contribution(p_event uuid,p_contribution uuid,p_remove boolean,p_pinned boolean default false) returns void
language sql security invoker set search_path='' as $$ select memori_private.moderate_contribution(p_event,p_contribution,p_remove,p_pinned) $$;
revoke all on function public.memori_moderate_contribution(uuid,uuid,boolean,boolean) from public, anon, authenticated, service_role;
grant execute on function public.memori_moderate_contribution(uuid,uuid,boolean,boolean) to authenticated;

grant execute on function memori_private.advance_due_events() to service_role;
create function public.memori_advance_due_events() returns int
language sql security invoker set search_path='' as $$ select memori_private.advance_due_events() $$;
revoke all on function public.memori_advance_due_events() from public, anon, authenticated, service_role;
grant execute on function public.memori_advance_due_events() to service_role;
