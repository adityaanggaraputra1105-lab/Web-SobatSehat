import { Pool, type PoolClient } from 'pg';
import { MOCK_STUDENTS, INITIAL_VISITS, INITIAL_SELF_REPORTS } from '../data/mockStudents.ts';
import { MOCK_MEDICINES } from '../data/mockMedicines.ts';
import { hashServerPassword } from './security.ts';

declare global {
  var _uksPgPool: Pool | undefined;
  var _uksSchemaReady: Promise<void> | undefined;
}

export function getDatabaseUrl(): string | null {
  const url =
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.SUPABASE_DB_URL?.trim() ||
    process.env.NEON_DATABASE_URL?.trim() ||
    '';
  return url.length > 0 ? url : null;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

export function getPool(): Pool {
  const connectionString = getDatabaseUrl();
  if (!connectionString) {
    throw new Error('DATABASE_URL belum dikonfigurasi pada environment server.');
  }

  if (!global._uksPgPool) {
    const isLocal =
      connectionString.includes('localhost') ||
      connectionString.includes('127.0.0.1') ||
      connectionString.includes('sslmode=disable');

    global._uksPgPool = new Pool({
      connectionString,
      max: 5,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 10000,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });

    global._uksPgPool.on('error', (err) => {
      console.error('Unexpected error on idle PostgreSQL client:', err);
    });
  }

  return global._uksPgPool;
}

const SCHEMA_SQL = `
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
`;

export async function seedDefaultData(client: PoolClient, forceReset = false): Promise<void> {
  if (forceReset) {
    await client.query(
      'TRUNCATE TABLE uks_self_reports, uks_visits, uks_medicines, uks_students, uks_accounts'
    );
  }

  const accCountRes = await client.query<{ count: string }>(
    'SELECT COUNT(*)::text AS count FROM uks_accounts'
  );
  const stuCountRes = await client.query<{ count: string }>(
    'SELECT COUNT(*)::text AS count FROM uks_students'
  );
  const medCountRes = await client.query<{ count: string }>(
    'SELECT COUNT(*)::text AS count FROM uks_medicines'
  );

  const accCount = Number(accCountRes.rows[0]?.count || '0');
  const stuCount = Number(stuCountRes.rows[0]?.count || '0');
  const medCount = Number(medCountRes.rows[0]?.count || '0');

  if (stuCount === 0) {
    for (const s of MOCK_STUDENTS) {
      await client.query(
        `INSERT INTO uks_students
          (id, nis, full_name, gender, age, class_name, grade, blood_type, guardian_name, guardian_phone, allergies, chronic_conditions, medical_summary, uks_status, last_visit_date)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13,$14,$15)
         ON CONFLICT (id) DO NOTHING`,
        [
          s.id,
          s.nis,
          s.fullName,
          s.gender,
          s.age,
          s.className,
          s.grade,
          s.bloodType,
          s.guardianName,
          s.guardianPhone,
          JSON.stringify(s.allergies),
          JSON.stringify(s.chronicConditions),
          s.medicalSummary,
          s.uksStatus,
          s.lastVisitDate || null,
        ]
      );
    }
  }

  if (medCount === 0) {
    for (const m of MOCK_MEDICINES) {
      await client.query(
        `INSERT INTO uks_medicines (id, name, category, stock, unit, expiry_date, min_threshold, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (id) DO NOTHING`,
        [m.id, m.name, m.category, m.stock, m.unit, m.expiryDate, m.minThreshold, m.notes || null]
      );
    }
  }

  if (accCount === 0) {
    const adminPass = process.env.DEMO_ADMIN_PASSWORD?.trim() || 'AdminUKS2026';
    const petugasPass = process.env.DEMO_PETUGAS_PASSWORD?.trim() || 'PetugasUKS2026';
    const siswaPass = process.env.DEMO_SISWA_PASSWORD?.trim() || 'Siswa2026';

    const adminHash = hashServerPassword(adminPass);
    const petugasHash = hashServerPassword(petugasPass);
    const siswaHash = hashServerPassword(siswaPass);
    const baseDate = new Date(Date.now() - 30 * 86400000).toISOString();

    const staffSeeds = [
      {
        id: 'acc-admin-1',
        fullName: 'Dr. Hendra Wijaya',
        username: 'admin.uks',
        email: 'admin@sanaschola.id',
        phone: '081234567890',
        role: 'admin',
        hash: adminHash,
        piketDays: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
      },
      {
        id: 'acc-admin-2',
        fullName: 'Dra. Ratna Sari, M.Pd',
        username: 'ratna.admin',
        email: 'ratna@sanaschola.id',
        phone: '081223344556',
        role: 'admin',
        hash: adminHash,
        piketDays: ['Senin', 'Kamis'],
      },
      {
        id: 'acc-petugas-1',
        fullName: 'Siti Aminah, S.Kep',
        username: 'petugas.uks',
        email: 'petugas@sanaschola.id',
        phone: '081398765432',
        role: 'petugas',
        hash: petugasHash,
        piketDays: ['Senin', 'Rabu', 'Jumat'],
      },
      {
        id: 'acc-petugas-2',
        fullName: 'Budi Santoso, S.Pd',
        username: 'budi.uks',
        email: 'budi.uks@sanaschola.id',
        phone: '081566778899',
        role: 'petugas',
        hash: petugasHash,
        piketDays: ['Selasa', 'Kamis'],
      },
      {
        id: 'acc-petugas-3',
        fullName: 'Ns. Maya Kusuma',
        username: 'maya.uks',
        email: 'maya.uks@sanaschola.id',
        phone: '081711223344',
        role: 'petugas',
        hash: petugasHash,
        piketDays: ['Senin', 'Selasa', 'Jumat'],
      },
    ];

    for (const acc of staffSeeds) {
      await client.query(
        `INSERT INTO uks_accounts (id, full_name, username, nis, email, phone, role, password_hash, piket_days, status, created_at)
         VALUES ($1,$2,$3,NULL,$4,$5,$6,$7,$8::jsonb,'aktif',$9)
         ON CONFLICT (id) DO NOTHING`,
        [
          acc.id,
          acc.fullName,
          acc.username,
          acc.email,
          acc.phone,
          acc.role,
          acc.hash,
          JSON.stringify(acc.piketDays),
          baseDate,
        ]
      );
    }

    for (let idx = 0; idx < MOCK_STUDENTS.length; idx++) {
      const stu = MOCK_STUDENTS[idx];
      const email =
        idx === 0
          ? 'raka.pratama@siswa.sanaschola.id'
          : idx === 1
          ? 'nadia.putri@siswa.sanaschola.id'
          : `${stu.nis}@siswa.sanaschola.id`;
      await client.query(
        `INSERT INTO uks_accounts (id, full_name, username, nis, email, phone, role, password_hash, piket_days, status, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,'siswa',$7,'[]'::jsonb,'aktif',$8)
         ON CONFLICT (id) DO NOTHING`,
        [`acc-${stu.nis}`, stu.fullName, stu.nis, stu.nis, email, stu.guardianPhone, siswaHash, baseDate]
      );
    }

    for (const v of INITIAL_VISITS) {
      await client.query(
        `INSERT INTO uks_visits
          (id, source_report_id, student_id, student_nis, student_username, student_name, student_class, visit_date, complaint, temperature, blood_pressure, medication, medicine_id, medicine_qty, action, severity, status, staff_name, condition_notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
         ON CONFLICT (id) DO NOTHING`,
        [
          v.id,
          v.source_report_id || null,
          v.student_id,
          v.student_nis,
          v.student_username || v.student_nis,
          v.student_name,
          v.student_class,
          v.visit_date,
          v.complaint,
          v.temperature || '-',
          v.blood_pressure || '-',
          v.medication || '',
          v.medicine_id || null,
          v.medicine_qty ?? null,
          v.action,
          v.severity,
          v.status,
          v.staff_name,
          v.condition_notes || '',
        ]
      );
    }

    for (const r of INITIAL_SELF_REPORTS) {
      await client.query(
        `INSERT INTO uks_self_reports
          (id, linked_visit_id, student_id, student_nis, student_username, student_name, student_class, complaint_type, description, urgency, status, staff_name, action, medication, condition_notes, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         ON CONFLICT (id) DO NOTHING`,
        [
          r.id,
          r.linkedVisitId || null,
          r.studentId,
          r.studentNis,
          r.studentUsername || r.studentNis,
          r.studentName,
          r.studentClass,
          r.complaintType,
          r.description,
          r.urgency,
          r.status,
          r.staffName || null,
          r.action || null,
          r.medication || null,
          r.conditionNotes || null,
          r.createdAt,
        ]
      );
    }
  }
}

export async function ensureDatabaseReady(): Promise<Pool> {
  const pool = getPool();
  if (!global._uksSchemaReady) {
    global._uksSchemaReady = (async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(SCHEMA_SQL);
        await seedDefaultData(client, false);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        global._uksSchemaReady = undefined;
        throw err;
      } finally {
        client.release();
      }
    })();
  }
  await global._uksSchemaReady;
  return pool;
}
