CREATE TABLE IF NOT EXISTS public.genie_chats (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  messages JSONB NOT NULL DEFAULT '[]',
  boards JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS genie_chats_user_updated_idx ON public.genie_chats (user_id, updated_at DESC);

ALTER TABLE public.genie_chats ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Learners manage their own chats" ON public.genie_chats;
CREATE POLICY "Learners manage their own chats" ON public.genie_chats
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

REVOKE ALL ON public.genie_chats FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.genie_chats TO authenticated;
GRANT ALL ON public.genie_chats TO service_role;
