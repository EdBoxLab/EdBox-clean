ALTER TABLE public.user_subscriptions
  ADD COLUMN IF NOT EXISTS billing_interval TEXT,
  ADD COLUMN IF NOT EXISTS paystack_customer_code TEXT,
  ADD COLUMN IF NOT EXISTS paystack_subscription_code TEXT,
  ADD COLUMN IF NOT EXISTS currency TEXT,
  ADD COLUMN IF NOT EXISTS amount NUMERIC;

UPDATE public.user_subscriptions
SET billing_interval = CASE WHEN plan_id = 'premium_yearly' THEN 'year' ELSE 'month' END,
    plan_id = 'premium'
WHERE plan_id IN ('premium_monthly', 'premium_yearly');

CREATE INDEX IF NOT EXISTS user_subscriptions_paystack_customer_idx
  ON public.user_subscriptions (paystack_customer_code);

ALTER TABLE public.user_usage
  ADD COLUMN IF NOT EXISTS genie_messages_daily INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_reset_daily TIMESTAMPTZ DEFAULT NOW();

CREATE OR REPLACE FUNCTION public.consume_usage(p_user_id UUID, p_type TEXT, p_limit INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  used INTEGER;
BEGIN
  INSERT INTO public.user_usage (user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.user_usage
  SET courses_created_month = 0, study_kits_created_week = 0, last_reset_month = NOW()
  WHERE user_id = p_user_id
    AND (last_reset_month IS NULL OR date_trunc('month', last_reset_month) < date_trunc('month', NOW()));

  UPDATE public.user_usage
  SET genie_messages_daily = 0, last_reset_daily = NOW()
  WHERE user_id = p_user_id
    AND (last_reset_daily IS NULL OR date_trunc('day', last_reset_daily) < date_trunc('day', NOW()));

  CASE p_type
    WHEN 'course' THEN
      UPDATE public.user_usage SET courses_created_month = COALESCE(courses_created_month, 0) + 1, updated_at = NOW()
      WHERE user_id = p_user_id AND COALESCE(courses_created_month, 0) < p_limit
      RETURNING courses_created_month INTO used;
    WHEN 'study_kit' THEN
      UPDATE public.user_usage SET study_kits_created_week = COALESCE(study_kits_created_week, 0) + 1, updated_at = NOW()
      WHERE user_id = p_user_id AND COALESCE(study_kits_created_week, 0) < p_limit
      RETURNING study_kits_created_week INTO used;
    WHEN 'genie_message' THEN
      UPDATE public.user_usage SET genie_messages_daily = COALESCE(genie_messages_daily, 0) + 1, updated_at = NOW()
      WHERE user_id = p_user_id AND COALESCE(genie_messages_daily, 0) < p_limit
      RETURNING genie_messages_daily INTO used;
    ELSE
      RAISE EXCEPTION 'Unknown usage type: %', p_type;
  END CASE;

  RETURN used IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_usage(UUID, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_usage(UUID, TEXT, INTEGER) TO service_role;

DO $$
DECLARE
  target REGPROCEDURE;
BEGIN
  FOR target IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('increment_usage', 'consume_ad_credit')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', target);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', target);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.protect_profile_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') OR public.is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.role := 'user';
  ELSIF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Only admins can change roles';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_role ON public.profiles;
CREATE TRIGGER protect_profile_role
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role();

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles" ON public.profiles
  FOR SELECT USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can update user roles" ON public.profiles;
CREATE POLICY "Admins can update user roles" ON public.profiles
  FOR UPDATE USING (public.is_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.is_circle_member(p_circle_id BIGINT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.circle_members
    WHERE circle_id = p_circle_id AND user_id = auth.uid()
  );
$$;

ALTER TABLE public.circle_members ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE;

DROP POLICY IF EXISTS "Allow members to view other members" ON public.circle_members;
CREATE POLICY "Allow members to view other members" ON public.circle_members
  FOR SELECT TO authenticated USING (public.is_circle_member(circle_id));

DROP POLICY IF EXISTS "Allow authenticated users to join circles" ON public.circle_members;
CREATE POLICY "Allow authenticated users to join circles" ON public.circle_members
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND COALESCE(is_admin, FALSE) = FALSE);

DROP POLICY IF EXISTS "Allow authenticated users to create circles" ON public.study_circles;
CREATE POLICY "Allow authenticated users to create circles" ON public.study_circles
  FOR INSERT TO authenticated WITH CHECK (creator_id = auth.uid());

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members can read circle messages" ON public.messages;
CREATE POLICY "Members can read circle messages" ON public.messages
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_circle_member(circle_id));

DROP POLICY IF EXISTS "Users can view all share events" ON public.share_events;
DROP POLICY IF EXISTS "Public read access for share counts" ON public.share_events;
DROP POLICY IF EXISTS "Anyone can insert share events" ON public.share_events;
DROP POLICY IF EXISTS "Users can insert their own share events" ON public.share_events;
CREATE POLICY "Users can insert their own share events" ON public.share_events
  FOR INSERT WITH CHECK (user_id IS NULL OR user_id = auth.uid());
DROP POLICY IF EXISTS "Users can view their own share events" ON public.share_events;
CREATE POLICY "Users can view their own share events" ON public.share_events
  FOR SELECT USING (user_id = auth.uid());
