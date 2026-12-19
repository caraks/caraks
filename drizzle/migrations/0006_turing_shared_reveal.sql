CREATE OR REPLACE FUNCTION public.turing_guest(p_action text, p_test uuid, p_token uuid DEFAULT NULL::uuid, p_name text DEFAULT NULL::text, p_content text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_status text; v_bot_context text; v_limit int; v_count int; v_guest public.turing_guests; v_name text; v_last uuid; v_turn boolean; v_all_finished boolean; v_reveal_at timestamptz;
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
  -- The limit is per participant: each person may send v_limit messages.
  SELECT count(*) INTO v_count FROM public.turing_guest_messages WHERE test_id=p_test AND pair_id=v_guest.pair_id AND participant_id=v_guest.id;
  IF v_count >= v_limit THEN RAISE EXCEPTION 'Message limit reached'; END IF;
  -- Strict turns: the partner with the lowest id opens, then messages alternate.
  SELECT m.participant_id INTO v_last FROM public.turing_guest_messages m WHERE m.test_id=p_test AND m.pair_id=v_guest.pair_id ORDER BY m.created_at DESC, m.id DESC LIMIT 1;
  IF v_last IS NULL THEN SELECT g.id INTO v_last FROM public.turing_guests g WHERE g.test_id=p_test AND g.pair_id=v_guest.pair_id AND g.id <> v_guest.id ORDER BY g.id LIMIT 1;
   IF v_last IS NOT NULL AND v_last < v_guest.id THEN RAISE EXCEPTION 'Not your turn'; END IF;
  ELSIF v_last = v_guest.id THEN RAISE EXCEPTION 'Not your turn'; END IF;
  INSERT INTO public.turing_guest_messages(test_id,participant_id,pair_id,content) VALUES(p_test,v_guest.id,v_guest.pair_id,btrim(p_content));
 ELSIF p_action='guess' THEN
  IF v_status = 'registration' OR v_guest.grp IS NULL THEN RAISE EXCEPTION 'Conversation is not active'; END IF;
  IF p_content IS NULL OR p_content NOT IN ('bot','human') THEN RAISE EXCEPTION 'Invalid answer'; END IF;
  IF v_status = 'running' AND v_guest.grp = 'B' THEN
   -- A participant answers as soon as their own messages are used up.
   SELECT count(*) INTO v_count FROM public.turing_guest_messages WHERE test_id=p_test AND pair_id=v_guest.pair_id AND participant_id=v_guest.id;
   IF v_count < v_limit THEN RAISE EXCEPTION 'Conversation is not finished'; END IF;
  END IF;
  IF v_guest.guess IS NULL THEN
   UPDATE public.turing_guests SET guess=p_content, guessed_at=now() WHERE id=v_guest.id RETURNING * INTO v_guest;
  END IF;
 ELSIF p_action NOT IN ('state','register') THEN RAISE EXCEPTION 'Unknown action'; END IF;
 v_turn := NULL;
 IF v_guest.grp = 'B' AND v_guest.pair_id IS NOT NULL THEN
  SELECT m.participant_id INTO v_last FROM public.turing_guest_messages m WHERE m.test_id=p_test AND m.pair_id=v_guest.pair_id ORDER BY m.created_at DESC, m.id DESC LIMIT 1;
  IF v_last IS NOT NULL THEN v_turn := v_last <> v_guest.id;
  ELSE v_turn := NOT EXISTS (SELECT 1 FROM public.turing_guests g WHERE g.test_id=p_test AND g.pair_id=v_guest.pair_id AND g.id < v_guest.id);
  END IF;
 END IF;
 SELECT count(*) > 0 AND bool_and(guess IS NOT NULL), max(guessed_at) + interval '5 seconds'
 INTO v_all_finished, v_reveal_at FROM public.turing_guests WHERE test_id=p_test;
 RETURN jsonb_build_object('all_finished',v_all_finished,'reveal_at',CASE WHEN v_all_finished THEN v_reveal_at ELSE NULL END,'actual_partner',CASE WHEN v_all_finished AND v_guest.guess IS NOT NULL THEN CASE WHEN v_guest.grp='A' THEN 'bot' ELSE 'human' END ELSE NULL END,'status',v_status,'name',v_guest.name,'message_limit',v_limit,'guess',v_guest.guess,'my_turn',v_turn,'kind',CASE WHEN v_guest.grp='B' THEN 'peer' WHEN v_guest.grp='A' THEN 'bot' ELSE NULL END,'bot_context',CASE WHEN v_guest.grp='A' THEN v_bot_context ELSE NULL END,'messages',COALESCE((
  SELECT jsonb_agg(jsonb_build_object('id',m.id,'mine',m.participant_id=v_guest.id,'content',m.content) ORDER BY m.created_at,m.id)
  FROM public.turing_guest_messages m WHERE m.test_id=p_test AND m.pair_id=v_guest.pair_id
 ),'[]'::jsonb));
END $function$;