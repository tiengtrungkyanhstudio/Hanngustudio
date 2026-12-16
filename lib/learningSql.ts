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

export const DIGITAL_COMMERCE_SETUP_SQL = `-- 1. Bảng gói tài liệu số trả phí (digital_products)
CREATE TABLE IF NOT EXISTS public.digital_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  price_vnd int NOT NULL DEFAULT 149000,
  original_price_vnd int NOT NULL DEFAULT 299000,
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  pdf_storage_path text NOT NULL DEFAULT 'hsk1-cam-nang-30.pdf',
  practice_route text NOT NULL DEFAULT '/tai-lieu/luyen-tap-hsk1',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.digital_products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read digital_products" ON public.digital_products;
CREATE POLICY "Public can read digital_products"
  ON public.digital_products FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage digital_products" ON public.digital_products;
CREATE POLICY "Admins can manage digital_products"
  ON public.digital_products FOR ALL
  USING (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- Seed gói sản phẩm chuẩn HSK 1 (3.0) mặc định
INSERT INTO public.digital_products (
  slug,
  title,
  subtitle,
  description,
  price_vnd,
  original_price_vnd,
  features,
  pdf_storage_path,
  practice_route,
  is_active
) VALUES (
  'tron-bo-hsk1-chuan-30',
  'Trọn Bộ HSK 1 (Chuẩn HSK 3.0): Cẩm Nang PDF & Phòng Luyện Tập Thực Chiến',
  'Lộ trình 300 từ vựng HSK 1 (3.0) · 4 Chuyên đề tương tác & Đề thi thử có giải thích chi tiết',
  'Bộ học liệu số độc quyền được biên soạn theo chuẩn khung năng lực HSK 3.0 mới nhất: kết hợp Cẩm nang PDF trình bày khoa học (tải bảo mật) và Phòng Luyện Tập Tương Tác 4 chuyên đề tích hợp giọng đọc Neural Nam/Nữ Bắc Kinh.',
  149000,
  299000,
  '[
    "Cẩm nang PDF 300 từ vựng HSK 1 (chuẩn 3.0) kèm Pinyin, Hán-Việt, quy tắc biến điệu & 25 cấu trúc ngữ pháp cốt lõi",
    "Mở khóa vĩnh viễn Phòng Luyện Tập Thực Chiến 4 chuyên đề chuyên sâu ngay trên web",
    "Luyện Nghe hiểu tích hợp giọng đọc chuẩn Bắc Kinh Nam/Nữ ở hai tốc độ 0.75x và 1.0x",
    "Ghép từ thành câu tương tác, bộ đề thi thử tính giờ, chấm điểm tự động và đồng bộ lịch sử học tập"
  ]'::jsonb,
  'hsk1-cam-nang-30.pdf',
  '/tai-lieu/luyen-tap-hsk1',
  true
)
ON CONFLICT (slug) DO NOTHING;

-- 2. Bảng đơn hàng thanh toán VietQR (orders)
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code bigint UNIQUE NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email text NOT NULL DEFAULT '',
  product_id text NOT NULL,
  product_slug text NOT NULL DEFAULT 'tron-bo-hsk1-chuan-30',
  product_title text NOT NULL DEFAULT '',
  amount_vnd int NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  payment_provider text NOT NULL DEFAULT 'payos',
  payment_reference text,
  qr_code text,
  checkout_url text,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_user_product ON public.orders (user_id, product_slug, status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own orders" ON public.orders;
CREATE POLICY "Users can view own orders"
  ON public.orders FOR SELECT
  USING (
    auth.uid() = user_id
    OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  );

DROP POLICY IF EXISTS "Users can create own pending orders" ON public.orders;
CREATE POLICY "Users can create own pending orders"
  ON public.orders FOR INSERT
  WITH CHECK (auth.uid() = user_id AND status = 'pending');

DROP POLICY IF EXISTS "Admins can update orders" ON public.orders;
CREATE POLICY "Admins can update orders"
  ON public.orders FOR UPDATE
  USING (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  );

-- 3. Private Storage Bucket 'premium-materials' (bắt buộc Signed URL 60s)
INSERT INTO storage.buckets (id, name, public)
VALUES ('premium-materials', 'premium-materials', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Admins manage premium-materials" ON storage.objects;
CREATE POLICY "Admins manage premium-materials"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'premium-materials'
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  )
  WITH CHECK (
    bucket_id = 'premium-materials'
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  );

-- 4. Bảng quản lý tối đa 5 thiết bị / tài khoản (user_devices)
CREATE TABLE IF NOT EXISTS public.user_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email text NOT NULL DEFAULT '',
  device_id text NOT NULL,
  device_name text NOT NULL DEFAULT 'Trình duyệt Web',
  last_active timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, device_id)
);

CREATE INDEX IF NOT EXISTS idx_user_devices_user_active ON public.user_devices (user_id, last_active DESC);

ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users and Admins can view user_devices" ON public.user_devices;
CREATE POLICY "Users and Admins can view user_devices"
  ON public.user_devices FOR SELECT
  USING (
    auth.uid() = user_id
    OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  );

DROP POLICY IF EXISTS "Users can manage own devices or Admin" ON public.user_devices;
CREATE POLICY "Users can manage own devices or Admin"
  ON public.user_devices FOR ALL
  USING (
    auth.uid() = user_id
    OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  )
  WITH CHECK (
    auth.uid() = user_id
    OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  );

-- 5. Nhật ký gỡ thiết bị chống xoay vòng (tối đa 2 lần / 30 ngày)
CREATE TABLE IF NOT EXISTS public.device_removal_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  removed_device_id text NOT NULL,
  removed_device_name text NOT NULL DEFAULT '',
  removed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_device_removal_logs_user_date ON public.device_removal_logs (user_id, removed_at DESC);

ALTER TABLE public.device_removal_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users and Admins can view device_removal_logs" ON public.device_removal_logs;
CREATE POLICY "Users and Admins can view device_removal_logs"
  ON public.device_removal_logs FOR SELECT
  USING (
    auth.uid() = user_id
    OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  );

DROP POLICY IF EXISTS "Users can insert own removal logs or Admin" ON public.device_removal_logs;
CREATE POLICY "Users can insert own removal logs or Admin"
  ON public.device_removal_logs FOR ALL
  USING (
    auth.uid() = user_id
    OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  )
  WITH CHECK (
    auth.uid() = user_id
    OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  );

-- 6. Bảng mã kích hoạt & mã học nhóm (activation_codes)
CREATE TABLE IF NOT EXISTS public.activation_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  product_slug text NOT NULL DEFAULT 'tron-bo-hsk1-chuan-30',
  max_uses int NOT NULL DEFAULT 1 CHECK (max_uses >= 1),
  used_count int NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  note text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activation_codes_code ON public.activation_codes (upper(code));

ALTER TABLE public.activation_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage activation_codes" ON public.activation_codes;
CREATE POLICY "Admins can manage activation_codes"
  ON public.activation_codes FOR ALL
  USING (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- 7. Bảng lịch sử kích hoạt mã (code_redemptions)
CREATE TABLE IF NOT EXISTS public.code_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id uuid NOT NULL REFERENCES public.activation_codes(id) ON DELETE CASCADE,
  code_text text NOT NULL DEFAULT '',
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email text NOT NULL DEFAULT '',
  product_slug text NOT NULL DEFAULT 'tron-bo-hsk1-chuan-30',
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (code_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_code_redemptions_user_slug ON public.code_redemptions (user_id, product_slug);
CREATE INDEX IF NOT EXISTS idx_code_redemptions_code_id ON public.code_redemptions (code_id, redeemed_at DESC);

ALTER TABLE public.code_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users and Admins can view code_redemptions" ON public.code_redemptions;
CREATE POLICY "Users and Admins can view code_redemptions"
  ON public.code_redemptions FOR SELECT
  USING (
    auth.uid() = user_id
    OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can manage code_redemptions" ON public.code_redemptions;
CREATE POLICY "Admins can manage code_redemptions"
  ON public.code_redemptions FOR ALL
  USING (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- 8. Hàm RPC kích hoạt mã bảo mật (chống trùng & khóa dòng an toàn)
CREATE OR REPLACE FUNCTION public.redeem_activation_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_user_email text;
  v_clean_code text;
  v_rec public.activation_codes%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Vui lòng đăng nhập tài khoản trước khi nhập mã kích hoạt.'
    );
  END IF;

  v_clean_code := upper(trim(coalesce(p_code, '')));
  IF v_clean_code = '' THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Vui lòng nhập mã kích hoạt hoặc mã học nhóm.'
    );
  END IF;

  SELECT *
  INTO v_rec
  FROM public.activation_codes
  WHERE upper(trim(code)) = v_clean_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Mã kích hoạt không tồn tại. Vui lòng kiểm tra lại từng ký tự.'
    );
  END IF;

  IF NOT v_rec.is_active THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Mã kích hoạt này hiện đang tạm khóa.'
    );
  END IF;

  IF v_rec.expires_at IS NOT NULL AND v_rec.expires_at <= now() THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Mã kích hoạt này đã hết hạn sử dụng.'
    );
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.code_redemptions
    WHERE code_id = v_rec.id AND user_id = v_user_id
  ) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Bạn đã kích hoạt mã này trước đó rồi.'
    );
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.orders
    WHERE user_id = v_user_id AND product_slug = v_rec.product_slug AND status = 'paid'
  ) OR EXISTS (
    SELECT 1 FROM public.code_redemptions
    WHERE user_id = v_user_id AND product_slug = v_rec.product_slug
  ) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Tài khoản của bạn đã sở hữu trọn bộ gói tài liệu này rồi.'
    );
  END IF;

  IF v_rec.used_count >= v_rec.max_uses THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', format('Mã kích hoạt này đã hết lượt sử dụng (%s/%s lượt).', v_rec.used_count, v_rec.max_uses)
    );
  END IF;

  v_user_email := lower(coalesce(auth.jwt() ->> 'email', ''));

  INSERT INTO public.code_redemptions (
    code_id,
    code_text,
    user_id,
    user_email,
    product_slug
  ) VALUES (
    v_rec.id,
    v_rec.code,
    v_user_id,
    v_user_email,
    v_rec.product_slug
  );

  UPDATE public.activation_codes
  SET used_count = used_count + 1,
      updated_at = now()
  WHERE id = v_rec.id;

  RETURN jsonb_build_object(
    'ok', true,
    'code', v_rec.code,
    'product_slug', v_rec.product_slug,
    'message', 'Chúc mừng! Kích hoạt thành công Trọn Bộ HSK 1 (Chuẩn HSK 3.0). Đã mở khóa tải PDF và Phòng Luyện Tập ngay lập tức.'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.redeem_activation_code(text) TO authenticated, anon;`;

export const VIP_THEMES_AND_ANALYTICS_SQL = `-- 1. Bảng Hình Nền Độc Quyền (VIP Themes) do Admin quản lý
CREATE TABLE IF NOT EXISTS public.vip_backgrounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  image_url text NOT NULL,
  storage_path text NOT NULL DEFAULT '',
  text_contrast text NOT NULL DEFAULT 'light' CHECK (text_contrast IN ('light', 'dark')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vip_backgrounds_active_created
  ON public.vip_backgrounds (is_active, created_at DESC);

ALTER TABLE public.vip_backgrounds ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read active vip_backgrounds" ON public.vip_backgrounds;
CREATE POLICY "Public can read active vip_backgrounds"
  ON public.vip_backgrounds FOR SELECT
  USING (
    is_active = true
    OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can manage vip_backgrounds" ON public.vip_backgrounds;
CREATE POLICY "Admins can manage vip_backgrounds"
  ON public.vip_backgrounds FOR ALL
  USING (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- 2. Public Storage Bucket 'site-backgrounds' cho Hình Nền VIP
INSERT INTO storage.buckets (id, name, public)
VALUES ('site-backgrounds', 'site-backgrounds', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public can view site-backgrounds" ON storage.objects;
CREATE POLICY "Public can view site-backgrounds"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'site-backgrounds');

DROP POLICY IF EXISTS "Admins manage site-backgrounds" ON storage.objects;
CREATE POLICY "Admins manage site-backgrounds"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'site-backgrounds'
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  )
  WITH CHECK (
    bucket_id = 'site-backgrounds'
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  );

-- 3. Bảng Lộ Trình Cá Nhân Hóa & Sổ Tay Lỗi Sai HSK 1 (3.0)
CREATE TABLE IF NOT EXISTS public.user_learning_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  skill_stats jsonb NOT NULL DEFAULT '{
    "vocab-pinyin": {"correct": 0, "total": 0},
    "listening": {"correct": 0, "total": 0},
    "grammar-builder": {"correct": 0, "total": 0},
    "mock-exams": {"correct": 0, "total": 0}
  }'::jsonb,
  wrong_question_ids text[] NOT NULL DEFAULT '{}'::text[],
  last_ai_feedback text NOT NULL DEFAULT '',
  last_ai_feedback_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_learning_analytics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own learning analytics" ON public.user_learning_analytics;
CREATE POLICY "Users can view own learning analytics"
  ON public.user_learning_analytics FOR SELECT
  USING (
    auth.uid() = user_id
    OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  );

DROP POLICY IF EXISTS "Users can insert own learning analytics" ON public.user_learning_analytics;
CREATE POLICY "Users can insert own learning analytics"
  ON public.user_learning_analytics FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own learning analytics" ON public.user_learning_analytics;
CREATE POLICY "Users can update own learning analytics"
  ON public.user_learning_analytics FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);`;

export const ADMIN_VIP_ACCESS_SQL = `-- Quản lý Cấp quyền VIP & Tài khoản Test cho Admin (truongduckyanh@gmail.com)

-- 1. Cấp VIP nhanh theo Email (hỗ trợ cả ghi chú test)
CREATE OR REPLACE FUNCTION public.admin_grant_vip_by_email(
  p_email text,
  p_note text DEFAULT 'Admin cấp trực tiếp'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_caller_email text;
  v_clean_email text;
  v_clean_note text;
  v_user_id uuid;
  v_user_email text;
  v_existing_order_id uuid;
  v_new_order_code bigint;
BEGIN
  v_caller_email := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  IF v_caller_email <> 'truongduckyanh@gmail.com' THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Chỉ tài khoản Admin chính thức mới có quyền cấp VIP.'
    );
  END IF;

  v_clean_email := lower(trim(coalesce(p_email, '')));
  IF v_clean_email = '' THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Vui lòng nhập email tài khoản cần cấp quyền VIP.'
    );
  END IF;

  v_clean_note := coalesce(nullif(trim(coalesce(p_note, '')), ''), 'Admin cấp trực tiếp');

  SELECT id, lower(email)
  INTO v_user_id, v_user_email
  FROM auth.users
  WHERE lower(email) = v_clean_email
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', format('Không tìm thấy tài khoản "%s". Hãy đăng nhập tài khoản đó 1 lần trước khi cấp VIP.', v_clean_email)
    );
  END IF;

  SELECT id
  INTO v_existing_order_id
  FROM public.orders
  WHERE user_id = v_user_id
    AND product_slug = 'tron-bo-hsk1-chuan-30'
    AND status = 'paid'
  ORDER BY paid_at DESC NULLS LAST
  LIMIT 1;

  IF v_existing_order_id IS NOT NULL THEN
    UPDATE public.orders
    SET payment_reference = v_clean_note
    WHERE id = v_existing_order_id
      AND payment_provider = 'admin_grant';

    RETURN jsonb_build_object(
      'ok', true,
      'user_id', v_user_id,
      'email', v_user_email,
      'message', format('Tài khoản %s đang có quyền VIP (đã cập nhật ghi chú).', v_user_email)
    );
  END IF;

  LOOP
    v_new_order_code := floor(100000000 + random() * 899999999)::bigint;
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.orders WHERE order_code = v_new_order_code
    );
  END LOOP;

  INSERT INTO public.orders (
    order_code,
    user_id,
    user_email,
    product_id,
    product_slug,
    product_title,
    amount_vnd,
    status,
    payment_provider,
    payment_reference,
    paid_at
  ) VALUES (
    v_new_order_code,
    v_user_id,
    v_user_email,
    'tron-bo-hsk1-chuan-30',
    'tron-bo-hsk1-chuan-30',
    'Trọn Bộ HSK 1 (Chuẩn HSK 3.0)',
    0,
    'paid',
    'admin_grant',
    v_clean_note,
    now()
  );

  RETURN jsonb_build_object(
    'ok', true,
    'user_id', v_user_id,
    'email', v_user_email,
    'message', format('Đã cấp VIP thành công cho %s (%s).', v_user_email, v_clean_note)
  );
END;
$$;

-- 2. Thu hồi quyền VIP về tài khoản Miễn phí (phục vụ kiểm thử & quản lý)
CREATE OR REPLACE FUNCTION public.admin_revoke_vip(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_caller_email text;
  v_target_email text;
BEGIN
  v_caller_email := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  IF v_caller_email <> 'truongduckyanh@gmail.com' THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Chỉ tài khoản Admin chính thức mới có quyền thu hồi VIP.'
    );
  END IF;

  SELECT lower(email)
  INTO v_target_email
  FROM auth.users
  WHERE id = p_user_id
  LIMIT 1;

  IF v_target_email IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Không tìm thấy tài khoản cần thu hồi.'
    );
  END IF;

  IF v_target_email = 'truongduckyanh@gmail.com' THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Không thể thu hồi quyền VIP của tài khoản Admin chính.'
    );
  END IF;

  UPDATE public.orders
  SET status = 'revoked'
  WHERE user_id = p_user_id
    AND product_slug = 'tron-bo-hsk1-chuan-30'
    AND status = 'paid';

  DELETE FROM public.code_redemptions
  WHERE user_id = p_user_id
    AND product_slug = 'tron-bo-hsk1-chuan-30';

  RETURN jsonb_build_object(
    'ok', true,
    'user_id', p_user_id,
    'email', v_target_email,
    'message', format('Đã thu hồi quyền VIP của %s — chuyển về Tài khoản Miễn phí.', v_target_email)
  );
END;
$$;

-- 3. Lấy danh sách toàn bộ tài khoản và trạng thái VIP hiện tại
CREATE OR REPLACE FUNCTION public.admin_get_all_users_status()
RETURNS TABLE (
  user_id uuid,
  email text,
  created_at timestamptz,
  is_vip boolean,
  vip_source text,
  vip_note text,
  granted_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_caller_email text;
BEGIN
  v_caller_email := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  IF v_caller_email <> 'truongduckyanh@gmail.com' THEN
    RAISE EXCEPTION 'Chỉ tài khoản Admin chính thức mới có quyền xem danh sách thành viên.';
  END IF;

  RETURN QUERY
  SELECT
    u.id AS user_id,
    coalesce(u.email, '')::text AS email,
    u.created_at AS created_at,
    (
      lower(coalesce(u.email, '')) = 'truongduckyanh@gmail.com'
      OR ord.id IS NOT NULL
      OR cr.id IS NOT NULL
    ) AS is_vip,
    CASE
      WHEN lower(coalesce(u.email, '')) = 'truongduckyanh@gmail.com' THEN 'Admin'
      WHEN ord.id IS NOT NULL AND ord.payment_provider = 'admin_grant' THEN 'Admin cấp'
      WHEN ord.id IS NOT NULL THEN 'Thanh toán'
      WHEN cr.id IS NOT NULL THEN 'Mã nhóm'
      ELSE 'Miễn phí'
    END AS vip_source,
    CASE
      WHEN lower(coalesce(u.email, '')) = 'truongduckyanh@gmail.com' THEN 'Quản trị viên toàn quyền'
      WHEN ord.id IS NOT NULL THEN coalesce(ord.payment_reference, '')
      WHEN cr.id IS NOT NULL THEN concat('Mã: ', coalesce(cr.code_text, ''))
      ELSE ''
    END AS vip_note,
    coalesce(ord.paid_at, cr.redeemed_at) AS granted_at
  FROM auth.users u
  LEFT JOIN LATERAL (
    SELECT o.id, o.payment_provider, o.payment_reference, o.paid_at
    FROM public.orders o
    WHERE o.user_id = u.id
      AND o.product_slug = 'tron-bo-hsk1-chuan-30'
      AND o.status = 'paid'
    ORDER BY o.paid_at DESC NULLS LAST, o.created_at DESC
    LIMIT 1
  ) ord ON true
  LEFT JOIN LATERAL (
    SELECT r.id, r.code_text, r.redeemed_at
    FROM public.code_redemptions r
    WHERE r.user_id = u.id
      AND r.product_slug = 'tron-bo-hsk1-chuan-30'
    ORDER BY r.redeemed_at DESC
    LIMIT 1
  ) cr ON true
  ORDER BY
    (
      lower(coalesce(u.email, '')) = 'truongduckyanh@gmail.com'
      OR ord.id IS NOT NULL
      OR cr.id IS NOT NULL
    ) DESC,
    u.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_grant_vip_by_email(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_revoke_vip(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_all_users_status() TO authenticated;`;




