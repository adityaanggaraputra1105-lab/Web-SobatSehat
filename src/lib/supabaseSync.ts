import { supabase, isSupabaseConfigured } from './supabase';
import {
  AccountUser,
  MedicineItem,
  SelfReportRequest,
  StudentRecord,
  UksStatus,
  VisitRecord,
} from '../types/uks';
import { MOCK_STUDENTS, INITIAL_VISITS, INITIAL_SELF_REPORTS } from '../data/mockStudents';
import { MOCK_MEDICINES } from '../data/mockMedicines';
import { hashPassword } from '../utils/authCrypto';

export const SESSION_STORAGE_KEY = 'sanaschola_session';

const LEGACY_LOCAL_DB_KEYS = [
  'sanaschola_accounts_v2',
  'sanaschola_active_session_v2',
  'sanaschola_students_v2',
  'sanaschola_visits_v2',
  'sanaschola_self_reports_v2',
  'sanaschola_medicines_v2',
  'sanaschola_visits',
];

export function clearLegacyLocalDatabaseKeys(): void {
  try {
    for (const key of LEGACY_LOCAL_DB_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

// ============================================================================
// Default Seed Builders
// ============================================================================

export function buildDefaultAccounts(): AccountUser[] {
  const adminHash = hashPassword('AdminUKS2026');
  const petugasHash = hashPassword('PetugasUKS2026');
  const siswaHash = hashPassword('Siswa2026');
  const baseDate = new Date(Date.now() - 30 * 86400000).toISOString();

  const staffAndAdmin: AccountUser[] = [
    {
      id: 'acc-admin-1',
      fullName: 'Dr. Hendra Wijaya',
      username: 'admin.uks',
      email: 'admin@sanaschola.id',
      phone: '081234567890',
      role: 'admin',
      passwordHash: adminHash,
      piketDays: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
      status: 'aktif',
      createdAt: baseDate,
    },
    {
      id: 'acc-admin-2',
      fullName: 'Dra. Ratna Sari, M.Pd',
      username: 'ratna.admin',
      email: 'ratna@sanaschola.id',
      phone: '081223344556',
      role: 'admin',
      passwordHash: adminHash,
      piketDays: ['Senin', 'Kamis'],
      status: 'aktif',
      createdAt: baseDate,
    },
    {
      id: 'acc-petugas-1',
      fullName: 'Siti Aminah, S.Kep',
      username: 'petugas.uks',
      email: 'petugas@sanaschola.id',
      phone: '081398765432',
      role: 'petugas',
      passwordHash: petugasHash,
      piketDays: ['Senin', 'Rabu', 'Jumat'],
      status: 'aktif',
      createdAt: baseDate,
    },
    {
      id: 'acc-petugas-2',
      fullName: 'Budi Santoso, S.Pd',
      username: 'budi.uks',
      email: 'budi.uks@sanaschola.id',
      phone: '081566778899',
      role: 'petugas',
      passwordHash: petugasHash,
      piketDays: ['Selasa', 'Kamis'],
      status: 'aktif',
      createdAt: baseDate,
    },
    {
      id: 'acc-petugas-3',
      fullName: 'Ns. Maya Kusuma',
      username: 'maya.uks',
      email: 'maya.uks@sanaschola.id',
      phone: '081711223344',
      role: 'petugas',
      passwordHash: petugasHash,
      piketDays: ['Senin', 'Selasa', 'Jumat'],
      status: 'aktif',
      createdAt: baseDate,
    },
  ];

  const studentAccounts: AccountUser[] = MOCK_STUDENTS.map((stu, idx) => ({
    id: `acc-${stu.nis}`,
    fullName: stu.fullName,
    username: stu.nis,
    nis: stu.nis,
    email:
      idx === 0
        ? 'raka.pratama@siswa.sanaschola.id'
        : idx === 1
        ? 'nadia.putri@siswa.sanaschola.id'
        : `${stu.nis}@siswa.sanaschola.id`,
    phone: stu.guardianPhone,
    role: 'siswa',
    passwordHash: siswaHash,
    status: 'aktif',
    createdAt: baseDate,
  }));

  return [...staffAndAdmin, ...studentAccounts];
}

// ============================================================================
// Row <-> Domain Mappers (accounts, students, medicines, visits)
// ============================================================================

export function mapAccountFromRow(row: Record<string, any>): AccountUser {
  return {
    id: String(row.id),
    fullName: String(row.full_name || ''),
    username: String(row.username || ''),
    nis: row.nis ? String(row.nis) : undefined,
    email: row.email ? String(row.email) : undefined,
    phone: row.phone ? String(row.phone) : undefined,
    role: row.role,
    passwordHash: String(row.password_hash || ''),
    piketDays: Array.isArray(row.piket_days) ? row.piket_days : undefined,
    status: row.status === 'nonaktif' ? 'nonaktif' : 'aktif',
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
  };
}

export function mapAccountToRow(acc: AccountUser): Record<string, any> {
  return {
    id: acc.id,
    full_name: acc.fullName,
    username: acc.username,
    nis: acc.nis || null,
    email: acc.email || null,
    phone: acc.phone || null,
    role: acc.role,
    password_hash: acc.passwordHash,
    piket_days: acc.piketDays || [],
    status: acc.status,
    created_at: acc.createdAt,
  };
}

export function mapStudentFromRow(row: Record<string, any>): StudentRecord {
  return {
    id: String(row.id),
    nis: String(row.nis),
    fullName: String(row.full_name),
    gender: row.gender === 'P' ? 'P' : 'L',
    age: Number(row.age) || 15,
    className: String(row.class_name || ''),
    grade: row.grade || 'X',
    bloodType: row.blood_type || 'O',
    guardianName: String(row.guardian_name || 'Wali Murid'),
    guardianPhone: String(row.guardian_phone || '-'),
    allergies: Array.isArray(row.allergies) ? row.allergies : [],
    chronicConditions: Array.isArray(row.chronic_conditions) ? row.chronic_conditions : [],
    medicalSummary: String(row.medical_summary || ''),
    uksStatus: (row.uks_status || 'Sehat / Di Kelas') as UksStatus,
    lastVisitDate: row.last_visit_date ? String(row.last_visit_date) : undefined,
  };
}

export function mapStudentToRow(stu: StudentRecord): Record<string, any> {
  return {
    id: stu.id,
    nis: stu.nis,
    full_name: stu.fullName,
    gender: stu.gender,
    age: stu.age,
    class_name: stu.className,
    grade: stu.grade,
    blood_type: stu.bloodType,
    guardian_name: stu.guardianName,
    guardian_phone: stu.guardianPhone,
    allergies: stu.allergies || [],
    chronic_conditions: stu.chronicConditions || [],
    medical_summary: stu.medicalSummary,
    uks_status: stu.uksStatus,
    last_visit_date: stu.lastVisitDate || null,
  };
}

export function mapMedicineFromRow(row: Record<string, any>): MedicineItem {
  return {
    id: String(row.id),
    name: String(row.name),
    category: row.category,
    stock: Number(row.stock) || 0,
    unit: row.unit,
    expiryDate: String(row.expiry_date || ''),
    minThreshold: Number(row.min_threshold) || 10,
    notes: row.notes ? String(row.notes) : undefined,
  };
}

export function mapMedicineToRow(med: MedicineItem): Record<string, any> {
  return {
    id: med.id,
    name: med.name,
    category: med.category,
    stock: med.stock,
    unit: med.unit,
    expiry_date: med.expiryDate,
    min_threshold: med.minThreshold,
    notes: med.notes || null,
  };
}

export interface VisitWithReportMeta extends VisitRecord {
  is_self_report?: boolean;
  complaint_type?: string;
  description?: string;
  urgency?: SelfReportRequest['urgency'];
  report_status?: SelfReportRequest['status'];
}

export function mapVisitFromRow(row: Record<string, any>): VisitWithReportMeta {
  return {
    id: String(row.id),
    is_self_report: Boolean(row.is_self_report || row.source_report_id),
    source_report_id: row.source_report_id ? String(row.source_report_id) : undefined,
    student_id: String(row.student_id || ''),
    student_nis: String(row.student_nis || ''),
    student_username: row.student_username ? String(row.student_username) : undefined,
    student_name: String(row.student_name || ''),
    student_class: String(row.student_class || ''),
    visit_date: row.visit_date ? String(row.visit_date) : new Date().toISOString(),
    complaint_type: row.complaint_type ? String(row.complaint_type) : undefined,
    description: row.description ? String(row.description) : undefined,
    complaint: String(row.complaint || ''),
    urgency: (row.urgency as SelfReportRequest['urgency']) || undefined,
    report_status: (row.report_status as SelfReportRequest['status']) || undefined,
    temperature: row.temperature ? String(row.temperature) : '-',
    blood_pressure: row.blood_pressure ? String(row.blood_pressure) : '-',
    medication: row.medication ? String(row.medication) : '',
    medicine_id: row.medicine_id ? String(row.medicine_id) : undefined,
    medicine_qty: row.medicine_qty != null ? Number(row.medicine_qty) : undefined,
    action: String(row.action || ''),
    severity: (row.severity as VisitRecord['severity']) || 'ringan',
    status: (row.status || 'Menunggu Pemeriksaan') as UksStatus,
    staff_name: String(row.staff_name || 'Menunggu Petugas UKS'),
    condition_notes: String(row.condition_notes || ''),
  };
}

export function mapVisitToRow(visit: VisitWithReportMeta): Record<string, any> {
  return {
    id: visit.id,
    is_self_report: Boolean(visit.is_self_report || visit.source_report_id),
    source_report_id: visit.source_report_id || null,
    student_id: visit.student_id,
    student_nis: visit.student_nis,
    student_username: visit.student_username || null,
    student_name: visit.student_name,
    student_class: visit.student_class,
    visit_date: visit.visit_date,
    complaint_type: visit.complaint_type || null,
    description: visit.description || null,
    complaint: visit.complaint,
    urgency: visit.urgency || 'ringan',
    report_status: visit.report_status || 'Menunggu',
    temperature: visit.temperature || '-',
    blood_pressure: visit.blood_pressure || '-',
    medication: visit.medication || '',
    medicine_id: visit.medicine_id || null,
    medicine_qty: visit.medicine_qty ?? null,
    action: visit.action || 'Belum diperiksa petugas',
    severity: visit.severity || 'ringan',
    status: visit.status,
    staff_name: visit.staff_name,
    condition_notes: visit.condition_notes || '',
  };
}

export function deriveSelfReportsFromVisits(visits: VisitWithReportMeta[]): SelfReportRequest[] {
  return visits
    .filter((v) => v.is_self_report || Boolean(v.source_report_id))
    .map((v) => {
      const [fallbackType, ...rest] = (v.complaint || '').split(' — ');
      const derivedStatus: SelfReportRequest['status'] =
        v.report_status ||
        (v.status === 'Menunggu Pemeriksaan'
          ? 'Menunggu'
          : v.status === 'Sedang Ditangani' || v.status === 'Sedang Istirahat di UKS'
          ? 'Diproses'
          : 'Selesai');

      const derivedUrgency: SelfReportRequest['urgency'] =
        v.urgency ||
        (v.severity === 'berat' ? 'darurat' : v.severity === 'sedang' ? 'sedang' : 'ringan');

      return {
        id: v.source_report_id || v.id,
        linkedVisitId: v.id,
        studentId: v.student_id,
        studentNis: v.student_nis,
        studentUsername: v.student_username || v.student_nis,
        studentName: v.student_name,
        studentClass: v.student_class,
        complaintType: v.complaint_type || fallbackType || 'Keluhan UKS',
        description: v.description ?? (rest.join(' — ') || v.complaint),
        urgency: derivedUrgency,
        status: derivedStatus,
        staffName: v.staff_name,
        action: v.action,
        medication: v.medication,
        conditionNotes: v.condition_notes,
        createdAt: v.visit_date,
      };
    });
}

export function buildDefaultVisitRows(): Record<string, any>[] {
  const reportById = new Map(INITIAL_SELF_REPORTS.map((r) => [r.id, r]));
  return INITIAL_VISITS.map((v) => {
    const linkedReport = v.source_report_id ? reportById.get(v.source_report_id) : undefined;
    return mapVisitToRow({
      ...v,
      is_self_report: Boolean(linkedReport || v.source_report_id),
      complaint_type: linkedReport?.complaintType,
      description: linkedReport?.description,
      urgency: linkedReport?.urgency,
      report_status: linkedReport?.status,
    });
  });
}

// ============================================================================
// Safe Concurrency-Proof Auto-Seeding (Upsert with onConflict)
// ============================================================================

let seedInFlight: Promise<{ ok: boolean; error?: string }> | null = null;

export async function ensureInitialSeed(): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: 'Supabase belum terkonfigurasi.' };
  }
  if (seedInFlight) return seedInFlight;

  seedInFlight = (async () => {
    try {
      const [accRes, stuRes, medRes, visRes] = await Promise.all([
        supabase.from('accounts').select('id', { count: 'exact', head: true }),
        supabase.from('students').select('id', { count: 'exact', head: true }),
        supabase.from('medicines').select('id', { count: 'exact', head: true }),
        supabase.from('visits').select('id', { count: 'exact', head: true }),
      ]);

      const firstError = accRes.error || stuRes.error || medRes.error || visRes.error;
      if (firstError) {
        return { ok: false, error: firstError.message };
      }

      const accCount = accRes.count ?? 0;
      const stuCount = stuRes.count ?? 0;
      const medCount = medRes.count ?? 0;
      const visCount = visRes.count ?? 0;

      if (stuCount === 0) {
        const studentRows = MOCK_STUDENTS.map(mapStudentToRow);
        const { error } = await supabase
          .from('students')
          .upsert(studentRows, { onConflict: 'nis', ignoreDuplicates: true });
        if (error) return { ok: false, error: error.message };
      }

      if (medCount === 0) {
        const medicineRows = MOCK_MEDICINES.map(mapMedicineToRow);
        const { error } = await supabase
          .from('medicines')
          .upsert(medicineRows, { onConflict: 'name', ignoreDuplicates: true });
        if (error) return { ok: false, error: error.message };
      }

      if (accCount === 0) {
        const accountRows = buildDefaultAccounts().map(mapAccountToRow);
        const { error } = await supabase
          .from('accounts')
          .upsert(accountRows, { onConflict: 'username', ignoreDuplicates: true });
        if (error) return { ok: false, error: error.message };
      }

      if (visCount === 0 && (stuCount === 0 || accCount === 0)) {
        const visitRows = buildDefaultVisitRows();
        const { error } = await supabase
          .from('visits')
          .upsert(visitRows, { onConflict: 'id', ignoreDuplicates: true });
        if (error) return { ok: false, error: error.message };
      }

      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Gagal melakukan inisialisasi data awal Supabase.' };
    } finally {
      seedInFlight = null;
    }
  })();

  return seedInFlight;
}
