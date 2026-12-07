ALTER TABLE public.turing_tests ADD COLUMN message_limit integer NOT NULL DEFAULT 10 CHECK (message_limit BETWEEN 1 AND 200);
ALTER TABLE public.turing_guests ADD COLUMN guess text CHECK (guess IN ('bot','human'));
ALTER TABLE public.turing_guests ADD COLUMN guessed_at timestamptz;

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
   v_b := (v_count / 2) - ((v_count / 2) % 2);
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

CREATE OR REPLACE FUNCTION public.turing_set_limit(p_test uuid, p_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Limit must be between 1 and 200'; END IF;
 UPDATE public.turing_tests SET message_limit=p_limit WHERE id=p_test;
 IF NOT FOUND THEN RAISE EXCEPTION 'Test not found'; END IF;
 RETURN public.turing_admin('list',p_test);
END $function$;
REVOKE ALL ON FUNCTION public.turing_set_limit(uuid,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.turing_set_limit(uuid,integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.turing_guest(p_action text, p_test uuid, p_token uuid DEFAULT NULL::uuid, p_name text DEFAULT NULL::text, p_content text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_status text; v_bot_context text; v_limit int; v_count int; v_guest public.turing_guests; v_name text;
BEGIN
 SELECT status, bot_context, message_limit INTO v_status, v_bot_context, v_limit FROM public.turing_tests WHERE id=p_test FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Test not found'; END IF;
 IF p_action='info' THEN RETURN jsonb_build_object('status',v_status); END IF;
 IF p_token IS NULL THEN RAISE EXCEPTION 'Registration required'; END IF;
 SELECT * INTO v_guest FROM public.turing_guests WHERE test_id=p_test AND token=p_token;
 IF p_action='register' AND v_guest.id IS NULL THEN
  IF v_status <> 'registration' THEN RAISE EXCEPTION 'Registration is closed'; END IF;
  v_name:=btrim(p_name);
  IF v_name IS NULL OR char_length(v_name) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Enter a name (1–80 characters)'; END IF;
  INSERT INTO public.turing_guests(test_id,token,name) VALUES(p_test,p_token,v_name) RETURNING * INTO v_guest;
 END IF;
 IF v_guest.id IS NULL THEN RAISE EXCEPTION 'Registration required'; END IF;
 IF p_action='send' THEN
  IF v_status <> 'running' OR v_guest.grp <> 'B' OR v_guest.pair_id IS NULL THEN RAISE EXCEPTION 'Conversation is not active'; END IF;
  IF p_content IS NULL OR char_length(btrim(p_content)) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Invalid message'; END IF;
  SELECT count(*) INTO v_count FROM public.turing_guest_messages WHERE test_id=p_test AND pair_id=v_guest.pair_id;
  IF v_count >= v_limit THEN RAISE EXCEPTION 'Message limit reached'; END IF;
  INSERT INTO public.turing_guest_messages(test_id,participant_id,pair_id,content) VALUES(p_test,v_guest.id,v_guest.pair_id,btrim(p_content));
 ELSIF p_action='guess' THEN
  IF v_status = 'registration' OR v_guest.grp IS NULL THEN RAISE EXCEPTION 'Conversation is not active'; END IF;
  IF p_content IS NULL OR p_content NOT IN ('bot','human') THEN RAISE EXCEPTION 'Invalid answer'; END IF;
  IF v_status = 'running' AND v_guest.grp = 'B' THEN
   SELECT count(*) INTO v_count FROM public.turing_guest_messages WHERE test_id=p_test AND pair_id=v_guest.pair_id;
   IF v_count < v_limit THEN RAISE EXCEPTION 'Conversation is not finished'; END IF;
  END IF;
  IF v_guest.guess IS NULL THEN
   UPDATE public.turing_guests SET guess=p_content, guessed_at=now() WHERE id=v_guest.id RETURNING * INTO v_guest;
  END IF;
 ELSIF p_action NOT IN ('state','register') THEN RAISE EXCEPTION 'Unknown action'; END IF;
 RETURN jsonb_build_object('status',v_status,'name',v_guest.name,'message_limit',v_limit,'guess',v_guest.guess,'kind',CASE WHEN v_guest.grp='B' THEN 'peer' WHEN v_guest.grp='A' THEN 'bot' ELSE NULL END,'bot_context',CASE WHEN v_guest.grp='A' THEN v_bot_context ELSE NULL END,'messages',COALESCE((
  SELECT jsonb_agg(jsonb_build_object('id',m.id,'mine',m.participant_id=v_guest.id,'content',m.content) ORDER BY m.created_at,m.id)
  FROM public.turing_guest_messages m WHERE m.test_id=p_test AND m.pair_id=v_guest.pair_id
 ),'[]'::jsonb));
END $function$;