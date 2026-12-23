-- Synthetic only. Run inside a transaction and roll everything back.
begin;
do $test$
declare a uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); e uuid; other uuid; code uuid; guest uuid; cid uuid; v jsonb;
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,is_anonymous) values
 (a,'authenticated','authenticated','archive-admin-'||a||'@example.invalid',now(),false),
 (o,'authenticated','authenticated','archive-org-'||o||'@example.invalid',now(),false),
 (g,'authenticated','authenticated',null,null,true);
 insert into public.admins(user_id) values(a);
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 e:=public.memori_create_event('Synthetic lifecycle A',current_date,'wedding');
 other:=public.memori_create_event('Synthetic lifecycle B',current_date,'birthday');
 select join_code into code from public.events where id=e;
 perform public.memori_set_organizer(e,'archive-org-'||o||'@example.invalid',true);
 perform public.memori_transition_event(e,'start');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'role','authenticated','is_anonymous',true)::text,true);
 guest:=public.memori_join_event(code,'Synthetic guest');
 begin perform public.memori_admin_archive_event(e);raise exception 'Guest archived';exception when insufficient_privilege then null;end;
 begin perform public.memori_event_delete_step(e,a,'Synthetic lifecycle A');raise exception 'Guest called deletion RPC';exception when insufficient_privilege then null;end;
 execute 'set local role service_role';
 v:=public.memori_ingest_begin(g,e,gen_random_uuid(),'note','Synthetic note',null,null,repeat('a',64));cid:=(v->>'id')::uuid;
 begin perform public.memori_event_delete_step(e,o,'Synthetic lifecycle A');raise exception 'Organizer deleted';exception when insufficient_privilege then null;end;
 begin perform public.memori_event_delete_step(e,g,'Synthetic lifecycle A');raise exception 'Guest deleted';exception when insufficient_privilege then null;end;
 begin perform public.memori_event_delete_step(e,a,'wrong name');raise exception 'Wrong title accepted';exception when invalid_parameter_value then null;end;
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated')::text,true);
 begin perform public.memori_admin_archive_event(e);raise exception 'Organizer archived';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 begin perform public.memori_event_delete_step(e,a,'Synthetic lifecycle A');raise exception 'Browser called service RPC';exception when insufficient_privilege then null;end;
 perform public.memori_admin_archive_event(e);
 if (select status from public.events where id=e)<>'archived' or not exists(select 1 from public.contributions where id=cid and status='ready') then raise exception 'Archive lost event or memories';end if;
 if (select revealed_at from public.events where id=e) is not null then raise exception 'Archive fabricated reveal';end if;
 execute 'set local role service_role';
 begin perform public.memori_ingest_begin(g,e,gen_random_uuid(),'note','Late note',null,null,repeat('b',64));raise exception 'Archived event accepted contribution';exception when invalid_parameter_value then null;end;
 v:=public.memori_event_delete_step(e,a,'Synthetic lifecycle A');
 if v->>'status'<>'waiting' or (v->>'retryAfter')::int<1 then raise exception 'Did not wait for uploads';end if;
 if not exists(select 1 from public.events where id=e and purge_requested_at is not null) then raise exception 'No durable deletion marker';end if;
 if not exists(select 1 from public.contributions where id=cid) then raise exception 'Deleted before cleanup window';end if;
 -- Simulate passage of time on ONLY this synthetic event.
 execute 'reset role';
 update public.events set purge_requested_at=now()-interval '6 minutes' where id=e;
 execute 'set local role service_role';
 v:=public.memori_event_delete_step(e,a,'Synthetic lifecycle A');
 if v->>'status'<>'deleted' then raise exception 'Synthetic empty storage event not deleted';end if;
 if exists(select 1 from public.events where id=e) or exists(select 1 from public.event_settings where event_id=e)
 or exists(select 1 from public.guests where event_id=e) or exists(select 1 from public.organizers where event_id=e)
 or exists(select 1 from public.contributions where event_id=e) or exists(select 1 from public.activity_logs where event_id=e) then
 raise exception 'Cascade incomplete';end if;
 if not exists(select 1 from public.events where id=other) or not exists(select 1 from public.admins where user_id=a) then raise exception 'Cross-event/account deletion';end if;
 if (public.memori_event_delete_step(e,a,'Synthetic lifecycle A')->>'status')<>'deleted' then raise exception 'Retry not idempotent';end if;
 -- Public seven-day promise is preserved for ordinary archiving.
 execute 'reset role';
 update public.events set status='revealed',revealed_at=now(),guest_access_until=now()+interval '7 days' where id=other;
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 begin perform public.memori_admin_archive_event(other);raise exception 'Active guest window archived';exception when invalid_parameter_value then null;end;
 execute 'set local role service_role';
 v:=public.memori_event_delete_step(other,a,'Synthetic lifecycle B');
 if v->>'status'<>'waiting' then raise exception 'Explicit deletion did not close released event';end if;
end $test$;
rollback;
select 'Event lifecycle: admin authorization, exact-title confirmation, archive retention, upload gate, deletion wait, cascade, isolation and retries passed' as result;
