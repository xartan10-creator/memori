begin;
do $test$
declare a uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); stranger uuid:=gen_random_uuid();
 e uuid;other uuid;code uuid;c uuid;portrait uuid;landscape uuid;v jsonb;sha text:=repeat('a',64);
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,is_anonymous) values
 (a,'authenticated','authenticated','cinema-delivery-admin-'||a||'@example.invalid',now(),false),
 (o,'authenticated','authenticated','cinema-delivery-org-'||o||'@example.invalid',now(),false),
 (g,'authenticated','authenticated',null,null,true),(stranger,'authenticated','authenticated',null,null,true);
 insert into public.admins(user_id) values(a);
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 e:=public.memori_create_event('Delivery A',current_date,'wedding');other:=public.memori_create_event('Delivery B',current_date,'birthday');
 select join_code into code from public.events where id=e;
 perform public.memori_set_organizer(e,'cinema-delivery-org-'||o||'@example.invalid',true);
 perform public.memori_transition_event(e,'start');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'role','authenticated','is_anonymous',true)::text,true);
 perform public.memori_join_event(code,'Test guest');
 begin perform public.memori_begin_video(e,'portrait');raise exception 'Guest started render';exception when insufficient_privilege then null;end;
 begin perform public.memori_video_verify_begin(e,gen_random_uuid(),g);raise exception 'Guest invoked verifier';exception when insufficient_privilege then null;end;
 execute 'set local role service_role';
 v:=public.memori_ingest_begin(g,e,gen_random_uuid(),'note','Congratulations',null,null,sha);c:=(v->>'id')::uuid;
 if not memori_private.manager_user(e,o) or memori_private.manager_user(e,g) or memori_private.manager_user(other,o) then raise exception 'Manager authorization failed';end if;
 execute 'set local role authenticated';perform set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated')::text,true);
 begin perform public.memori_begin_video(e,'portrait');raise exception 'Render began while collecting';exception when invalid_parameter_value then null;end;
 perform public.memori_transition_event(e,'prepare');
 v:=public.memori_begin_video(e,'portrait');portrait:=(v->>'album')::uuid;
 v:=public.memori_begin_video(e,'landscape');landscape:=(v->>'album')::uuid;
 if portrait=landscape or (select sum(media_bytes) from public.albums where event_id=e)<>90000000 then raise exception 'Incorrect reservation';end if;
 begin perform public.memori_begin_video(other,'portrait');raise exception 'Organizer can render another event';exception when insufficient_privilege then null;end;
 begin perform public.memori_set_cinema_finale(e,'signature',null);raise exception 'Finale changed while rendering';exception when invalid_parameter_value then null;end;
 begin perform public.memori_transition_event(e,'reveal');raise exception 'Unverified video leaked';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'role','authenticated','is_anonymous',true)::text,true);
 if exists(select 1 from public.albums where event_id=e) then raise exception 'Guest sees unrevealed album';end if;
 execute 'set local role service_role';
 v:=public.memori_video_verify_begin(e,portrait,o);if v->>'status'<>'missing' then raise exception 'Missing file verification';end if;
 begin perform public.memori_video_verify_end(e,portrait,o,gen_random_uuid(),sha,10000,45,'ready');raise exception 'Verifier token bypass';exception when invalid_parameter_value then null;end;
 -- Synthetic trusted metadata only, rolled back. Actual file structural
 -- validation is separately tested using real encoded test fixtures.
 update public.albums set status='ready',media_bytes=10000,duration_seconds=40,verified_at=now(),content_sha256=sha where id in (portrait,landscape);
 update public.render_jobs set status='succeeded',progress=100,lease_until=null,verification_token=null,verification_until=null where event_id=e;
 execute 'set local role authenticated';perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'role','authenticated','is_anonymous',true)::text,true);
 if exists(select 1 from public.albums where event_id=e) then raise exception 'Guest can see verified-but-unreleased album';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated')::text,true);
 perform public.memori_transition_event(e,'reveal');
 if (select guest_access_until-revealed_at from public.events where id=e)<>interval '7 days' then raise exception 'Wrong delivery expiry';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'role','authenticated','is_anonymous',true)::text,true);
 if (select count(*) from public.albums where event_id=e)<>2 then raise exception 'Revealed album not readable by registered guest';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',stranger,'role','authenticated','is_anonymous',true)::text,true);
 if exists(select 1 from public.albums where event_id=e) then raise exception 'Stranger can see album';end if;
 execute 'reset role';update public.events set revealed_at=now()-interval '8 days',guest_access_until=now()-interval '1 day' where id=e;
 execute 'set local role authenticated';perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'role','authenticated','is_anonymous',true)::text,true);
 if exists(select 1 from public.albums where event_id=e) then raise exception 'Expired guest album accessible';end if;
end $test$;
rollback;
select 'render authorization, reservation, frozen snapshot, release gate, seven-day RLS passed' as result;
