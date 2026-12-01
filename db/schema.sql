-- SanaSchola PostgreSQL Schema (Compatible with NeonDB & Supabase)
-- Jalankan file ini di SQL Editor NeonDB / Supabase jika ingin membuat tabel secara manual,
-- atau biarkan API server SanaSchola membuatnya & mengisi data awal otomatis saat pertama kali diakses.

CREATE TABLE IF NOT EXISTS uks_accounts (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  nis TEXT UNIQUE,
  email TEXT UNIQUE,
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN ('admin', 'petugas', 'siswa')),
  password_hash TEXT NOT NULL,
  piket_days JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif', 'nonaktif')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS uks_students (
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

CREATE TABLE IF NOT EXISTS uks_medicines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  unit TEXT NOT NULL,
  expiry_date TEXT NOT NULL,
  min_threshold INTEGER NOT NULL DEFAULT 10,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS uks_visits (
  id TEXT PRIMARY KEY,
  source_report_id TEXT,
  student_id TEXT NOT NULL,
  student_nis TEXT NOT NULL,
  student_username TEXT,
  student_name TEXT NOT NULL,
  student_class TEXT NOT NULL,
  visit_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  complaint TEXT NOT NULL,
  temperature TEXT DEFAULT '-',
  blood_pressure TEXT DEFAULT '-',
  medication TEXT DEFAULT '',
  medicine_id TEXT,
  medicine_qty INTEGER,
  action TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('ringan', 'sedang', 'berat')),
  status TEXT NOT NULL,
  staff_name TEXT NOT NULL,
  condition_notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS uks_self_reports (
  id TEXT PRIMARY KEY,
  linked_visit_id TEXT,
  student_id TEXT NOT NULL,
  student_nis TEXT NOT NULL,
  student_username TEXT,
  student_name TEXT NOT NULL,
  student_class TEXT NOT NULL,
  complaint_type TEXT NOT NULL,
  description TEXT NOT NULL,
  urgency TEXT NOT NULL CHECK (urgency IN ('ringan', 'sedang', 'darurat')),
  status TEXT NOT NULL CHECK (status IN ('Menunggu', 'Diproses', 'Selesai')),
  staff_name TEXT,
  action TEXT,
  medication TEXT,
  condition_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uks_accounts_username ON uks_accounts (LOWER(username));
CREATE INDEX IF NOT EXISTS idx_uks_accounts_email ON uks_accounts (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_uks_students_nis ON uks_students (LOWER(nis));
CREATE INDEX IF NOT EXISTS idx_uks_visits_student_nis ON uks_visits (LOWER(student_nis));
CREATE INDEX IF NOT EXISTS idx_uks_visits_date ON uks_visits (visit_date DESC);
CREATE INDEX IF NOT EXISTS idx_uks_self_reports_student_nis ON uks_self_reports (LOWER(student_nis));
CREATE INDEX IF NOT EXISTS idx_uks_self_reports_created ON uks_self_reports (created_at DESC);
