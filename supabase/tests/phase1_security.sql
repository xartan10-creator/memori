begin;
do $test$
declare
 a uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); g1 uuid:=gen_random_uuid(); g2 uuid:=gen_random_uuid();
 e1 uuid; e2 uuid; code1 uuid; code2 uuid; guest1 uuid; guest2 uuid; mem1 uuid; client1 uuid:=gen_random_uuid();
 v_id uuid; v_count int; h uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); h2 uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid();
begin
 -- Synthetic identities, no actual email delivery. Entire transaction rolled back.
 insert into auth.users(id,aud,role,email,email_confirmed_at,is_anonymous)
 values(a,'authenticated','authenticated','memori-admin-'||a||'@example.invalid',now(),false),
 (o,'authenticated','authenticated','memori-organizer-'||o||'@example.invalid',now(),false),
 (g1,'authenticated','authenticated',null,null,true),
 (g2,'authenticated','authenticated',null,null,true);
 insert into public.admins(user_id) values(a);
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','is_anonymous',false)::text,true);
 if current_user<>'authenticated' then raise exception 'Role simulation failed'; end if;
 e1:=public.memori_create_event('Phase 1 Test A',current_date,'wedding');
 e2:=public.memori_create_event('Phase 1 Test B',current_date,'birthday');
 select join_code into strict code1 from public.events where id=e1;
 select join_code into strict code2 from public.events where id=e2;
 if not exists(select 1 from public.event_settings where event_id=e1 and photo_limit=6 and note_limit=2 and tape_limit=1 and tape_max_seconds=60) then raise exception 'Defaults incorrect'; end if;
 perform public.memori_set_organizer(e1,'memori-organizer-'||o||'@example.invalid',true);
 perform public.memori_transition_event(e1,'start');
 perform public.memori_transition_event(e2,'start');
 update public.event_settings set photo_limit=1,note_limit=0,tape_limit=0 where event_id=e2;
 
 -- An unauthenticated caller has neither table nor RPC privileges.
 execute 'set local role anon';
 perform set_config('request.jwt.claims','{"role":"anon"}',true);
 begin
   perform count(*) from public.events;
   raise exception 'Anon could read events';
 exception when insufficient_privilege then null; end;
 begin
   perform public.memori_join_event(code1,'Anon');
   raise exception 'Anon could join';
 exception when insufficient_privilege then null; end;
 
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g1,'role','authenticated','is_anonymous',true)::text,true);
 if (select count(*) from public.events)<>0 then raise exception 'Guest sees unjoined events'; end if;
 if public.memori_lookup_event(code1)->>'title'<>'Phase 1 Test A' then raise exception 'Lookup failed'; end if;
 begin perform public.memori_lookup_event(gen_random_uuid()); raise exception 'Invalid code accepted'; exception when no_data_found then null; end;
 guest1:=public.memori_join_event(code1,'Guest A');
 if public.memori_join_event(code1,'Changed Name')<>guest1 then raise exception 'Session duplicate'; end if;
 if (select display_name from public.guests where id=guest1)<>'Guest A' then raise exception 'Original name not restored'; end if;
 if (select count(*) from public.events)<>1 or exists(select 1 from public.events where id=e2) then raise exception 'Cross event leakage'; end if;
 begin perform public.memori_create_event('Forbidden',current_date,'wedding'); raise exception 'Guest created event'; exception when insufficient_privilege then null; end;
 begin perform public.memori_set_organizer(e1,'evil@example.invalid',true); raise exception 'Guest assigned organizer'; exception when insufficient_privilege then null; end;
 begin insert into public.admins(user_id) values(g1); raise exception 'Guest escalated privileges'; exception when insufficient_privilege then null; end;
 begin perform public.memori_transition_event(e1,'prepare'); raise exception 'Guest closed event'; exception when insufficient_privilege then null; end;
 begin perform public.memori_advance_due_events(); raise exception 'Guest ran scheduler'; exception when insufficient_privilege then null; end;
 update public.event_settings set photo_limit=999 where event_id=e1;
 get diagnostics v_count=row_count;
 if v_count<>0 then raise exception 'Guest modified quota'; end if;
 begin perform public.memori_reserve_contribution(e2,gen_random_uuid(),'photo',null); raise exception 'Guest reserved in foreign event'; exception when insufficient_privilege then null; end;
 mem1:=public.memori_reserve_contribution(e1,client1,'photo',null);
 if public.memori_reserve_contribution(e1,client1,'photo',null)<>mem1 then raise exception 'Retry duplicate'; end if;
 begin perform public.memori_reserve_contribution(e1,client1,'tape',null); raise exception 'Reused ID changed type'; exception when invalid_parameter_value then null; end;
 for i in 1..5 loop perform public.memori_reserve_contribution(e1,gen_random_uuid(),'photo',null); end loop;
 for i in 1..2 loop perform public.memori_reserve_contribution(e1,gen_random_uuid(),'note','{"text":"Test note"}'::jsonb); end loop;
 perform public.memori_reserve_contribution(e1,gen_random_uuid(),'tape',null);
 foreach v_id in array array[mem1] loop
   if not exists(select 1 from public.contributions where id=v_id and status='pending') then raise exception 'Media falsely verified'; end if;
 end loop;
 begin perform public.memori_reserve_contribution(e1,gen_random_uuid(),'photo',null); raise exception 'Photo quota bypass'; exception when invalid_parameter_value then null; end;
 begin perform public.memori_reserve_contribution(e1,gen_random_uuid(),'note','{"text":"Extra"}'); raise exception 'Note quota bypass'; exception when invalid_parameter_value then null; end;
 begin perform public.memori_reserve_contribution(e1,gen_random_uuid(),'tape',null); raise exception 'Tape quota bypass'; exception when invalid_parameter_value then null; end;
 if (select count(*) from public.contributions)<>9 or not exists(select 1 from public.guests where id=guest1 and photo_count=6 and note_count=2 and tape_count=1) then raise exception 'Counts incorrect'; end if;
 begin update public.contributions set status='ready' where id=mem1; raise exception 'Guest verified upload'; exception when insufficient_privilege then null; end;
 
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g2,'role','authenticated','is_anonymous',true)::text,true);
 if (select count(*) from public.contributions)<>0 then raise exception 'Other guest could read private contributions'; end if;
 guest2:=public.memori_join_event(code1,'Guest B');
 if guest2=guest1 or (select count(*) from public.contributions)<>0 then raise exception 'Same event guest privacy failed'; end if;
 perform public.memori_join_event(code2,'Guest B');
 perform public.memori_reserve_contribution(e2,gen_random_uuid(),'photo',null);
 begin perform public.memori_reserve_contribution(e2,gen_random_uuid(),'photo',null); raise exception 'Custom per event quota bypass'; exception when invalid_parameter_value then null; end;
 
 -- Organizer access requires verified email and event assignment.
 perform set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated','is_anonymous',false)::text,true);
 if (select count(*) from public.events)<>1 or exists(select 1 from public.events where id=e2) then raise exception 'Organizer cross-event leakage'; end if;
 if (select count(*) from public.contributions)<>9 then raise exception 'Organizer cannot moderate own event'; end if;
 begin perform public.memori_create_event('Forbidden',current_date,'wedding'); raise exception 'Organizer created event'; exception when insufficient_privilege then null; end;
 begin perform public.memori_transition_event(e2,'prepare'); raise exception 'Organizer closed foreign event'; exception when insufficient_privilege then null; end;
 perform public.memori_set_schedule(e1,now()+interval '1 hour',now()+interval '2 hours');
 perform public.memori_transition_event(e1,'prepare');
 begin perform public.memori_transition_event(e1,'reveal'); raise exception 'Premature reveal'; exception when invalid_parameter_value then null; end;
 perform public.memori_moderate_contribution(e1,mem1,false,true);
 
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g1,'role','authenticated','is_anonymous',true)::text,true);
 if public.memori_reserve_contribution(e1,client1,'photo',null)<>mem1 then raise exception 'Post-close retry failed'; end if;
 begin perform public.memori_reserve_contribution(e1,gen_random_uuid(),'photo',null); raise exception 'Collection closed but accepted new memory'; exception when invalid_parameter_value then null; end;
 
 -- Simulated trusted renderer/upload worker; only metadata, no actual files.
 reset role;
 update public.contributions set status='ready',verified_at=now(),media_bytes=1000,duration_seconds=case when kind='tape' then 30 else null end where event_id=e1;
 insert into public.albums(id,event_id,kind,aspect,status,media_key,media_bytes,duration_seconds,verified_at)
 values(h,e1,'highlight','landscape','ready',e1::text||'/albums/'||h::text||'.mp4',1000,300,now()),
 (c,e1,'complete','portrait','ready',e1::text||'/albums/'||c::text||'.mp4',1000,600,now());
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g1,'role','authenticated','is_anonymous',true)::text,true);
 if (select count(*) from public.albums)<>0 then raise exception 'Unrevealed album leaked'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated','is_anonymous',false)::text,true);
 if (select count(*) from public.albums)<>2 then raise exception 'Organizer cannot preview'; end if;
 if public.memori_transition_event(e1,'reveal')<>'revealed' then raise exception 'Ready album failed to reveal'; end if;
 if not exists(select 1 from public.events where id=e1 and guest_access_until-revealed_at=interval '7 days') then raise exception 'Wrong album expiry'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g1,'role','authenticated','is_anonymous',true)::text,true);
 if (select count(*) from public.albums)<>2 then raise exception 'Guest cannot access revealed album'; end if;
 
 -- Verify scheduler waits for readiness, expires guests independently.
 reset role;
 update public.events set collection_closes_at=now()-interval '1 minute',scheduled_reveal_at=now()-interval '1 minute' where id=e2;
 execute 'set local role service_role';
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 if public.memori_advance_due_events()<>1 then raise exception 'Scheduler did not close collection'; end if;
 if public.memori_advance_due_events()<>0 then raise exception 'Scheduler revealed unfinished album'; end if;
 update public.contributions set status='ready',verified_at=now(),media_bytes=1000 where event_id=e2;
 insert into public.albums(id,event_id,kind,aspect,status,media_key,media_bytes,duration_seconds,verified_at)
 values(h2,e2,'highlight','landscape','ready',e2::text||'/albums/'||h2::text||'.mp4',1000,300,now()),
 (c2,e2,'complete','portrait','ready',e2::text||'/albums/'||c2::text||'.mp4',1000,600,now());
 v_count:=public.memori_advance_due_events();
 if v_count<>1 then raise exception 'Scheduled reveal count %',v_count; end if;
 if not exists(select 1 from public.events where id=e2 and status='revealed') then raise exception 'Scheduled reveal status failed'; end if;
 update public.events set revealed_at=now()-interval '8 days',guest_access_until=now()-interval '1 day' where id=e1;
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g1,'role','authenticated','is_anonymous',true)::text,true);
 if (select count(*) from public.albums)<>0 then raise exception 'Expired guest could access album'; end if;
 if (select count(*) from public.contributions)<>0 then raise exception 'Expired guest could access contributions'; end if;
 execute 'set local role service_role';
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 if public.memori_advance_due_events()<>1 then raise exception 'Auto archive failed'; end if;
 reset role;
 -- No test data should ever be committed.
 raise exception 'All Memori Phase 1 checks passed' using errcode='P9999';
exception when sqlstate 'P9999' then
 null; -- rolls back the entire test subtransaction, including synthetic auth rows
end $test$;
select 'PASS: authorization, isolation, default/custom quotas, deduplication, manual/scheduled reveal and expiry' as test_result,
 (select count(*) from public.events) as remaining_events,
 (select count(*) from auth.users) as remaining_auth_users;
rollback;