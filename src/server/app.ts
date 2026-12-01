import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { ensureDatabaseReady, isDatabaseConfigured, seedDefaultData } from './db.ts';
import {
  buildClearSessionCookie,
  buildSessionSetCookie,
  getSessionCookieName,
  hashServerPassword,
  isHttpsRequest,
  isTrustedOrigin,
  parseCookies,
  signSessionToken,
  verifyServerPassword,
  verifySessionToken,
  type SessionPayload,
} from './security.ts';
import type {
  AccountUser,
  MedicineItem,
  SelfReportRequest,
  StudentRecord,
  UksStatus,
  UserRole,
  VisitRecord,
} from '../types/uks.ts';
import { normalizeIdentifier, normalizePhone } from '../utils/authCrypto.ts';

interface AuthRequest extends Request {
  auth?: SessionPayload;
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

function mapAccountRow(row: any): Omit<AccountUser, 'passwordHash'> & { passwordHash: string } {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    username: String(row.username),
    nis: row.nis ? String(row.nis) : undefined,
    email: row.email ? String(row.email) : undefined,
    phone: row.phone ? String(row.phone) : undefined,
    role: row.role as UserRole,
    passwordHash: '',
    piketDays: Array.isArray(row.piket_days) ? row.piket_days : [],
    status: row.status === 'nonaktif' ? 'nonaktif' : 'aktif',
    createdAt: toIso(row.created_at),
  };
}

function mapStudentRow(row: any): StudentRecord {
  return {
    id: String(row.id),
    nis: String(row.nis),
    fullName: String(row.full_name),
    gender: row.gender === 'P' ? 'P' : 'L',
    age: Number(row.age) || 15,
    className: String(row.class_name),
    grade: row.grade,
    bloodType: row.blood_type,
    guardianName: String(row.guardian_name || 'Wali Murid'),
    guardianPhone: String(row.guardian_phone || '-'),
    allergies: Array.isArray(row.allergies) ? row.allergies : [],
    chronicConditions: Array.isArray(row.chronic_conditions) ? row.chronic_conditions : [],
    medicalSummary: String(row.medical_summary || ''),
    uksStatus: row.uks_status as UksStatus,
    lastVisitDate: row.last_visit_date ? toIso(row.last_visit_date) : undefined,
  };
}

function mapMedicineRow(row: any): MedicineItem {
  return {
    id: String(row.id),
    name: String(row.name),
    category: row.category,
    stock: Number(row.stock) || 0,
    unit: row.unit,
    expiryDate: String(row.expiry_date),
    minThreshold: Number(row.min_threshold) || 10,
    notes: row.notes ? String(row.notes) : undefined,
  };
}

function mapVisitRow(row: any): VisitRecord {
  return {
    id: String(row.id),
    source_report_id: row.source_report_id ? String(row.source_report_id) : undefined,
    student_id: String(row.student_id),
    student_nis: String(row.student_nis),
    student_username: row.student_username ? String(row.student_username) : undefined,
    student_name: String(row.student_name),
    student_class: String(row.student_class),
    visit_date: toIso(row.visit_date),
    complaint: String(row.complaint),
    temperature: row.temperature ? String(row.temperature) : '-',
    blood_pressure: row.blood_pressure ? String(row.blood_pressure) : '-',
    medication: row.medication ? String(row.medication) : '',
    medicine_id: row.medicine_id ? String(row.medicine_id) : undefined,
    medicine_qty: row.medicine_qty != null ? Number(row.medicine_qty) : undefined,
    action: String(row.action),
    severity: row.severity,
    status: row.status as UksStatus,
    staff_name: String(row.staff_name),
    condition_notes: String(row.condition_notes || ''),
  };
}

function mapSelfReportRow(row: any): SelfReportRequest {
  return {
    id: String(row.id),
    linkedVisitId: row.linked_visit_id ? String(row.linked_visit_id) : undefined,
    studentId: String(row.student_id),
    studentNis: String(row.student_nis),
    studentUsername: row.student_username ? String(row.student_username) : undefined,
    studentName: String(row.student_name),
    studentClass: String(row.student_class),
    complaintType: String(row.complaint_type),
    description: String(row.description),
    urgency: row.urgency,
    status: row.status,
    staffName: row.staff_name ? String(row.staff_name) : undefined,
    action: row.action ? String(row.action) : undefined,
    medication: row.medication ? String(row.medication) : undefined,
    conditionNotes: row.condition_notes ? String(row.condition_notes) : undefined,
    createdAt: toIso(row.created_at),
  };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    return token || null;
  }
  return null;
}

async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  if (!isDatabaseConfigured()) {
    res.status(503).json({ ok: false, error: 'Database server belum dikonfigurasi.' });
    return;
  }
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ ok: false, error: 'Autentikasi diperlukan.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ ok: false, error: 'Sesi tidak valid atau telah kedaluwarsa.' });
    return;
  }
  try {
    const pool = await ensureDatabaseReady();
    const { rows } = await pool.query(
      'SELECT id, role, username, status FROM uks_accounts WHERE id = $1 LIMIT 1',
      [payload.id]
    );
    const acc = rows[0];
    if (!acc || acc.status !== 'aktif') {
      res.status(401).json({ ok: false, error: 'Akun tidak aktif atau tidak ditemukan.' });
      return;
    }
    req.auth = {
      id: String(acc.id),
      role: acc.role as UserRole,
      username: String(acc.username),
      exp: payload.exp,
    };
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(500).json({ ok: false, error: 'Gagal memverifikasi sesi pengguna.' });
  }
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      res.status(403).json({ ok: false, error: 'Anda tidak memiliki izin untuk aksi ini.' });
      return;
    }
    next();
  };
}

function sendDbError(res: Response, err: unknown, fallbackMessage: string) {
  console.error(fallbackMessage, err);
  res.status(500).json({ ok: false, error: fallbackMessage });
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    const databaseConfigured = isDatabaseConfigured();
    res.json({
      ok: true,
      databaseConfigured,
      mode: databaseConfigured ? 'postgres' : 'local',
    });
  });

  // ── Auth Routes ────────────────────────────────────────────────────────────
  app.post('/api/auth/login', async (req, res) => {
    if (!isDatabaseConfigured()) {
      res.status(503).json({ ok: false, error: 'Database PostgreSQL belum dikonfigurasi.' });
      return;
    }

    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!identifier || !password) {
      res.status(400).json({
        ok: false,
        error: 'Masukkan Email / No. Telepon / Username / NIS serta kata sandi.',
      });
      return;
    }

    try {
      const pool = await ensureDatabaseReady();
      const normId = normalizeIdentifier(identifier);
      const normPhone = normalizePhone(identifier);

      const { rows } = await pool.query(
        `SELECT * FROM uks_accounts
         WHERE LOWER(username) = $1
            OR LOWER(COALESCE(nis, '')) = $1
            OR LOWER(COALESCE(email, '')) = $1
            OR ($2 <> '' AND REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g') IN ($2, $3))
         LIMIT 1`,
        [
          normId,
          normPhone.length >= 6 ? normPhone : '',
          normPhone.startsWith('0') ? `62${normPhone.slice(1)}` : normPhone,
        ]
      );

      const row = rows[0];
      if (!row) {
        res.status(401).json({
          ok: false,
          error: 'Akun tidak ditemukan. Pastikan Email, No. Telepon, atau Username / NIS sudah terdaftar.',
        });
        return;
      }

      if (row.status !== 'aktif') {
        res.status(403).json({ ok: false, error: 'Akun ini sedang dinonaktifkan oleh Administrator.' });
        return;
      }

      if (!verifyServerPassword(password, String(row.password_hash))) {
        res.status(401).json({
          ok: false,
          error: 'Kata sandi tidak sesuai. Periksa kembali dan coba lagi.',
        });
        return;
      }

      // Upgrade legacy SHA-256 hash to scrypt transparently on login
      if (!String(row.password_hash).startsWith('scrypt:')) {
        await pool.query('UPDATE uks_accounts SET password_hash = $1 WHERE id = $2', [
          hashServerPassword(password),
          row.id,
        ]);
      }

      const account = mapAccountRow(row);
      const token = signSessionToken({
        id: account.id,
        role: account.role,
        username: account.username,
      });

      res.setHeader('Set-Cookie', buildSessionSetCookie(token, isHttpsRequest(req)));
      res.json({ ok: true, token, account });
    } catch (err) {
      sendDbError(res, err, 'Terjadi kendala saat memproses login.');
    }
  });

  app.get('/api/auth/session', async (req, res) => {
    if (!isDatabaseConfigured()) {
      res.json({ ok: true, databaseConfigured: false, authenticated: false });
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const token = extractBearerToken(req) || cookies[getSessionCookieName()] || '';
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.json({ ok: true, databaseConfigured: true, authenticated: false });
      return;
    }

    try {
      const pool = await ensureDatabaseReady();
      const { rows } = await pool.query('SELECT * FROM uks_accounts WHERE id = $1 LIMIT 1', [
        payload.id,
      ]);
      const row = rows[0];
      if (!row || row.status !== 'aktif') {
        res.json({ ok: true, databaseConfigured: true, authenticated: false });
        return;
      }
      const account = mapAccountRow(row);
      const refreshedToken = signSessionToken({
        id: account.id,
        role: account.role,
        username: account.username,
      });
      res.json({
        ok: true,
        databaseConfigured: true,
        authenticated: true,
        token: refreshedToken,
        account,
      });
    } catch (err) {
      sendDbError(res, err, 'Gagal memuat sesi aktif.');
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!isTrustedOrigin(req)) {
      res.status(403).json({ ok: false, error: 'Permintaan logout tidak valid.' });
      return;
    }
    res.setHeader('Set-Cookie', buildClearSessionCookie(isHttpsRequest(req)));
    res.json({ ok: true });
  });

  app.post('/api/auth/register', async (req, res) => {
    if (!isDatabaseConfigured()) {
      res.status(503).json({ ok: false, error: 'Database PostgreSQL belum dikonfigurasi.' });
      return;
    }

    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role: UserRole =
      req.body?.role === 'admin' || req.body?.role === 'petugas' ? req.body.role : 'siswa';
    const accessCode = typeof req.body?.accessCode === 'string' ? req.body.accessCode.trim() : '';

    if (!fullName) {
      res.status(400).json({ ok: false, error: 'Nama Lengkap wajib diisi.' });
      return;
    }
    if (!username || username.length < 3) {
      res.status(400).json({ ok: false, error: 'Username / NIS wajib diisi (minimal 3 karakter).' });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ ok: false, error: 'Password wajib diisi minimal 6 karakter.' });
      return;
    }
    if (!email && !phone) {
      res.status(400).json({
        ok: false,
        error: 'Isi minimal salah satu antara Email atau No. Telepon.',
      });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Format email tidak valid.' });
      return;
    }
    if (phone && normalizePhone(phone).length < 9) {
      res.status(400).json({ ok: false, error: 'Nomor telepon minimal 9 digit angka.' });
      return;
    }

    if (role === 'admin' || role === 'petugas') {
      const configuredCode = process.env.SCHOOL_ACCESS_CODE?.trim() || '';
      if (!configuredCode) {
        res.status(403).json({
          ok: false,
          error:
            'Pendaftaran publik Admin/Petugas memerlukan SCHOOL_ACCESS_CODE di environment server. Silakan masuk sebagai Admin untuk menambahkan akun staf.',
        });
        return;
      }
      if (accessCode.toUpperCase() !== configuredCode.toUpperCase()) {
        res.status(403).json({ ok: false, error: 'Kode akses sekolah tidak valid.' });
        return;
      }
    }

    try {
      const pool = await ensureDatabaseReady();
      const normUsername = normalizeIdentifier(username);
      const normEmail = normalizeIdentifier(email);
      const normPhone = normalizePhone(phone);

      const dupCheck = await pool.query(
        `SELECT username, nis, email, phone FROM uks_accounts
         WHERE LOWER(username) = $1
            OR LOWER(COALESCE(nis, '')) = $1
            OR ($2 <> '' AND LOWER(COALESCE(email, '')) = $2)
            OR ($3 <> '' AND REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g') = $3)
         LIMIT 1`,
        [normUsername, normEmail, normPhone]
      );

      if (dupCheck.rows[0]) {
        const dup = dupCheck.rows[0];
        if (
          String(dup.username).toLowerCase() === normUsername ||
          (dup.nis && String(dup.nis).toLowerCase() === normUsername)
        ) {
          res.status(409).json({
            ok: false,
            error: `Username / NIS "${username}" sudah digunakan akun lain.`,
          });
          return;
        }
        if (normEmail && dup.email && String(dup.email).toLowerCase() === normEmail) {
          res.status(409).json({ ok: false, error: `Email "${email}" sudah terdaftar pada akun lain.` });
          return;
        }
        res.status(409).json({
          ok: false,
          error: `Nomor telepon "${phone}" sudah terdaftar pada akun lain.`,
        });
        return;
      }

      const id = `acc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const piketDays = role === 'admin' || role === 'petugas' ? ['Senin', 'Rabu'] : [];
      const createdAt = new Date().toISOString();

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const inserted = await client.query(
          `INSERT INTO uks_accounts (id, full_name, username, nis, email, phone, role, password_hash, piket_days, status, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,'aktif',$10)
           RETURNING *`,
          [
            id,
            fullName,
            username,
            role === 'siswa' ? username : null,
            email || null,
            phone || null,
            role,
            hashServerPassword(password),
            JSON.stringify(piketDays),
            createdAt,
          ]
        );

        if (role === 'siswa') {
          await client.query(
            `INSERT INTO uks_students
              (id, nis, full_name, gender, age, class_name, grade, blood_type, guardian_name, guardian_phone, allergies, chronic_conditions, medical_summary, uks_status)
             VALUES ($1,$2,$3,'L',15,'X IPA 1','X','O',$4,$5,'[]'::jsonb,'[]'::jsonb,'Sehat (tidak ada riwayat penyakit kronis).','Sehat / Di Kelas')
             ON CONFLICT (nis) DO NOTHING`,
            [`stu-${username}`, username, fullName, `Wali ${fullName}`, phone || '081200000000']
          );
        }
        await client.query('COMMIT');
        res.status(201).json({ ok: true, account: mapAccountRow(inserted.rows[0]) });
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }
    } catch (err) {
      sendDbError(res, err, 'Gagal mendaftarkan akun baru.');
    }
  });

  // ── Bootstrap Data (Role-Scoped) ───────────────────────────────────────────
  app.get('/api/data/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const pool = await ensureDatabaseReady();
      const auth = req.auth!;

      if (auth.role === 'siswa') {
        const accRes = await pool.query('SELECT * FROM uks_accounts WHERE id = $1 LIMIT 1', [auth.id]);
        const myAcc = accRes.rows[0];
        const myNis = String(myAcc?.nis || myAcc?.username || auth.username);

        const [stuRes, visitRes, reportRes, staffRes] = await Promise.all([
          pool.query('SELECT * FROM uks_students WHERE LOWER(nis) = LOWER($1) LIMIT 1', [myNis]),
          pool.query(
            `SELECT * FROM uks_visits
             WHERE LOWER(student_nis) = LOWER($1)
                OR LOWER(COALESCE(student_username, '')) = LOWER($2)
             ORDER BY visit_date DESC`,
            [myNis, auth.username]
          ),
          pool.query(
            `SELECT * FROM uks_self_reports
             WHERE LOWER(student_nis) = LOWER($1)
                OR LOWER(COALESCE(student_username, '')) = LOWER($2)
             ORDER BY created_at DESC`,
            [myNis, auth.username]
          ),
          pool.query(
            `SELECT id, full_name, username, phone, role, piket_days, status, created_at
             FROM uks_accounts
             WHERE role IN ('petugas', 'admin') AND status = 'aktif'`
          ),
        ]);

        res.json({
          ok: true,
          students: stuRes.rows.map(mapStudentRow),
          visits: visitRes.rows.map(mapVisitRow),
          selfReports: reportRes.rows.map(mapSelfReportRow),
          medicines: [],
          accounts: staffRes.rows.map(mapAccountRow),
        });
        return;
      }

      const [stuRes, visitRes, reportRes, medRes, accRes] = await Promise.all([
        pool.query('SELECT * FROM uks_students ORDER BY nis ASC'),
        pool.query('SELECT * FROM uks_visits ORDER BY visit_date DESC'),
        pool.query('SELECT * FROM uks_self_reports ORDER BY created_at DESC'),
        pool.query('SELECT * FROM uks_medicines ORDER BY name ASC'),
        auth.role === 'admin'
          ? pool.query('SELECT * FROM uks_accounts ORDER BY created_at DESC')
          : pool.query(
              `SELECT id, full_name, username, phone, role, piket_days, status, created_at
               FROM uks_accounts
               WHERE role IN ('petugas', 'admin')`
            ),
      ]);

      res.json({
        ok: true,
        students: stuRes.rows.map(mapStudentRow),
        visits: visitRes.rows.map(mapVisitRow),
        selfReports: reportRes.rows.map(mapSelfReportRow),
        medicines: medRes.rows.map(mapMedicineRow),
        accounts: accRes.rows.map(mapAccountRow),
      });
    } catch (err) {
      sendDbError(res, err, 'Gagal memuat data operasional UKS.');
    }
  });

  // ── Account Management (Admin Only) ────────────────────────────────────────
  app.post('/api/accounts', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role: UserRole =
      req.body?.role === 'admin' || req.body?.role === 'petugas' ? req.body.role : 'siswa';
    const piketDays = Array.isArray(req.body?.piketDays) ? req.body.piketDays : ['Senin', 'Rabu'];

    if (!fullName) {
      res.status(400).json({ ok: false, error: 'Nama Lengkap wajib diisi.' });
      return;
    }
    if (!username || username.length < 3) {
      res.status(400).json({ ok: false, error: 'Username / NIS wajib diisi (minimal 3 karakter).' });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ ok: false, error: 'Password wajib diisi minimal 6 karakter.' });
      return;
    }
    if (!email && !phone) {
      res.status(400).json({ ok: false, error: 'Isi minimal salah satu antara Email atau No. Telepon.' });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Format email tidak valid.' });
      return;
    }
    if (phone && normalizePhone(phone).length < 9) {
      res.status(400).json({ ok: false, error: 'Nomor telepon minimal 9 digit angka.' });
      return;
    }

    try {
      const pool = await ensureDatabaseReady();
      const normUsername = normalizeIdentifier(username);
      const normEmail = normalizeIdentifier(email);
      const normPhone = normalizePhone(phone);

      const dupCheck = await pool.query(
        `SELECT username, nis, email, phone FROM uks_accounts
         WHERE LOWER(username) = $1
            OR LOWER(COALESCE(nis, '')) = $1
            OR ($2 <> '' AND LOWER(COALESCE(email, '')) = $2)
            OR ($3 <> '' AND REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g') = $3)
         LIMIT 1`,
        [normUsername, normEmail, normPhone]
      );
      if (dupCheck.rows[0]) {
        res.status(409).json({
          ok: false,
          error: 'Username/NIS, Email, atau Nomor Telepon sudah digunakan akun lain.',
        });
        return;
      }

      const id = `acc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const inserted = await client.query(
          `INSERT INTO uks_accounts (id, full_name, username, nis, email, phone, role, password_hash, piket_days, status, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,'aktif',NOW())
           RETURNING *`,
          [
            id,
            fullName,
            username,
            role === 'siswa' ? username : null,
            email || null,
            phone || null,
            role,
            hashServerPassword(password),
            JSON.stringify(role === 'siswa' ? [] : piketDays),
          ]
        );

        if (role === 'siswa') {
          await client.query(
            `INSERT INTO uks_students
              (id, nis, full_name, gender, age, class_name, grade, blood_type, guardian_name, guardian_phone, allergies, chronic_conditions, medical_summary, uks_status)
             VALUES ($1,$2,$3,'L',15,'X IPA 1','X','O',$4,$5,'[]'::jsonb,'[]'::jsonb,'Sehat (tidak ada riwayat penyakit kronis).','Sehat / Di Kelas')
             ON CONFLICT (nis) DO NOTHING`,
            [`stu-${username}`, username, fullName, `Wali ${fullName}`, phone || '081200000000']
          );
        }
        await client.query('COMMIT');
        res.status(201).json({ ok: true, account: mapAccountRow(inserted.rows[0]) });
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }
    } catch (err) {
      sendDbError(res, err, 'Gagal membuat akun baru.');
    }
  });

  app.patch('/api/accounts/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
    const id = req.params.id;
    try {
      const pool = await ensureDatabaseReady();
      const currentRes = await pool.query('SELECT * FROM uks_accounts WHERE id = $1 LIMIT 1', [id]);
      const current = currentRes.rows[0];
      if (!current) {
        res.status(404).json({ ok: false, error: 'Akun tidak ditemukan.' });
        return;
      }

      const nextFullName =
        typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : String(current.full_name);
      const nextUsername =
        typeof req.body?.username === 'string' ? req.body.username.trim() : String(current.username);
      const nextEmail =
        req.body?.email !== undefined ? String(req.body.email || '').trim() : String(current.email || '');
      const nextPhone =
        req.body?.phone !== undefined ? String(req.body.phone || '').trim() : String(current.phone || '');
      const nextRole: UserRole =
        req.body?.role === 'admin' || req.body?.role === 'petugas' || req.body?.role === 'siswa'
          ? req.body.role
          : (current.role as UserRole);
      const nextStatus =
        req.body?.status === 'nonaktif' || req.body?.status === 'aktif'
          ? req.body.status
          : current.status;
      const nextPiket = Array.isArray(req.body?.piketDays)
        ? req.body.piketDays
        : current.piket_days || [];

      if (!nextUsername) {
        res.status(400).json({ ok: false, error: 'Username / NIS tidak boleh kosong.' });
        return;
      }
      if (!nextEmail && !nextPhone) {
        res.status(400).json({
          ok: false,
          error: 'Minimal salah satu antara Email atau No. Telepon harus terisi.',
        });
        return;
      }

      const dupCheck = await pool.query(
        `SELECT id FROM uks_accounts
         WHERE id <> $1 AND (
           LOWER(username) = $2
           OR LOWER(COALESCE(nis, '')) = $2
           OR ($3 <> '' AND LOWER(COALESCE(email, '')) = $3)
           OR ($4 <> '' AND REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g') = $4)
         )
         LIMIT 1`,
        [id, normalizeIdentifier(nextUsername), normalizeIdentifier(nextEmail), normalizePhone(nextPhone)]
      );
      if (dupCheck.rows[0]) {
        res.status(409).json({
          ok: false,
          error: 'Username/NIS, Email, atau No. Telepon sudah digunakan akun lain.',
        });
        return;
      }

      const updated = await pool.query(
        `UPDATE uks_accounts
         SET full_name = $1, username = $2, nis = $3, email = $4, phone = $5, role = $6, piket_days = $7::jsonb, status = $8
         WHERE id = $9
         RETURNING *`,
        [
          nextFullName,
          nextUsername,
          nextRole === 'siswa' ? nextUsername : null,
          nextEmail || null,
          nextPhone || null,
          nextRole,
          JSON.stringify(nextPiket),
          nextStatus,
          id,
        ]
      );

      res.json({ ok: true, account: mapAccountRow(updated.rows[0]) });
    } catch (err) {
      sendDbError(res, err, 'Gagal memperbarui akun.');
    }
  });

  app.post(
    '/api/accounts/:id/reset-password',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      const id = req.params.id;
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      if (!newPassword || newPassword.length < 6) {
        res.status(400).json({ ok: false, error: 'Password baru minimal 6 karakter.' });
        return;
      }
      try {
        const pool = await ensureDatabaseReady();
        const updated = await pool.query(
          'UPDATE uks_accounts SET password_hash = $1 WHERE id = $2 RETURNING *',
          [hashServerPassword(newPassword), id]
        );
        if (!updated.rows[0]) {
          res.status(404).json({ ok: false, error: 'Akun tidak ditemukan.' });
          return;
        }
        res.json({ ok: true, account: mapAccountRow(updated.rows[0]) });
      } catch (err) {
        sendDbError(res, err, 'Gagal mereset password akun.');
      }
    }
  );

  app.delete('/api/accounts/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
    const id = req.params.id;
    if (req.auth?.id === id) {
      res.status(400).json({
        ok: false,
        error: 'Tidak dapat menghapus akun yang sedang aktif digunakan.',
      });
      return;
    }
    try {
      const pool = await ensureDatabaseReady();
      await pool.query('DELETE FROM uks_accounts WHERE id = $1', [id]);
      res.json({ ok: true });
    } catch (err) {
      sendDbError(res, err, 'Gagal menghapus akun.');
    }
  });

  // ── Students Routes (Admin & Petugas) ──────────────────────────────────────
  app.post('/api/students', requireAuth, requireRole('admin', 'petugas'), async (req, res) => {
    const nis = typeof req.body?.nis === 'string' ? req.body.nis.trim() : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const className = typeof req.body?.className === 'string' ? req.body.className.trim() : '';
    if (!nis || !fullName || !className) {
      res.status(400).json({ ok: false, error: 'NIS, Nama Lengkap, dan Kelas wajib diisi.' });
      return;
    }

    try {
      const pool = await ensureDatabaseReady();
      const dup = await pool.query('SELECT id FROM uks_students WHERE LOWER(nis) = LOWER($1) LIMIT 1', [
        nis,
      ]);
      if (dup.rows[0]) {
        res.status(409).json({ ok: false, error: `NIS ${nis} sudah terdaftar di database.` });
        return;
      }

      const id =
        typeof req.body?.id === 'string' && req.body.id.startsWith('stu-')
          ? req.body.id
          : `stu-${nis}-${Date.now().toString(36)}`;
      const allergies = Array.isArray(req.body?.allergies) ? req.body.allergies : [];
      const chronicConditions = Array.isArray(req.body?.chronicConditions)
        ? req.body.chronicConditions
        : [];
      const inserted = await pool.query(
        `INSERT INTO uks_students
          (id, nis, full_name, gender, age, class_name, grade, blood_type, guardian_name, guardian_phone, allergies, chronic_conditions, medical_summary, uks_status, last_visit_date)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13,$14,$15)
         RETURNING *`,
        [
          id,
          nis,
          fullName,
          req.body?.gender === 'P' ? 'P' : 'L',
          Number(req.body?.age) || 15,
          className,
          req.body?.grade || 'X',
          req.body?.bloodType || 'O',
          String(req.body?.guardianName || `Wali ${fullName}`),
          String(req.body?.guardianPhone || '-'),
          JSON.stringify(allergies),
          JSON.stringify(chronicConditions),
          String(req.body?.medicalSummary || 'Sehat (tidak ada riwayat penyakit kronis).'),
          String(req.body?.uksStatus || 'Sehat / Di Kelas'),
          req.body?.lastVisitDate || null,
        ]
      );
      res.status(201).json({ ok: true, student: mapStudentRow(inserted.rows[0]) });
    } catch (err) {
      sendDbError(res, err, 'Gagal menambahkan data siswa.');
    }
  });

  app.patch('/api/students/:id', requireAuth, requireRole('admin', 'petugas'), async (req, res) => {
    const id = req.params.id;
    try {
      const pool = await ensureDatabaseReady();
      const existingRes = await pool.query('SELECT * FROM uks_students WHERE id = $1 LIMIT 1', [id]);
      const current = existingRes.rows[0];
      if (!current) {
        res.status(404).json({ ok: false, error: 'Data siswa tidak ditemukan.' });
        return;
      }

      const nextNis = typeof req.body?.nis === 'string' ? req.body.nis.trim() : String(current.nis);
      if (nextNis.toLowerCase() !== String(current.nis).toLowerCase()) {
        const dup = await pool.query(
          'SELECT id FROM uks_students WHERE id <> $1 AND LOWER(nis) = LOWER($2) LIMIT 1',
          [id, nextNis]
        );
        if (dup.rows[0]) {
          res.status(409).json({ ok: false, error: `NIS ${nextNis} sudah digunakan siswa lain.` });
          return;
        }
      }

      const updated = await pool.query(
        `UPDATE uks_students
         SET nis = $1, full_name = $2, gender = $3, age = $4, class_name = $5, grade = $6,
             blood_type = $7, guardian_name = $8, guardian_phone = $9, allergies = $10::jsonb,
             chronic_conditions = $11::jsonb, medical_summary = $12, uks_status = $13
         WHERE id = $14
         RETURNING *`,
        [
          nextNis,
          req.body?.fullName ?? current.full_name,
          req.body?.gender ?? current.gender,
          req.body?.age != null ? Number(req.body.age) : current.age,
          req.body?.className ?? current.class_name,
          req.body?.grade ?? current.grade,
          req.body?.bloodType ?? current.blood_type,
          req.body?.guardianName ?? current.guardian_name,
          req.body?.guardianPhone ?? current.guardian_phone,
          JSON.stringify(Array.isArray(req.body?.allergies) ? req.body.allergies : current.allergies),
          JSON.stringify(
            Array.isArray(req.body?.chronicConditions)
              ? req.body.chronicConditions
              : current.chronic_conditions
          ),
          req.body?.medicalSummary ?? current.medical_summary,
          req.body?.uksStatus ?? current.uks_status,
          id,
        ]
      );
      res.json({ ok: true, student: mapStudentRow(updated.rows[0]) });
    } catch (err) {
      sendDbError(res, err, 'Gagal memperbarui data siswa.');
    }
  });

  app.delete('/api/students/:id', requireAuth, requireRole('admin', 'petugas'), async (req, res) => {
    try {
      const pool = await ensureDatabaseReady();
      await pool.query('DELETE FROM uks_students WHERE id = $1', [req.params.id]);
      res.json({ ok: true });
    } catch (err) {
      sendDbError(res, err, 'Gagal menghapus data siswa.');
    }
  });

  // ── Visits Route (Transactional with Auto Medicine Deduction) ──────────────
  app.post('/api/visits', requireAuth, requireRole('admin', 'petugas'), async (req: AuthRequest, res) => {
    const body = req.body || {};
    if (!body.student_name || !body.complaint || !body.action) {
      res.status(400).json({ ok: false, error: 'Data kunjungan tidak lengkap.' });
      return;
    }

    try {
      const pool = await ensureDatabaseReady();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const id =
          typeof body.id === 'string' && body.id.startsWith('vis-')
            ? body.id
            : `vis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const visitDate = body.visit_date || new Date().toISOString();
        const qty = body.medicine_id ? Math.max(1, Number(body.medicine_qty) || 1) : null;

        if (body.medicine_id && qty) {
          const medRes = await client.query(
            'UPDATE uks_medicines SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id',
            [qty, body.medicine_id]
          );
          if (!medRes.rows[0]) {
            await client.query('ROLLBACK');
            res.status(400).json({ ok: false, error: 'Stok obat yang dipilih tidak mencukupi.' });
            return;
          }
        }

        const inserted = await client.query(
          `INSERT INTO uks_visits
            (id, source_report_id, student_id, student_nis, student_username, student_name, student_class, visit_date, complaint, temperature, blood_pressure, medication, medicine_id, medicine_qty, action, severity, status, staff_name, condition_notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
           RETURNING *`,
          [
            id,
            body.source_report_id || null,
            String(body.student_id || ''),
            String(body.student_nis || ''),
            body.student_username || body.student_nis || null,
            String(body.student_name),
            String(body.student_class || '-'),
            visitDate,
            String(body.complaint),
            String(body.temperature || '-'),
            String(body.blood_pressure || '-'),
            String(body.medication || ''),
            body.medicine_id || null,
            qty,
            String(body.action),
            body.severity || 'ringan',
            String(body.status || 'Sudah Ditangani'),
            String(body.staff_name || req.auth?.username || 'Petugas UKS'),
            String(body.condition_notes || ''),
          ]
        );

        const nextStudentStatus =
          body.status === 'Kembali ke Kelas' ? 'Sehat / Di Kelas' : String(body.status || 'Sudah Ditangani');
        await client.query(
          `UPDATE uks_students
           SET uks_status = $1, last_visit_date = $2
           WHERE id = $3 OR LOWER(nis) = LOWER($4)`,
          [nextStudentStatus, visitDate, String(body.student_id || ''), String(body.student_nis || '')]
        );

        await client.query('COMMIT');
        res.status(201).json({ ok: true, visit: mapVisitRow(inserted.rows[0]) });
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }
    } catch (err) {
      sendDbError(res, err, 'Gagal menyimpan catatan kunjungan.');
    }
  });

  // ── Self-Reports Two-Way Sync Routes ───────────────────────────────────────
  app.post('/api/self-reports', requireAuth, async (req: AuthRequest, res) => {
    const complaintType =
      typeof req.body?.complaintType === 'string' ? req.body.complaintType.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const urgency =
      req.body?.urgency === 'darurat' || req.body?.urgency === 'sedang'
        ? req.body.urgency
        : 'ringan';

    if (!complaintType || !description) {
      res.status(400).json({ ok: false, error: 'Jenis keluhan dan keterangan wajib diisi.' });
      return;
    }

    try {
      const pool = await ensureDatabaseReady();
      const auth = req.auth!;
      let studentId = String(req.body?.studentId || '');
      let studentNis = String(req.body?.studentNis || '');
      let studentUsername = String(req.body?.studentUsername || auth.username);
      let studentName = String(req.body?.studentName || '');
      let studentClass = String(req.body?.studentClass || '');

      if (auth.role === 'siswa') {
        const accRes = await pool.query('SELECT * FROM uks_accounts WHERE id = $1 LIMIT 1', [auth.id]);
        const acc = accRes.rows[0];
        const nisKey = String(acc?.nis || acc?.username || auth.username);
        const stuRes = await pool.query('SELECT * FROM uks_students WHERE LOWER(nis) = LOWER($1) LIMIT 1', [
          nisKey,
        ]);
        const stu = stuRes.rows[0];
        studentId = stu ? String(stu.id) : String(acc?.id || auth.id);
        studentNis = stu ? String(stu.nis) : nisKey;
        studentUsername = String(acc?.username || auth.username);
        studentName = stu ? String(stu.full_name) : String(acc?.full_name || 'Siswa');
        studentClass = stu ? String(stu.class_name) : 'X IPA 1';
      }

      const nowIso = new Date().toISOString();
      const uid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const reportId =
        typeof req.body?.id === 'string' && req.body.id.startsWith('sr-')
          ? req.body.id
          : `sr-${uid}`;
      const visitId =
        typeof req.body?.linkedVisitId === 'string' && req.body.linkedVisitId.startsWith('vis-')
          ? req.body.linkedVisitId
          : `vis-sr-${uid}`;
      const severity = urgency === 'darurat' ? 'berat' : urgency === 'sedang' ? 'sedang' : 'ringan';

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const repRes = await client.query(
          `INSERT INTO uks_self_reports
            (id, linked_visit_id, student_id, student_nis, student_username, student_name, student_class, complaint_type, description, urgency, status, staff_name, action, medication, condition_notes, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Menunggu','Menunggu Petugas UKS','Belum diperiksa petugas','Belum diperiksa petugas','',$11)
           RETURNING *`,
          [
            reportId,
            visitId,
            studentId,
            studentNis,
            studentUsername,
            studentName,
            studentClass,
            complaintType,
            description,
            urgency,
            nowIso,
          ]
        );

        const visRes = await client.query(
          `INSERT INTO uks_visits
            (id, source_report_id, student_id, student_nis, student_username, student_name, student_class, visit_date, complaint, temperature, blood_pressure, medication, action, severity, status, staff_name, condition_notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'-','-','Belum diperiksa petugas','Belum diperiksa petugas',$10,'Menunggu Pemeriksaan','Menunggu Petugas UKS','')
           RETURNING *`,
          [
            visitId,
            reportId,
            studentId,
            studentNis,
            studentUsername,
            studentName,
            studentClass,
            nowIso,
            `${complaintType} — ${description}`,
            severity,
          ]
        );

        await client.query(
          `UPDATE uks_students
           SET uks_status = 'Menunggu Pemeriksaan', last_visit_date = $1
           WHERE id = $2 OR LOWER(nis) = LOWER($3)`,
          [nowIso, studentId, studentNis]
        );

        await client.query('COMMIT');
        res.status(201).json({
          ok: true,
          report: mapSelfReportRow(repRes.rows[0]),
          visit: mapVisitRow(visRes.rows[0]),
        });
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }
    } catch (err) {
      sendDbError(res, err, 'Gagal mengirim laporan keluhan.');
    }
  });

  app.patch('/api/self-reports/:id', requireAuth, requireRole('admin', 'petugas'), async (req, res) => {
    const id = req.params.id;
    const status = req.body?.status === 'Menunggu' || req.body?.status === 'Diproses' ? req.body.status : 'Selesai';
    const details = req.body?.details || {};

    try {
      const pool = await ensureDatabaseReady();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const repFetch = await client.query('SELECT * FROM uks_self_reports WHERE id = $1 LIMIT 1', [id]);
        const target = repFetch.rows[0];
        if (!target) {
          await client.query('ROLLBACK');
          res.status(404).json({ ok: false, error: 'Laporan mandiri tidak ditemukan.' });
          return;
        }

        const mappedVisitStatus: UksStatus =
          details.uksStatus ||
          (status === 'Menunggu'
            ? 'Menunggu Pemeriksaan'
            : status === 'Diproses'
            ? 'Sedang Ditangani'
            : 'Selesai');

        const defaultAction =
          status === 'Menunggu'
            ? 'Belum diperiksa petugas'
            : status === 'Diproses'
            ? 'Sedang ditangani oleh petugas UKS'
            : 'Pemeriksaan & penanganan selesai';

        const resolvedAction = String(details.action || '').trim() || defaultAction;
        const resolvedStaff =
          String(details.staffName || '').trim() ||
          (status === 'Menunggu' ? 'Menunggu Petugas UKS' : 'Petugas UKS');
        const resolvedMedication = details.medication ? String(details.medication).trim() : null;
        const resolvedNotes =
          details.conditionNotes !== undefined ? String(details.conditionNotes).trim() : null;

        if (details.medicineId) {
          const qty = Math.max(1, Number(details.medicineQty) || 1);
          const medRes = await client.query(
            'UPDATE uks_medicines SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id',
            [qty, details.medicineId]
          );
          if (!medRes.rows[0]) {
            await client.query('ROLLBACK');
            res.status(400).json({ ok: false, error: 'Stok obat yang dipilih tidak mencukupi.' });
            return;
          }
        }

        const repUpdate = await client.query(
          `UPDATE uks_self_reports
           SET status = $1,
               staff_name = $2,
               action = $3,
               medication = COALESCE($4, medication),
               condition_notes = COALESCE($5, condition_notes)
           WHERE id = $6
           RETURNING *`,
          [status, resolvedStaff, resolvedAction, resolvedMedication, resolvedNotes, id]
        );

        const existingVisit = await client.query(
          'SELECT * FROM uks_visits WHERE source_report_id = $1 OR id = $2 LIMIT 1',
          [id, target.linked_visit_id || '']
        );

        if (existingVisit.rows[0]) {
          const v = existingVisit.rows[0];
          const nextMedication =
            resolvedMedication ||
            (status === 'Menunggu'
              ? 'Belum diperiksa petugas'
              : v.medication === 'Belum diperiksa petugas'
              ? 'Observasi & istirahat UKS'
              : v.medication);

          await client.query(
            `UPDATE uks_visits
             SET status = $1,
                 staff_name = $2,
                 action = $3,
                 medication = $4,
                 medicine_id = COALESCE($5, medicine_id),
                 medicine_qty = COALESCE($6, medicine_qty),
                 temperature = COALESCE(NULLIF($7, ''), temperature),
                 blood_pressure = COALESCE(NULLIF($8, ''), blood_pressure),
                 condition_notes = COALESCE($9, condition_notes)
             WHERE id = $10`,
            [
              mappedVisitStatus,
              resolvedStaff,
              resolvedAction,
              nextMedication,
              details.medicineId || null,
              details.medicineQty ? Number(details.medicineQty) : null,
              details.temperature || '',
              details.bloodPressure || '',
              resolvedNotes,
              v.id,
            ]
          );
        } else {
          const fallbackVisitId = target.linked_visit_id || `vis-${id}`;
          const severity =
            target.urgency === 'darurat' ? 'berat' : target.urgency === 'sedang' ? 'sedang' : 'ringan';
          await client.query(
            `INSERT INTO uks_visits
              (id, source_report_id, student_id, student_nis, student_username, student_name, student_class, visit_date, complaint, temperature, blood_pressure, medication, medicine_id, medicine_qty, action, severity, status, staff_name, condition_notes)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
            [
              fallbackVisitId,
              id,
              target.student_id,
              target.student_nis,
              target.student_username || target.student_nis,
              target.student_name,
              target.student_class,
              target.created_at,
              `${target.complaint_type} — ${target.description}`,
              details.temperature || '-',
              details.bloodPressure || '-',
              resolvedMedication ||
                (status === 'Menunggu' ? 'Belum diperiksa petugas' : 'Observasi & istirahat UKS'),
              details.medicineId || null,
              details.medicineQty ? Number(details.medicineQty) : null,
              resolvedAction,
              severity,
              mappedVisitStatus,
              resolvedStaff,
              resolvedNotes || '',
            ]
          );
        }

        const nextStudentStatus =
          mappedVisitStatus === 'Selesai' || mappedVisitStatus === 'Kembali ke Kelas'
            ? 'Sudah Ditangani'
            : mappedVisitStatus;
        await client.query(
          `UPDATE uks_students SET uks_status = $1 WHERE id = $2 OR LOWER(nis) = LOWER($3)`,
          [nextStudentStatus, target.student_id, target.student_nis]
        );

        await client.query('COMMIT');
        res.json({ ok: true, report: mapSelfReportRow(repUpdate.rows[0]) });
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }
    } catch (err) {
      sendDbError(res, err, 'Gagal memperbarui status laporan siswa.');
    }
  });

  // ── Medicines Routes (Admin & Petugas) ─────────────────────────────────────
  app.post('/api/medicines', requireAuth, requireRole('admin', 'petugas'), async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ ok: false, error: 'Nama obat atau alat P3K wajib diisi.' });
      return;
    }

    try {
      const pool = await ensureDatabaseReady();
      const dup = await pool.query('SELECT id FROM uks_medicines WHERE LOWER(name) = LOWER($1) LIMIT 1', [
        name,
      ]);
      if (dup.rows[0]) {
        res.status(409).json({ ok: false, error: `Item "${name}" sudah ada di inventaris UKS.` });
        return;
      }

      const id =
        typeof req.body?.id === 'string' && req.body.id.startsWith('med-')
          ? req.body.id
          : `med-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const inserted = await pool.query(
        `INSERT INTO uks_medicines (id, name, category, stock, unit, expiry_date, min_threshold, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING *`,
        [
          id,
          name,
          String(req.body?.category || 'Obat Oral'),
          Math.max(0, Number(req.body?.stock) || 0),
          String(req.body?.unit || 'tablet'),
          String(req.body?.expiryDate || new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0]),
          Number(req.body?.minThreshold) || 10,
          req.body?.notes ? String(req.body.notes).trim() : null,
        ]
      );
      res.status(201).json({ ok: true, medicine: mapMedicineRow(inserted.rows[0]) });
    } catch (err) {
      sendDbError(res, err, 'Gagal menambahkan obat baru.');
    }
  });

  app.patch('/api/medicines/:id', requireAuth, requireRole('admin', 'petugas'), async (req, res) => {
    const id = req.params.id;
    try {
      const pool = await ensureDatabaseReady();
      const existingRes = await pool.query('SELECT * FROM uks_medicines WHERE id = $1 LIMIT 1', [id]);
      const current = existingRes.rows[0];
      if (!current) {
        res.status(404).json({ ok: false, error: 'Item obat tidak ditemukan.' });
        return;
      }

      const updated = await pool.query(
        `UPDATE uks_medicines
         SET name = $1, category = $2, stock = $3, unit = $4, expiry_date = $5, min_threshold = $6, notes = $7
         WHERE id = $8
         RETURNING *`,
        [
          req.body?.name ?? current.name,
          req.body?.category ?? current.category,
          Math.max(0, Number(req.body?.stock ?? current.stock)),
          req.body?.unit ?? current.unit,
          req.body?.expiryDate ?? current.expiry_date,
          Number(req.body?.minThreshold ?? current.min_threshold),
          req.body?.notes !== undefined ? req.body.notes : current.notes,
          id,
        ]
      );
      res.json({ ok: true, medicine: mapMedicineRow(updated.rows[0]) });
    } catch (err) {
      sendDbError(res, err, 'Gagal memperbarui item obat.');
    }
  });

  app.post('/api/medicines/:id/adjust', requireAuth, requireRole('admin', 'petugas'), async (req, res) => {
    const delta = Number(req.body?.delta) || 0;
    try {
      const pool = await ensureDatabaseReady();
      const updated = await pool.query(
        `UPDATE uks_medicines
         SET stock = GREATEST(0, stock + $1)
         WHERE id = $2
         RETURNING *`,
        [delta, req.params.id]
      );
      if (!updated.rows[0]) {
        res.status(404).json({ ok: false, error: 'Item obat tidak ditemukan.' });
        return;
      }
      res.json({ ok: true, medicine: mapMedicineRow(updated.rows[0]) });
    } catch (err) {
      sendDbError(res, err, 'Gagal memperbarui stok obat.');
    }
  });

  app.delete('/api/medicines/:id', requireAuth, requireRole('admin', 'petugas'), async (req, res) => {
    try {
      const pool = await ensureDatabaseReady();
      await pool.query('DELETE FROM uks_medicines WHERE id = $1', [req.params.id]);
      res.json({ ok: true });
    } catch (err) {
      sendDbError(res, err, 'Gagal menghapus item obat.');
    }
  });

  // ── Reset Demo Data (Admin Only) ───────────────────────────────────────────
  app.post('/api/admin/reset-demo', requireAuth, requireRole('admin'), async (_req, res) => {
    try {
      const pool = await ensureDatabaseReady();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await seedDefaultData(client, true);
        await client.query('COMMIT');
        res.json({ ok: true });
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }
    } catch (err) {
      sendDbError(res, err, 'Gagal mereset data demo.');
    }
  });

  return app;
}
