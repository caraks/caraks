CREATE OR REPLACE FUNCTION public.turing_admin(p_action text, p_test uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_id uuid; v_status text; v_count int; v_b int; v_guest record; v_i int := 0; v_pair uuid;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF p_action = 'create' THEN
  INSERT INTO public.turing_tests(created_by) VALUES(auth.uid()) RETURNING id INTO v_id;
 ELSIF p_action IN ('start','stop') THEN
  SELECT status INTO v_status FROM public.turing_tests WHERE id=p_test FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Test not found'; END IF;
  IF p_action='start' THEN
   IF v_status <> 'registration' THEN RAISE EXCEPTION 'Test already started'; END IF;
   SELECT count(*) INTO v_count FROM public.turing_guests WHERE test_id=p_test;
   IF v_count=0 THEN RAISE EXCEPTION 'Register at least one participant'; END IF;
   v_b := CASE WHEN v_count = 3 THEN 2 ELSE (v_count / 2) - ((v_count / 2) % 2) END;
   FOR v_guest IN SELECT id FROM public.turing_guests WHERE test_id=p_test ORDER BY random() LOOP
    IF v_i < v_b THEN
     IF v_i % 2 = 0 THEN v_pair := gen_random_uuid(); END IF;
     UPDATE public.turing_guests SET grp='B',pair_id=v_pair WHERE id=v_guest.id;
    ELSE
     UPDATE public.turing_guests SET grp='A',pair_id=NULL WHERE id=v_guest.id;
    END IF;
    v_i:=v_i+1;
   END LOOP;
   UPDATE public.turing_tests SET status='running' WHERE id=p_test;
  ELSE
   UPDATE public.turing_tests SET status='ended' WHERE id=p_test;
  END IF;
 ELSIF p_action <> 'list' THEN RAISE EXCEPTION 'Unknown action'; END IF;
 RETURN jsonb_build_object('created_id',v_id,'tests',COALESCE((
  SELECT jsonb_agg(jsonb_build_object('id',t.id,'status',t.status,'created_at',t.created_at,'bot_context',t.bot_context,'message_limit',t.message_limit,'participants',COALESCE((
   SELECT jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'grp',g.grp,'pair_id',g.pair_id,'guess',g.guess) ORDER BY g.created_at,g.id) FROM public.turing_guests g WHERE g.test_id=t.id
  ),'[]'::jsonb)) ORDER BY t.created_at DESC) FROM public.turing_tests t
 ),'[]'::jsonb));
END $function$;