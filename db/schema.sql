-- ============================================================================
-- SanaSchola Supabase Schema & Realtime Setup
-- Jalankan seluruh skrip ini di SQL Editor Dashboard Supabase Anda.
-- ============================================================================

-- 1. Tabel Akun (Admin, Petugas UKS, Siswa)
CREATE TABLE IF NOT EXISTS public.accounts (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  nis TEXT,
  email TEXT,
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN ('admin', 'petugas', 'siswa')),
  password_hash TEXT NOT NULL,
  piket_days JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif', 'nonaktif')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Database Siswa (90 Data Siswa Default + Tambahan)
CREATE TABLE IF NOT EXISTS public.students (
  id TEXT PRIMARY KEY,
  nis TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('L', 'P')),
  age INTEGER NOT NULL DEFAULT 15,
  class_name TEXT NOT NULL,
  grade TEXT NOT NULL CHECK (grade IN ('VII', 'VIII', 'IX', 'X', 'XI', 'XII')),
  blood_type TEXT NOT NULL CHECK (blood_type IN ('A', 'B', 'AB', 'O')),
  guardian_name TEXT NOT NULL DEFAULT 'Wali Murid',
  guardian_phone TEXT NOT NULL DEFAULT '-',
  allergies JSONB NOT NULL DEFAULT '[]'::jsonb,
  chronic_conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
  medical_summary TEXT NOT NULL DEFAULT 'Sehat (tidak ada riwayat penyakit kronis).',
  uks_status TEXT NOT NULL DEFAULT 'Sehat / Di Kelas',
  last_visit_date TIMESTAMPTZ
);

-- 3. Tabel Stok Obat & Perlengkapan P3K
CREATE TABLE IF NOT EXISTS public.medicines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  unit TEXT NOT NULL,
  expiry_date TEXT NOT NULL,
  min_threshold INTEGER NOT NULL DEFAULT 10,
  notes TEXT
);

-- 4. Tabel Kunjungan UKS & Laporan Keluhan Mandiri Siswa
CREATE TABLE IF NOT EXISTS public.visits (
  id TEXT PRIMARY KEY,
  is_self_report BOOLEAN NOT NULL DEFAULT FALSE,
  source_report_id TEXT,
  student_id TEXT NOT NULL,
  student_nis TEXT NOT NULL,
  student_username TEXT,
  student_name TEXT NOT NULL,
  student_class TEXT NOT NULL,
  visit_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  complaint_type TEXT,
  description TEXT,
  complaint TEXT NOT NULL,
  urgency TEXT DEFAULT 'ringan' CHECK (urgency IN ('ringan', 'sedang', 'darurat')),
  report_status TEXT DEFAULT 'Menunggu' CHECK (report_status IN ('Menunggu', 'Diproses', 'Selesai')),
  temperature TEXT DEFAULT '-',
  blood_pressure TEXT DEFAULT '-',
  medication TEXT DEFAULT '',
  medicine_id TEXT,
  medicine_qty INTEGER,
  action TEXT NOT NULL DEFAULT 'Belum diperiksa petugas',
  severity TEXT NOT NULL DEFAULT 'ringan' CHECK (severity IN ('ringan', 'sedang', 'berat')),
  status TEXT NOT NULL DEFAULT 'Menunggu Pemeriksaan',
  staff_name TEXT NOT NULL DEFAULT 'Menunggu Petugas UKS',
  condition_notes TEXT NOT NULL DEFAULT ''
);

-- Indeks Performa & Unik Parsial
CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_email_unique
  ON public.accounts (LOWER(email))
  WHERE email IS NOT NULL AND email <> '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_nis_unique
  ON public.accounts (LOWER(nis))
  WHERE nis IS NOT NULL AND nis <> '';

CREATE INDEX IF NOT EXISTS idx_accounts_username ON public.accounts (LOWER(username));
CREATE INDEX IF NOT EXISTS idx_students_nis ON public.students (LOWER(nis));
CREATE INDEX IF NOT EXISTS idx_visits_date ON public.visits (visit_date DESC);
CREATE INDEX IF NOT EXISTS idx_visits_student_nis ON public.visits (LOWER(student_nis));

-- Aktifkan RLS & Kebijakan Akses Publik Klien SanaSchola
-- Catatan: Untuk lingkungan produksi dengan Supabase Auth, perketat policy berdasarkan auth.uid().
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medicines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'accounts' AND policyname = 'sanaschola_accounts_all') THEN
    CREATE POLICY sanaschola_accounts_all ON public.accounts FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'students' AND policyname = 'sanaschola_students_all') THEN
    CREATE POLICY sanaschola_students_all ON public.students FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'medicines' AND policyname = 'sanaschola_medicines_all') THEN
    CREATE POLICY sanaschola_medicines_all ON public.medicines FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'visits' AND policyname = 'sanaschola_visits_all') THEN
    CREATE POLICY sanaschola_visits_all ON public.visits FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

-- Aktifkan REPLICA IDENTITY FULL & Supabase Realtime Publication untuk Live Sync Antarperangkat
ALTER TABLE public.accounts REPLICA IDENTITY FULL;
ALTER TABLE public.students REPLICA IDENTITY FULL;
ALTER TABLE public.medicines REPLICA IDENTITY FULL;
ALTER TABLE public.visits REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'accounts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.accounts;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'students'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.students;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'medicines'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.medicines;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'visits'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.visits;
  END IF;
END $$;
