-- Private cinematic direction; not part of the guest-facing event settings.
create table public.event_cinema_settings (
 event_id uuid primary key references public.events(id) on delete cascade,
 finale_style text not null default 'auto' check (finale_style in ('auto','guest','signature','collage')),
 finale_photo_id uuid references public.contributions(id) on delete set null,
 updated_at timestamptz not null default now(),
 check (finale_style='guest' or finale_photo_id is null)
);
alter table public.event_cinema_settings enable row level security;
revoke all on table public.event_cinema_settings from public, anon, authenticated;
grant select on table public.event_cinema_settings to authenticated;
create policy cinema_manager_read on public.event_cinema_settings for select to authenticated
 using (memori_private.can_manage(event_id));

create function memori_private.set_cinema_finale(p_event uuid,p_style text,p_photo uuid)
returns void language plpgsql security definer set search_path='' as $$
declare event_status text;
begin
 if not memori_private.can_manage(p_event) then
   raise exception 'Event manager required' using errcode='42501';
 end if;
 select status into event_status from public.events where id=p_event for update;
 if not found or event_status not in ('upcoming','collecting','preparing') then
   raise exception 'Finale settings are locked' using errcode='22023';
 end if;
 if exists(select 1 from public.albums where event_id=p_event and status in ('rendering','ready'))
 or exists(select 1 from public.render_jobs where event_id=p_event and status in ('queued','running','succeeded')) then
   raise exception 'Finale settings are locked during video preparation' using errcode='22023';
 end if;
 if p_style is null or p_style not in ('auto','guest','signature','collage') then
   raise exception 'Invalid finale style' using errcode='22023';
 end if;
 if p_style='guest' then
   if p_photo is null or not exists(select 1 from public.contributions where id=p_photo and event_id=p_event and kind='photo' and status='ready') then
     raise exception 'Choose a verified photo from this event' using errcode='22023';
   end if;
 elsif p_photo is not null then
   raise exception 'A photo is only used for the chosen-photo finale' using errcode='22023';
 end if;
 insert into public.event_cinema_settings(event_id,finale_style,finale_photo_id,updated_at)
 values (p_event,p_style,p_photo,now())
 on conflict(event_id) do update set finale_style=excluded.finale_style,finale_photo_id=excluded.finale_photo_id,updated_at=now();
end $$;
revoke all on function memori_private.set_cinema_finale(uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function memori_private.set_cinema_finale(uuid,text,uuid) to authenticated;
create function public.memori_set_cinema_finale(p_event uuid,p_style text,p_photo uuid default null)
returns void language sql security invoker set search_path='' as $$
 select memori_private.set_cinema_finale(p_event,p_style,p_photo);
$$;
revoke all on function public.memori_set_cinema_finale(uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.memori_set_cinema_finale(uuid,text,uuid) to authenticated;
