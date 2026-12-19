begin;
do $test$
declare a uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); g uuid:=gen_random_uuid();
 e1 uuid; e2 uuid; guest uuid; code uuid; c uuid; stats jsonb;
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,is_anonymous) values
 (a,'authenticated','authenticated','phase2-admin-'||a||'@example.invalid',now(),false),
 (o,'authenticated','authenticated','phase2-org-'||o||'@example.invalid',now(),false),
 (g,'authenticated','authenticated',null,null,true);
 insert into public.admins(user_id) values(a);
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 e1:=public.memori_create_event('Phase 2 A',current_date,'wedding');
 e2:=public.memori_create_event('Phase 2 B',current_date,'birthday');
 select join_code into code from public.events where id=e1;
 perform public.memori_update_event(e1,'Updated A',current_date,'engagement',6,2,1,60,'{"theme":"charcoal","locale":"sq"}'::jsonb);
 if (select title from public.events where id=e1)<>'Updated A' or (select appearance->>'locale' from public.event_settings where event_id=e1)<>'sq' then raise exception 'Settings not saved';end if;
 perform public.memori_set_organizer(e1,'phase2-org-'||o||'@example.invalid',true);
 perform public.memori_transition_event(e1,'start');
 stats:=public.memori_manage_stats(e1);
 if (stats->>'guests')::int<>0 or (stats->>'reveal_ready')::boolean then raise exception 'Empty stats invalid'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'role','authenticated','is_anonymous',true)::text,true);
 guest:=public.memori_join_event(code,'Test guest');
 c:=public.memori_reserve_contribution(e1,gen_random_uuid(),'photo',null);
 begin perform public.memori_manage_stats(e1);raise exception 'Guest read full stats';exception when insufficient_privilege then null;end;
 begin perform public.memori_update_event(e1,'Forbidden',current_date,'wedding',99,99,99,60,'{}');raise exception 'Guest updated event';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated')::text,true);
 stats:=public.memori_manage_stats(e1);
 if (stats->>'guests')::int<>1 or (stats->>'pending')::int<>1 or (stats->>'contributors')::int<>0 then raise exception 'Organizer stats invalid';end if;
 begin perform public.memori_manage_stats(e2);raise exception 'Organizer read foreign event';exception when insufficient_privilege then null;end;
 begin perform public.memori_update_event(e1,'Forbidden',current_date,'wedding',99,99,99,60,'{}');raise exception 'Organizer updated admin settings';exception when insufficient_privilege then null;end;
 perform public.memori_set_schedule(e1,now()+interval '1 day',now()+interval '2 days');
 execute 'reset role';
 update public.contributions set status='ready',verified_at=now(),media_key=e1::text||'/contributions/'||c::text,media_bytes=3000 where id=c;
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated')::text,true);
 stats:=public.memori_manage_stats(e1);
 if (stats->>'photos')::int<>1 or (stats->>'contributors')::int<>1 or (stats->>'contribution_bytes')::int<>3000 or (stats->>'reveal_ready')::boolean then raise exception 'Verified statistics incorrect';end if;
 perform public.memori_transition_event(e1,'prepare');
 begin perform public.memori_transition_event(e1,'reveal');raise exception 'Premature reveal';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 begin perform public.memori_update_event(e1,'Locked',current_date,'wedding',6,2,1,60,'{}');raise exception 'Edited locked event';exception when invalid_parameter_value then null;end;
 perform public.memori_set_organizer(e1,'phase2-org-'||o||'@example.invalid',false);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated')::text,true);
 begin perform public.memori_manage_stats(e1);raise exception 'Revoked organizer read statistics';exception when insufficient_privilege then null;end;
 execute 'set local role anon';
 begin perform public.memori_manage_stats(e1);raise exception 'Anon read stats';exception when insufficient_privilege then null;end;
end $test$;
rollback;
select 'phase2 manager tests passed' as result;
