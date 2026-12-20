begin;
do $test$
declare a uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); e1 uuid;e2 uuid;code uuid;c uuid;v jsonb;
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,is_anonymous) values
 (a,'authenticated','authenticated','cinema-admin-'||a||'@example.invalid',now(),false),
 (o,'authenticated','authenticated','cinema-org-'||o||'@example.invalid',now(),false),
 (g,'authenticated','authenticated',null,null,true);
 insert into public.admins(user_id) values(a);
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 e1:=public.memori_create_event('Cinema A',current_date,'wedding');
 e2:=public.memori_create_event('Cinema B',current_date,'birthday');
 select join_code into code from public.events where id=e1;
 perform public.memori_set_organizer(e1,'cinema-org-'||o||'@example.invalid',true);
 perform public.memori_transition_event(e1,'start');
 perform public.memori_set_cinema_finale(e1,'signature',null);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'role','authenticated','is_anonymous',true)::text,true);
 perform public.memori_join_event(code,'Guest');
 if exists(select 1 from public.event_cinema_settings where event_id=e1) then raise exception 'Guest can read private finale';end if;
 begin perform public.memori_set_cinema_finale(e1,'collage',null);raise exception 'Guest can change finale';exception when insufficient_privilege then null;end;
 execute 'set local role service_role';
 v:=public.memori_ingest_begin(g,e1,gen_random_uuid(),'photo',null,10100,null,repeat('a',64));c:=(v->>'id')::uuid;
 perform public.memori_ingest_finish(g,e1,c,repeat('a',64));
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated')::text,true);
 perform public.memori_set_cinema_finale(e1,'guest',c);
 if not exists(select 1 from public.event_cinema_settings where event_id=e1 and finale_photo_id=c and finale_style='guest') then raise exception 'Finale not saved';end if;
 begin perform public.memori_set_cinema_finale(e2,'signature',null);raise exception 'Organizer changed another event';exception when insufficient_privilege then null;end;
 begin perform public.memori_set_cinema_finale(e1,'guest',gen_random_uuid());raise exception 'Unverified photo accepted';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 begin perform public.memori_set_cinema_finale(e2,'guest',c);raise exception 'Foreign event photo accepted';exception when invalid_parameter_value then null;end;
 perform public.memori_transition_event(e1,'prepare');
 begin perform public.memori_transition_event(e1,'reveal');raise exception 'Preview bypassed verification';exception when invalid_parameter_value then null;end;
 execute 'set local role anon';
 begin perform public.memori_set_cinema_finale(e1,'signature',null);raise exception 'Anon changed finale';exception when insufficient_privilege then null;end;
end $test$;
rollback;
select 'Cinema finale permissions and reveal gate passed' as result;
