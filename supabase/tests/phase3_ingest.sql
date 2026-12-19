begin;
do $test$
declare a uuid:=gen_random_uuid();g1 uuid:=gen_random_uuid();g2 uuid:=gen_random_uuid();e1 uuid;e2 uuid;code1 uuid;code2 uuid;gid1 uuid;gid2 uuid;client_id uuid:=gen_random_uuid();photo_id uuid:=gen_random_uuid();tape_id uuid:=gen_random_uuid();obj uuid;res jsonb;sha text:=repeat('a',64);
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,is_anonymous) values(a,'authenticated','authenticated','phase3-admin-'||a||'@example.invalid',now(),false),(g1,'authenticated','authenticated',null,null,true),(g2,'authenticated','authenticated',null,null,true);
 insert into public.admins(user_id) values(a);
 execute 'set local role authenticated';perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 e1:=public.memori_create_event('Phase 3 A',current_date,'wedding');e2:=public.memori_create_event('Phase 3 B',current_date,'wedding');
 select join_code into code1 from public.events where id=e1;select join_code into code2 from public.events where id=e2;
 perform public.memori_transition_event(e1,'start');perform public.memori_transition_event(e2,'start');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',g1,'role','authenticated','is_anonymous',true)::text,true);
 gid1:=public.memori_join_event(code1,'Guest One');if public.memori_join_event(code1,'Changed')<>gid1 then raise exception 'Guest duplicated';end if;
 begin perform public.memori_reserve_contribution(e1,gen_random_uuid(),'photo',null);raise exception 'Raw reservation still callable';exception when insufficient_privilege then null;end;
 begin perform public.memori_ingest_begin(g1,e1,client_id,'note','forbidden',null,null,sha);raise exception 'Guest used trusted RPC';exception when insufficient_privilege then null;end;
 execute 'set local role service_role';
 res:=public.memori_ingest_begin(g1,e1,client_id,'note','hello',null,null,sha);if res->>'status'<>'ready' then raise exception 'Note not ready';end if;
 if public.memori_ingest_begin(g1,e1,client_id,'note','hello',null,null,sha)<>res then raise exception 'Retry not idempotent';end if;
 perform public.memori_ingest_begin(g1,e1,gen_random_uuid(),'note','second',null,null,sha);
 begin perform public.memori_ingest_begin(g1,e1,gen_random_uuid(),'note','third',null,null,sha);raise exception 'Note quota bypass';exception when invalid_parameter_value then null;end;
 begin perform public.memori_ingest_begin(g1,e2,gen_random_uuid(),'note','foreign',null,null,sha);raise exception 'Cross-event ingest';exception when insufficient_privilege then null;end;
 begin perform public.memori_ingest_begin(g1,e1,gen_random_uuid(),'photo',null,400001,null,sha);raise exception 'Photo size bypass';exception when invalid_parameter_value then null;end;
 begin perform public.memori_ingest_begin(g1,e1,gen_random_uuid(),'tape',null,1920046,60.0000625,sha);raise exception 'Tape duration bypass';exception when invalid_parameter_value then null;end;
 res:=public.memori_ingest_begin(g1,e1,photo_id,'photo',null,12345,null,sha);obj:=(res->>'id')::uuid;if res->>'status'<>'pending' then raise exception 'Unuploaded media ready';end if;
 begin perform public.memori_ingest_finish(g2,e1,obj,sha);raise exception 'Foreign guest finalized';exception when insufficient_privilege then null;end;
 begin perform public.memori_ingest_finish(g1,e1,obj,repeat('b',64));raise exception 'Wrong digest finalized';exception when insufficient_privilege then null;end;
 -- Simulate the trusted service after checking actual storage bytes. No real object created.
 perform public.memori_ingest_finish(g1,e1,obj,sha);
 res:=public.memori_ingest_begin(g1,e1,tape_id,'tape',null,32044,1,sha);perform public.memori_ingest_finish(g1,e1,(res->>'id')::uuid,sha);
 begin perform public.memori_ingest_begin(g1,e1,gen_random_uuid(),'tape',null,32044,1,sha);raise exception 'Tape quota bypass';exception when invalid_parameter_value then null;end;
 execute 'set local role authenticated';perform set_config('request.jwt.claims',jsonb_build_object('sub',g2,'role','authenticated','is_anonymous',true)::text,true);
 gid2:=public.memori_join_event(code2,'Guest Two');if exists(select 1 from public.contributions where event_id=e1) then raise exception 'Other guest sees private memories';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 res:=public.memori_manage_stats(e1);if (res->>'photos')::int<>1 or (res->>'notes')::int<>2 or (res->>'tapes')::int<>1 or (res->>'contributors')::int<>1 then raise exception 'Stats incorrect';end if;
 perform public.memori_transition_event(e1,'prepare');
 execute 'set local role service_role';
 begin perform public.memori_ingest_begin(g1,e1,gen_random_uuid(),'photo',null,1234,null,sha);raise exception 'Closed collection accepted';exception when invalid_parameter_value then null;end;
end $test$;
rollback;
select 'phase3 ingest tests passed' as result;
