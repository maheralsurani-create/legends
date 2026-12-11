-- ==========================================================
-- Legends School & Kindergarten — Complete Database Schema
-- Default Admin: admin / admin123
-- ==========================================================

CREATE TABLE IF NOT EXISTS users (
  username TEXT PRIMARY KEY,
  email TEXT DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';

INSERT INTO users (username, email, password_hash, role)
VALUES
  ('admin', '', '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9', 'admin'),
  ('user', '', 'e606e38b0d8c19b24cf0ee380818d162ea7abdad410fadcdb402ee0480be6139', 'user')
ON CONFLICT (username) DO NOTHING;
-- ✅ تم تبسيط ON CONFLICT

CREATE TABLE IF NOT EXISTS students (
  id BIGSERIAL PRIMARY KEY,
  academic_year TEXT NOT NULL,
  full_name TEXT NOT NULL,
  parent_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  stage TEXT NOT NULL DEFAULT 'kg',
  grade TEXT NOT NULL DEFAULT 'KG-1',
  section TEXT NOT NULL DEFAULT 'A',
  tuition_fee NUMERIC(14,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_payments (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT REFERENCES students(id) ON DELETE CASCADE,
  receipt_no TEXT,
  amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  pay_date DATE NOT NULL DEFAULT CURRENT_DATE,
  note TEXT DEFAULT '',
  created_by TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS academic_records (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT REFERENCES students(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL,
  rec_date DATE NOT NULL DEFAULT CURRENT_DATE,
  attendance TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  score TEXT DEFAULT '',
  created_by TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transactions (
  id BIGSERIAL PRIMARY KEY,
  academic_year TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'kg',
  t_type TEXT NOT NULL DEFAULT 'income',
  category TEXT DEFAULT '',
  receipt_no TEXT,
  amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  description TEXT DEFAULT '',
  t_date DATE NOT NULL DEFAULT CURRENT_DATE,
  student_id BIGINT REFERENCES students(id) ON DELETE SET NULL,
  created_by TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS teachers (
  id BIGSERIAL PRIMARY KEY,
  academic_year TEXT NOT NULL,
  full_name TEXT NOT NULL,
  specialty TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  stage TEXT NOT NULL DEFAULT 'kg',
  grade TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subjects (
  id BIGSERIAL PRIMARY KEY,
  academic_year TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'kg',
  grade TEXT DEFAULT '',
  subject_name TEXT NOT NULL,
  teacher_name TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schedules (
  id BIGSERIAL PRIMARY KEY,
  academic_year TEXT NOT NULL,
  day_name TEXT NOT NULL,
  time_slot TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'kg',
  grade TEXT DEFAULT '',
  section TEXT DEFAULT '',
  subject_name TEXT NOT NULL,
  room TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS budgets (
  id BIGSERIAL PRIMARY KEY,
  academic_year TEXT NOT NULL,
  planned_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_by TEXT DEFAULT '',
  updated_by TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY,
  timestamp TEXT NOT NULL,
  username TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT DEFAULT ''
);

CREATE OR REPLACE FUNCTION reset_password_by_email(p_email TEXT, p_new_hash TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_username TEXT;
BEGIN
  SELECT username INTO v_username
  FROM users
  WHERE LOWER(TRIM(email)) = LOWER(TRIM(p_email))
  LIMIT 1;

  IF v_username IS NULL THEN
    RETURN '';
  END IF;

  UPDATE users SET password_hash = p_new_hash WHERE username = v_username;
  RETURN v_username;
END;
$$;

-- ✅ إصلاح أمني: لا GRANT ALL TO anon
-- لتفعيل RLS يجب تنفيذ السياسات التالية بعد تسجيل الدخول (أو تعطيلها مؤقتاً للتطوير)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
-- GRANT EXECUTE ON FUNCTION reset_password_by_email(TEXT, TEXT) TO anon, authenticated;

-- ⚠️ للاستخدام في التطوير فقط:
-- إذا كنت لا تريد تفعيل RLS الآن، يمكنك تشغيل:
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
-- ... إلخ لكل الجداول
-- ثم إنشاء سياسات مناسبة.

-- ⚠️ ملاحظة: الكود الحالي في app.js يعتمد على anon key للوصول المباشر
-- إلى الجداول بدون RLS. لتشغيله كما هو، استخدم GRANT التالي (غير آمن للإنتاج):
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON FUNCTION reset_password_by_email(TEXT, TEXT) TO anon, authenticated;