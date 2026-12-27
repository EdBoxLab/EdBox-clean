CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS vector;

CREATE FUNCTION pg_temp.add_table(p_name TEXT, p_columns TEXT, p_owner TEXT DEFAULT NULL, p_command TEXT DEFAULT 'ALL')
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
  IF to_regclass('public.' || p_name) IS NOT NULL THEN
    RETURN;
  END IF;

  EXECUTE format('CREATE TABLE public.%I (%s)', p_name, p_columns);
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', p_name);

  IF p_owner IS NOT NULL THEN
    EXECUTE format('CREATE POLICY "Users can access their own rows" ON public.%I FOR %s TO authenticated USING (%I = auth.uid())',
      p_name, p_command, p_owner);
    EXECUTE format('CREATE INDEX ON public.%I (%I)', p_name, p_owner);
  END IF;
END;
$$;

CREATE FUNCTION pg_temp.add_policy(p_table TEXT, p_policy TEXT, p_rule TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = p_table AND policyname = p_policy) THEN
    EXECUTE format('CREATE POLICY %I ON public.%I %s', p_policy, p_table, p_rule);
  END IF;
END;
$$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS goal TEXT,
  ADD COLUMN IF NOT EXISTS last_activity_date TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS timezone TEXT,
  ADD COLUMN IF NOT EXISTS opt_out_emails BOOLEAN DEFAULT FALSE;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
SELECT pg_temp.add_policy('profiles', 'Users can access their own profile',
  'FOR ALL TO authenticated USING (id = auth.uid())');

ALTER TABLE public.skill_graphs
  ADD COLUMN IF NOT EXISTS metadata JSONB,
  ADD COLUMN IF NOT EXISTS context JSONB,
  ADD COLUMN IF NOT EXISTS total_skills INTEGER,
  ADD COLUMN IF NOT EXISTS estimated_hours TEXT,
  ADD COLUMN IF NOT EXISTS skill_paths JSONB,
  ADD COLUMN IF NOT EXISTS mini_projects JSONB,
  ADD COLUMN IF NOT EXISTS capstone_project JSONB;

ALTER TABLE public.challenge_attempts
  ADD COLUMN IF NOT EXISTS attempt_number INTEGER;

ALTER TABLE public.interactive_course_sessions
  ADD COLUMN IF NOT EXISTS retry_count INTEGER DEFAULT 0;

ALTER TABLE public.study_circles
  ADD COLUMN IF NOT EXISTS invite_code TEXT;

ALTER TABLE public.circle_members
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE;

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS shared_content JSONB,
  ADD COLUMN IF NOT EXISTS shared_content_ids UUID[],
  ADD COLUMN IF NOT EXISTS mentions JSONB;

SELECT pg_temp.add_table('admins', $$
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin', 'moderator')),
  permissions JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id', 'SELECT');

SELECT pg_temp.add_table('system_settings', $$
  key TEXT PRIMARY KEY,
  value JSONB,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);
SELECT pg_temp.add_policy('system_settings', 'Active admins can manage settings', $$
  FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid() AND is_active)
  )
$$);

DO $do$
BEGIN
  IF to_regclass('public.skill_configurations') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Admins can manage skill configurations" ON public.skill_configurations;
    CREATE POLICY "Admins can manage skill configurations" ON public.skill_configurations
      FOR ALL TO authenticated USING (
        EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid() AND is_active)
      );
  END IF;
END;
$do$;

SELECT pg_temp.add_table('user_subscriptions', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'active',
  billing_interval TEXT,
  paystack_customer_code TEXT,
  paystack_subscription_code TEXT,
  currency TEXT,
  amount NUMERIC,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id', 'SELECT');

SELECT pg_temp.add_table('user_usage', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  courses_created_month INTEGER NOT NULL DEFAULT 0,
  study_kits_created_week INTEGER NOT NULL DEFAULT 0,
  research_queries_week INTEGER NOT NULL DEFAULT 0,
  genie_messages_daily INTEGER NOT NULL DEFAULT 0,
  ad_credits INTEGER NOT NULL DEFAULT 0,
  last_reset_daily TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_reset_month TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id', 'SELECT');

SELECT pg_temp.add_table('user_preferences', $$
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  interests TEXT[] DEFAULT '{}',
  learning_style TEXT,
  onboarded BOOLEAN DEFAULT FALSE,
  tour_completed BOOLEAN DEFAULT FALSE,
  supademo_seen BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'id');

SELECT pg_temp.add_table('notes', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id');

SELECT pg_temp.add_table('study_kit_content', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  skill_graph_id UUID REFERENCES public.skill_graphs(id) ON DELETE SET NULL,
  skill_id TEXT,
  title TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_content TEXT,
  file_name TEXT,
  content_types TEXT[] NOT NULL,
  generated_content JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id');
ALTER TABLE public.study_kit_content
  ADD COLUMN IF NOT EXISTS skill_graph_id UUID REFERENCES public.skill_graphs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS skill_id TEXT,
  DROP CONSTRAINT IF EXISTS study_kit_content_source_type_check;
ALTER TABLE public.study_kit_content
  ADD CONSTRAINT study_kit_content_source_type_check CHECK (source_type IN ('text', 'file', 'skill')) NOT VALID;
SELECT pg_temp.add_policy('study_kit_content', 'Users can update their own study kit content',
  'FOR UPDATE TO authenticated USING (user_id = auth.uid())');

SELECT pg_temp.add_table('chat_conversations', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'New Chat',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id');

SELECT pg_temp.add_table('chat_messages', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS metadata JSONB;
SELECT pg_temp.add_policy('chat_messages', 'Users can access messages in their conversations', $$
  FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.chat_conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid())
  )
$$);

SELECT pg_temp.add_table('chat_summaries', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  summary_text TEXT NOT NULL,
  key_insights JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id');

SELECT pg_temp.add_table('direct_messages', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  shared_content JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);
ALTER TABLE public.direct_messages ADD COLUMN IF NOT EXISTS shared_content JSONB;
SELECT pg_temp.add_policy('direct_messages', 'Participants can read messages',
  'FOR SELECT TO authenticated USING (auth.uid() IN (sender_id, recipient_id))');
SELECT pg_temp.add_policy('direct_messages', 'Users can send messages',
  'FOR INSERT TO authenticated WITH CHECK (sender_id = auth.uid())');
SELECT pg_temp.add_policy('direct_messages', 'Recipients can mark messages read',
  'FOR UPDATE TO authenticated USING (recipient_id = auth.uid())');

SELECT pg_temp.add_table('shared_content', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type TEXT NOT NULL,
  content_id TEXT NOT NULL,
  shared_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  circle_id BIGINT REFERENCES public.study_circles(id) ON DELETE CASCADE,
  recipient_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);
SELECT pg_temp.add_policy('shared_content', 'Users can view content shared with them', $$
  FOR SELECT TO authenticated USING (
    auth.uid() IN (shared_by, recipient_user_id)
    OR EXISTS (SELECT 1 FROM public.circle_members m WHERE m.circle_id = shared_content.circle_id AND m.user_id = auth.uid())
  )
$$);
SELECT pg_temp.add_policy('shared_content', 'Users can share as themselves', $$
  FOR INSERT TO authenticated WITH CHECK (
    shared_by = auth.uid()
    AND (circle_id IS NULL
      OR EXISTS (SELECT 1 FROM public.circle_members m WHERE m.circle_id = shared_content.circle_id AND m.user_id = auth.uid()))
  )
$$);

SELECT pg_temp.add_table('personalized_courses', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  original_course_id UUID NOT NULL REFERENCES public.skill_graphs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shared_content_id UUID REFERENCES public.shared_content(id) ON DELETE SET NULL,
  personalized_data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (original_course_id, user_id)
$$, 'user_id', 'SELECT');

SELECT pg_temp.add_table('learner_states', $$
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  skill_graph_id TEXT NOT NULL DEFAULT 'default',
  skill_mastery JSONB NOT NULL DEFAULT '{}',
  current_skill TEXT,
  total_xp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  streak INTEGER NOT NULL DEFAULT 0,
  badges JSONB NOT NULL DEFAULT '[]',
  last_active TIMESTAMPTZ,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, skill_graph_id)
$$, 'user_id');

SELECT pg_temp.add_table('user_streaks', $$
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  last_activity_date DATE,
  streak_started_at DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id');

SELECT pg_temp.add_table('user_xp', $$
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  total_xp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id');

SELECT pg_temp.add_table('xp_transactions', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  action_type TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id');

SELECT pg_temp.add_table('user_competency', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  concept TEXT NOT NULL,
  confidence REAL NOT NULL DEFAULT 0,
  mastery_state JSONB NOT NULL DEFAULT '{}',
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, topic, concept)
$$, 'user_id');

SELECT pg_temp.add_table('challenges', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  skill_id TEXT NOT NULL,
  title TEXT,
  description TEXT,
  difficulty TEXT,
  content JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);
SELECT pg_temp.add_policy('challenges', 'Signed in users can read challenges',
  'FOR SELECT TO authenticated USING (TRUE)');

SELECT pg_temp.add_table('genie_knowledge_nodes', $$
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  course_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  content TEXT,
  level INTEGER NOT NULL DEFAULT 1,
  order_index INTEGER NOT NULL DEFAULT 0,
  prerequisite_ids JSONB NOT NULL DEFAULT '[]',
  learning_objectives JSONB NOT NULL DEFAULT '[]',
  passing_criteria JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);
SELECT pg_temp.add_policy('genie_knowledge_nodes', 'Signed in users can read knowledge nodes',
  'FOR SELECT TO authenticated USING (TRUE)');

SELECT pg_temp.add_table('genie_atomic_nodes', $$
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  course_id TEXT,
  skill_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  content TEXT,
  level INTEGER NOT NULL DEFAULT 1,
  order_index INTEGER NOT NULL DEFAULT 0,
  prerequisite_ids JSONB NOT NULL DEFAULT '[]',
  learning_objectives JSONB NOT NULL DEFAULT '[]',
  passing_criteria JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);
SELECT pg_temp.add_policy('genie_atomic_nodes', 'Signed in users can read atomic nodes',
  'FOR SELECT TO authenticated USING (TRUE)');

SELECT pg_temp.add_table('genie_user_mastery', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL,
  mastery_score REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'not_started',
  attempts_count INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TIMESTAMPTZ,
  UNIQUE (user_id, node_id)
$$, 'user_id', 'SELECT');

SELECT pg_temp.add_table('genie_node_embeddings', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  node_id TEXT NOT NULL UNIQUE,
  content TEXT NOT NULL,
  embedding vector(1024) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);

SELECT pg_temp.add_table('genie_decision_logs', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL,
  iteration_id TEXT,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  node_id TEXT,
  concept TEXT,
  action TEXT,
  thought_process TEXT,
  evaluation_score REAL,
  feedback TEXT,
  remediation_node_id TEXT,
  mastery_status TEXT,
  mastery_score REAL,
  conversation_history_length INTEGER,
  context_sources_count INTEGER,
  input_message TEXT,
  full_decision JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);

SELECT pg_temp.add_table('feed_items_history', $$
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  topic TEXT,
  title TEXT,
  content JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);
SELECT pg_temp.add_policy('feed_items_history', 'Signed in users can read feed history',
  'FOR SELECT TO authenticated USING (TRUE)');
SELECT pg_temp.add_policy('feed_items_history', 'Signed in users can add feed history',
  'FOR INSERT TO authenticated WITH CHECK (TRUE)');

SELECT pg_temp.add_table('pulse_widget_bank', $$
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  widget_type TEXT NOT NULL,
  widget_title TEXT,
  widget_data JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id');

SELECT pg_temp.add_table('skill_session_progress', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  skill_id TEXT NOT NULL,
  graph_id TEXT NOT NULL,
  curriculum JSONB,
  current_stage TEXT,
  topics_covered TEXT[] NOT NULL DEFAULT '{}',
  mastery_signals JSONB NOT NULL DEFAULT '{}',
  conversation_summary TEXT,
  status TEXT NOT NULL DEFAULT 'in_progress',
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, skill_id, graph_id)
$$, 'user_id');

SELECT pg_temp.add_table('pulse_session_events', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  skill_id TEXT,
  graph_id TEXT,
  event_type TEXT NOT NULL,
  event_data JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$, 'user_id');

SELECT pg_temp.add_table('ai_response_cache', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_type TEXT NOT NULL,
  request_hash TEXT NOT NULL UNIQUE,
  request_data JSONB NOT NULL,
  response_data JSONB NOT NULL,
  category TEXT,
  accessed_count INTEGER NOT NULL DEFAULT 1,
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);

SELECT pg_temp.add_table('error_logs', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  error_message TEXT,
  stack_trace TEXT,
  user_id UUID,
  path TEXT,
  user_agent TEXT
$$);
SELECT pg_temp.add_policy('error_logs', 'Anyone can report an error',
  'FOR INSERT WITH CHECK (user_id IS NULL OR user_id = auth.uid())');

SELECT pg_temp.add_table('waitlist', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);

SELECT pg_temp.add_table('beta_signups', $$
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
$$);

DO $do$
BEGIN
  IF to_regclass('public.profiles_with_streaks') IS NULL THEN
    CREATE VIEW public.profiles_with_streaks WITH (security_invoker = TRUE) AS
      SELECT p.id, p.email, p.full_name, p.timezone, COALESCE(p.opt_out_emails, FALSE) AS opt_out_emails,
             s.current_streak, s.longest_streak, s.last_activity_date
      FROM public.profiles p
      JOIN public.user_streaks s ON s.user_id = p.id;
    REVOKE ALL ON public.profiles_with_streaks FROM PUBLIC, anon, authenticated;
    GRANT SELECT ON public.profiles_with_streaks TO service_role;
  END IF;

  IF to_regproc('public.generate_invite_code') IS NULL THEN
    CREATE FUNCTION public.generate_invite_code() RETURNS TEXT
    LANGUAGE sql VOLATILE SET search_path = ''
    AS $$ SELECT upper(substr(replace(gen_random_uuid()::TEXT, '-', ''), 1, 10)) $$;
  END IF;

  IF to_regproc('public.join_circle_by_invite') IS NULL THEN
    CREATE FUNCTION public.join_circle_by_invite(invite TEXT) RETURNS JSONB
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
    AS $$
    DECLARE
      target BIGINT;
    BEGIN
      IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized';
      END IF;

      SELECT id INTO target FROM public.study_circles WHERE invite_code = invite;
      IF target IS NULL THEN
        RAISE EXCEPTION 'Invalid invite code';
      END IF;

      INSERT INTO public.circle_members (circle_id, user_id) VALUES (target, auth.uid()) ON CONFLICT DO NOTHING;
      RETURN jsonb_build_object('circle_id', target);
    END;
    $$;
  END IF;

  IF to_regproc('public.increment_user_xp') IS NULL THEN
    CREATE FUNCTION public.increment_user_xp(p_user_id UUID, p_graph_id TEXT, p_xp_delta INTEGER) RETURNS VOID
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
    AS $$
    BEGIN
      IF p_user_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Unauthorized';
      END IF;

      INSERT INTO public.learner_states AS s (id, user_id, skill_graph_id, total_xp, last_active)
      VALUES (p_user_id || '_' || p_graph_id, p_user_id, p_graph_id, LEAST(GREATEST(p_xp_delta, 0), 200), NOW())
      ON CONFLICT (user_id, skill_graph_id) DO UPDATE
      SET total_xp = s.total_xp + EXCLUDED.total_xp,
          level = (s.total_xp + EXCLUDED.total_xp) / 100 + 1,
          last_active = NOW(),
          updated_at = NOW();
    END;
    $$;
  END IF;

  IF to_regproc('public.match_node_embeddings') IS NULL THEN
    CREATE FUNCTION public.match_node_embeddings(query_embedding vector, match_threshold FLOAT, match_count INTEGER)
    RETURNS TABLE (id UUID, node_id TEXT, content TEXT, similarity FLOAT)
    LANGUAGE sql STABLE
    AS $$
      SELECT e.id, e.node_id, e.content, 1 - (e.embedding <=> query_embedding)
      FROM public.genie_node_embeddings e
      WHERE 1 - (e.embedding <=> query_embedding) > match_threshold
      ORDER BY e.embedding <=> query_embedding
      LIMIT match_count
    $$;
  END IF;

  IF to_regproc('public.find_similar_course_cache') IS NULL THEN
    CREATE FUNCTION public.find_similar_course_cache(p_goal TEXT, p_context TEXT, p_similarity_threshold FLOAT)
    RETURNS TABLE (id UUID, response_data JSONB, category TEXT, accessed_count INTEGER, similarity FLOAT)
    LANGUAGE sql STABLE
    AS $$
      SELECT c.id, c.response_data, c.category, c.accessed_count, similarity(c.request_data->>'goal', p_goal)::FLOAT AS score
      FROM public.ai_response_cache c
      WHERE c.request_type = 'course_generation'
        AND COALESCE(c.request_data->>'context', 'college') = p_context
        AND similarity(c.request_data->>'goal', p_goal) >= p_similarity_threshold
      ORDER BY score DESC
      LIMIT 1
    $$;
  END IF;
END;
$do$;
