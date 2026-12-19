DO $migration$
DECLARE v_definition text;
BEGIN
 SELECT pg_get_functiondef('public.turing_guest(text,uuid,uuid,text,text)'::regprocedure) INTO v_definition;
 IF position('jsonb_build_object(''all_finished'',v_all_finished' IN v_definition) = 0 THEN RAISE EXCEPTION 'Unexpected guest function definition'; END IF;
 v_definition := replace(v_definition, 'jsonb_build_object(''all_finished'',v_all_finished', 'jsonb_build_object(''server_now'',clock_timestamp(),''all_finished'',v_all_finished');
 EXECUTE v_definition;
END $migration$;