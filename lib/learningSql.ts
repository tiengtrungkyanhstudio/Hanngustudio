export const FLASHCARDS_SETUP_SQL = `CREATE TABLE IF NOT EXISTS public.flashcards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hanzi text NOT NULL,
  pinyin text NOT NULL DEFAULT '',
  han_viet text NOT NULL DEFAULT '',
  meaning text NOT NULL,
  example_sentence text NOT NULL DEFAULT '',
  example_pinyin text NOT NULL DEFAULT '',
  example_meaning text NOT NULL DEFAULT '',
  hsk_level int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read flashcards" ON public.flashcards;
CREATE POLICY "Public can read flashcards"
  ON public.flashcards FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage flashcards" ON public.flashcards;
CREATE POLICY "Admins can manage flashcards"
  ON public.flashcards FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );`;

export const HSK_QUESTIONS_SETUP_SQL = `CREATE TABLE IF NOT EXISTS public.hsk_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hsk_level int NOT NULL DEFAULT 1,
  question_type text NOT NULL DEFAULT 'vocab',
  question_text text NOT NULL,
  audio_text text,
  options jsonb NOT NULL,
  correct_answer text NOT NULL,
  explanation text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hsk_questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read hsk_questions" ON public.hsk_questions;
CREATE POLICY "Public can read hsk_questions"
  ON public.hsk_questions FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage hsk_questions" ON public.hsk_questions;
CREATE POLICY "Admins can manage hsk_questions"
  ON public.hsk_questions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );`;

export const YOUTUBE_LESSONS_SETUP_SQL = `CREATE TABLE IF NOT EXISTS public.youtube_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  youtube_url text NOT NULL,
  hsk_level int NOT NULL DEFAULT 1,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.youtube_lessons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read youtube_lessons" ON public.youtube_lessons;
CREATE POLICY "Public can read youtube_lessons"
  ON public.youtube_lessons FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage youtube_lessons" ON public.youtube_lessons;
CREATE POLICY "Admins can manage youtube_lessons"
  ON public.youtube_lessons FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );`;

export const STUDY_MATERIALS_SETUP_SQL = `CREATE TABLE IF NOT EXISTS public.study_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Giáo trình PDF',
  file_format text NOT NULL DEFAULT 'pdf',
  hsk_level int NOT NULL DEFAULT 1,
  file_url text NOT NULL,
  require_login boolean NOT NULL DEFAULT false,
  download_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.study_materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read study_materials" ON public.study_materials;
CREATE POLICY "Public can read study_materials"
  ON public.study_materials FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage study_materials" ON public.study_materials;
CREATE POLICY "Admins can manage study_materials"
  ON public.study_materials FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

CREATE OR REPLACE FUNCTION public.increment_material_download(material_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.study_materials
  SET download_count = COALESCE(download_count, 0) + 1
  WHERE id = material_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_material_download(uuid) TO anon, authenticated;`;

export const PRACTICAL_DIALOGUES_SETUP_SQL = `CREATE TABLE IF NOT EXISTS public.practical_dialogues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text NOT NULL,
  hanzi text NOT NULL,
  pinyin text NOT NULL DEFAULT '',
  han_viet text NOT NULL DEFAULT '',
  meaning text NOT NULL,
  context_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.practical_dialogues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read practical_dialogues" ON public.practical_dialogues;
CREATE POLICY "Public can read practical_dialogues"
  ON public.practical_dialogues FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage practical_dialogues" ON public.practical_dialogues;
CREATE POLICY "Admins can manage practical_dialogues"
  ON public.practical_dialogues FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );`;
