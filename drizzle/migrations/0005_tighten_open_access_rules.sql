-- explain_conversations: owner-scoped writes
ALTER TABLE public.explain_conversations ADD COLUMN IF NOT EXISTS user_id uuid DEFAULT auth.uid();

DROP POLICY "Anyone can insert explain conversations" ON public.explain_conversations;
DROP POLICY "Anyone can update explain conversations" ON public.explain_conversations;

CREATE POLICY "Users can insert own explain conversations" ON public.explain_conversations
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can update own explain conversations" ON public.explain_conversations
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can view own explain conversations" ON public.explain_conversations
  FOR SELECT TO authenticated USING (user_id = auth.uid());

REVOKE ALL ON public.explain_conversations FROM anon;

-- poll_votes: own votes or admin
DROP POLICY "Anyone authenticated can view votes" ON public.poll_votes;
CREATE POLICY "Users can view own votes" ON public.poll_votes
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all votes" ON public.poll_votes
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Nameless poll results, only for admins and people who already voted in that poll
CREATE OR REPLACE FUNCTION public.poll_results(p_poll_ids uuid[])
RETURNS TABLE (poll_id uuid, option_id uuid, free_text text, mine boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT v.poll_id, v.option_id, v.free_text, v.user_id = auth.uid()
  FROM public.poll_votes v
  WHERE v.poll_id = ANY (p_poll_ids)
    AND auth.uid() IS NOT NULL
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR EXISTS (SELECT 1 FROM public.poll_votes m WHERE m.poll_id = v.poll_id AND m.user_id = auth.uid())
    )
$$;
REVOKE EXECUTE ON FUNCTION public.poll_results(uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.poll_results(uuid[]) TO authenticated, service_role;

-- polls: admins all, students only open ones
DROP POLICY "Anyone authenticated can view polls" ON public.polls;
CREATE POLICY "Admins can view all polls" ON public.polls
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Students can view open polls" ON public.polls
  FOR SELECT TO authenticated USING (is_active AND public.has_role(auth.uid(), 'user'::public.app_role));

-- admin_content: admins and students
DROP POLICY "Authenticated users can read content" ON public.admin_content;
CREATE POLICY "Admins and students can read content" ON public.admin_content
  FOR SELECT TO authenticated USING (
    public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'user'::public.app_role)
  );

-- ai_settings: admins only (the "Admins can select ai_settings" policy stays)
DROP POLICY "Anyone authenticated can read ai_settings" ON public.ai_settings;

-- turing_sessions: admins only
DROP POLICY "Authenticated can view sessions" ON public.turing_sessions;
CREATE POLICY "Admins can view sessions" ON public.turing_sessions
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));