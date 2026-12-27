CREATE TABLE IF NOT EXISTS public.lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  content JSONB NOT NULL,
  way TEXT NOT NULL DEFAULT 'show' CHECK (way IN ('show', 'tell', 'try')),
  step INTEGER NOT NULL DEFAULT 0 CHECK (step >= 0),
  simplified INTEGER NOT NULL DEFAULT 0 CHECK (simplified >= 0),
  finished_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS lessons_user_created_idx ON public.lessons (user_id, created_at DESC);

ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Learners manage their own lessons" ON public.lessons;
CREATE POLICY "Learners manage their own lessons" ON public.lessons
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

REVOKE ALL ON public.lessons FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lessons TO authenticated;
GRANT ALL ON public.lessons TO service_role;
