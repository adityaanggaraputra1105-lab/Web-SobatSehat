import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  StudentRecord,
  VisitRecord,
  SelfReportRequest,
  UksStatus,
  MedicineItem,
} from '../types/uks';
import { MOCK_STUDENTS, INITIAL_VISITS, INITIAL_SELF_REPORTS } from '../data/mockStudents';
import { MOCK_MEDICINES } from '../data/mockMedicines';
import { useAuth } from './AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  buildDefaultVisitRows,
  deriveSelfReportsFromVisits,
  ensureInitialSeed,
  mapMedicineFromRow,
  mapMedicineToRow,
  mapStudentFromRow,
  mapStudentToRow,
  mapVisitFromRow,
  mapVisitToRow,
  VisitWithReportMeta,
} from '../lib/supabaseSync';

export type SyncConnectionStatus = 'online' | 'connecting' | 'unconfigured' | 'error';

export interface SelfReportProcessDetails {
  staffName?: string;
  action?: string;
  medication?: string;
  medicineId?: string;
  medicineQty?: number;
  conditionNotes?: string;
  temperature?: string;
  bloodPressure?: string;
  uksStatus?: UksStatus;
}

interface UksDataContextType {
  students: StudentRecord[];
  visits: VisitWithReportMeta[];
  selfReports: SelfReportRequest[];
  medicines: MedicineItem[];
  lastSyncedAt: Date;
  syncStatus: SyncConnectionStatus;
  realtimeConnected: boolean;
  syncError: string | null;
  addStudent: (
    student: Omit<StudentRecord, 'id'>
  ) => Promise<{ ok: boolean; error?: string; student?: StudentRecord }>;
  updateStudent: (
    id: string,
    updates: Partial<StudentRecord>
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteStudent: (id: string) => Promise<{ ok: boolean; error?: string }>;
  addVisit: (visit: Omit<VisitRecord, 'id'>) => Promise<{ ok: boolean; error?: string; visit?: VisitRecord }>;
  addSelfReport: (
    report: Omit<SelfReportRequest, 'id' | 'status' | 'createdAt'>
  ) => Promise<{ ok: boolean; error?: string; report?: SelfReportRequest; visit?: VisitRecord }>;
  updateSelfReportStatus: (
    id: string,
    status: SelfReportRequest['status'],
    details?: SelfReportProcessDetails
  ) => Promise<{ ok: boolean; error?: string }>;
  ensureStudentForAccount: (params: {
    nis: string;
    fullName: string;
    phone?: string;
  }) => Promise<StudentRecord>;
  addMedicine: (
    item: Omit<MedicineItem, 'id'>
  ) => Promise<{ ok: boolean; error?: string; medicine?: MedicineItem }>;
  updateMedicine: (
    id: string,
    updates: Partial<MedicineItem>
  ) => Promise<{ ok: boolean; error?: string }>;
  adjustMedicineStock: (id: string, delta: number) => Promise<{ ok: boolean; error?: string }>;
  deleteMedicine: (id: string) => Promise<{ ok: boolean; error?: string }>;
  refreshData: () => Promise<{ ok: boolean; error?: string }>;
  resetDemoData: () => Promise<{ ok: boolean; error?: string }>;
}

const UksDataContext = createContext<UksDataContextType | undefined>(undefined);

function buildInMemoryDefaultVisits(): VisitWithReportMeta[] {
  const reportById = new Map(INITIAL_SELF_REPORTS.map((r) => [r.id, r]));
  return INITIAL_VISITS.map((v) => {
    const linked = v.source_report_id ? reportById.get(v.source_report_id) : undefined;
    return {
      ...v,
      is_self_report: Boolean(linked || v.source_report_id),
      complaint_type: linked?.complaintType,
      description: linked?.description,
      urgency: linked?.urgency,
      report_status: linked?.status,
    };
  });
}

export function UksDataProvider({ children }: { children: React.ReactNode }) {
  const { refreshAccounts } = useAuth();

  const [students, setStudents] = useState<StudentRecord[]>(() =>
    isSupabaseConfigured ? [] : MOCK_STUDENTS
  );
  const [visits, setVisits] = useState<VisitWithReportMeta[]>(() =>
    isSupabaseConfigured ? [] : buildInMemoryDefaultVisits()
  );
  const [medicines, setMedicines] = useState<MedicineItem[]>(() =>
    isSupabaseConfigured ? [] : MOCK_MEDICINES
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());
  const [syncStatus, setSyncStatus] = useState<SyncConnectionStatus>(() =>
    isSupabaseConfigured ? 'connecting' : 'unconfigured'
  );
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const isFetchingRef = useRef(false);
  const tableTimersRef = useRef<Record<string, number>>({});

  const selfReports = useMemo(() => deriveSelfReportsFromVisits(visits), [visits]);

  const fetchStudents = useCallback(async (): Promise<boolean> => {
    if (!isSupabaseConfigured) return false;
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .order('nis', { ascending: true });
    if (error) {
      setSyncError(error.message);
      return false;
    }
    setStudents((data || []).map(mapStudentFromRow));
    return true;
  }, []);

  const fetchMedicines = useCallback(async (): Promise<boolean> => {
    if (!isSupabaseConfigured) return false;
    const { data, error } = await supabase
      .from('medicines')
      .select('*')
      .order('name', { ascending: true });
    if (error) {
      setSyncError(error.message);
      return false;
    }
    setMedicines((data || []).map(mapMedicineFromRow));
    return true;
  }, []);

  const fetchVisits = useCallback(async (): Promise<boolean> => {
    if (!isSupabaseConfigured) return false;
    const { data, error } = await supabase
      .from('visits')
      .select('*')
      .order('visit_date', { ascending: false });
    if (error) {
      setSyncError(error.message);
      return false;
    }
    setVisits((data || []).map(mapVisitFromRow));
    return true;
  }, []);

  const syncAllFromSupabase = useCallback(
    async (options?: { includeAccounts?: boolean; silent?: boolean }): Promise<{ ok: boolean; error?: string }> => {
      if (!isSupabaseConfigured) {
        setSyncStatus('unconfigured');
        return { ok: false, error: 'Konfigurasi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY belum diisi.' };
      }

      if (isFetchingRef.current && options?.silent) {
        return { ok: true };
      }
      isFetchingRef.current = true;

      try {
        const seedRes = await ensureInitialSeed();
        if (!seedRes.ok) {
          setSyncStatus('error');
          setSyncError(seedRes.error || 'Gagal menginisialisasi tabel Supabase.');
          return { ok: false, error: seedRes.error };
        }

        const [stuOk, medOk, visOk] = await Promise.all([
          fetchStudents(),
          fetchMedicines(),
          fetchVisits(),
          options?.includeAccounts !== false ? refreshAccounts() : Promise.resolve(),
        ]);

        if (!stuOk || !medOk || !visOk) {
          setSyncStatus('error');
          return { ok: false, error: 'Gagal memuat sebagian data dari Supabase.' };
        }

        setSyncStatus('online');
        setSyncError(null);
        setLastSyncedAt(new Date());
        return { ok: true };
      } catch (err: any) {
        const msg = err?.message || 'Koneksi ke Supabase terputus.';
        setSyncStatus('error');
        setSyncError(msg);
        return { ok: false, error: msg };
      } finally {
        isFetchingRef.current = false;
      }
    },
    [fetchStudents, fetchMedicines, fetchVisits, refreshAccounts]
  );

  const refreshData = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLastSyncedAt(new Date());
      return { ok: false, error: 'Supabase belum terkonfigurasi.' };
    }
    return syncAllFromSupabase({ includeAccounts: true, silent: false });
  }, [syncAllFromSupabase]);

  // Initial load + Supabase Realtime subscription + 5s silent background sync
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setSyncStatus('unconfigured');
      setRealtimeConnected(false);
      return;
    }

    let cancelled = false;
    void syncAllFromSupabase({ includeAccounts: true, silent: false });

    const scheduleTableSync = (table: string) => {
      if (cancelled) return;
      if (tableTimersRef.current[table]) {
        window.clearTimeout(tableTimersRef.current[table]);
      }
      tableTimersRef.current[table] = window.setTimeout(async () => {
        if (cancelled) return;
        let ok = true;
        if (table === 'visits') ok = await fetchVisits();
        else if (table === 'students') ok = await fetchStudents();
        else if (table === 'medicines') ok = await fetchMedicines();
        else if (table === 'accounts') await refreshAccounts();

        if (!cancelled && ok) {
          setSyncStatus('online');
          setSyncError(null);
          setLastSyncedAt(new Date());
        }
      }, 120);
    };

    const channel = supabase
      .channel('sanaschola-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public' },
        (payload) => {
          const table = payload.table;
          if (
            table === 'visits' ||
            table === 'students' ||
            table === 'medicines' ||
            table === 'accounts'
          ) {
            scheduleTableSync(table);
          }
        }
      )
      .subscribe((status) => {
        if (cancelled) return;
        if (status === 'SUBSCRIBED') {
          setRealtimeConnected(true);
          setSyncStatus('online');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtimeConnected(false);
        }
      });

    // Silent background auto-sync every 5 seconds as resilience backup
    const intervalId = window.setInterval(() => {
      if (!cancelled) {
        void syncAllFromSupabase({ includeAccounts: true, silent: true });
      }
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      for (const timerId of Object.values(tableTimersRef.current) as number[]) {
        window.clearTimeout(timerId);
      }
      tableTimersRef.current = {};
      void supabase.removeChannel(channel);
    };
  }, [syncAllFromSupabase, fetchVisits, fetchStudents, fetchMedicines, refreshAccounts]);

  // ============================================================================
  // CRUD Mutations -> Direct to Supabase
  // ============================================================================

  const addStudent = async (studentData: Omit<StudentRecord, 'id'>) => {
    const normalizedNis = studentData.nis.trim();
    if (!normalizedNis || !studentData.fullName.trim() || !studentData.className.trim()) {
      return { ok: false, error: 'NIS, Nama Lengkap, dan Kelas wajib diisi.' };
    }
    const exists = students.some((s) => s.nis.toLowerCase() === normalizedNis.toLowerCase());
    if (exists) {
      return { ok: false, error: `NIS ${normalizedNis} sudah terdaftar di database.` };
    }

    const created: StudentRecord = {
      ...studentData,
      id: `stu-${normalizedNis}-${Date.now().toString(36)}`,
      nis: normalizedNis,
      fullName: studentData.fullName.trim(),
      className: studentData.className.trim(),
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('students')
        .insert(mapStudentToRow(created))
        .select('*')
        .single();
      if (error) {
        return { ok: false, error: `Gagal menyimpan siswa ke Supabase: ${error.message}` };
      }
      const saved = mapStudentFromRow(data);
      setStudents((prev) => [saved, ...prev.filter((s) => s.id !== saved.id)]);
      setLastSyncedAt(new Date());
      return { ok: true, student: saved };
    }

    setStudents((prev) => [created, ...prev]);
    setLastSyncedAt(new Date());
    return { ok: true, student: created };
  };

  const updateStudent = async (id: string, updates: Partial<StudentRecord>) => {
    if (updates.nis) {
      const duplicate = students.some(
        (s) => s.id !== id && s.nis.toLowerCase() === updates.nis!.trim().toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: `NIS ${updates.nis} sudah digunakan siswa lain.` };
      }
    }

    const existing = students.find((s) => s.id === id);
    if (!existing) {
      return { ok: false, error: 'Data siswa tidak ditemukan.' };
    }

    const merged: StudentRecord = { ...existing, ...updates };

    if (isSupabaseConfigured) {
      const row = mapStudentToRow(merged);
      const { id: _ignoreId, ...updateCols } = row;
      const { data, error } = await supabase
        .from('students')
        .update(updateCols)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        return { ok: false, error: `Gagal memperbarui siswa di Supabase: ${error.message}` };
      }
      const saved = mapStudentFromRow(data);
      setStudents((prev) => prev.map((s) => (s.id === id ? saved : s)));
      setLastSyncedAt(new Date());
      return { ok: true };
    }

    setStudents((prev) => prev.map((s) => (s.id === id ? merged : s)));
    setLastSyncedAt(new Date());
    return { ok: true };
  };

  const deleteStudent = async (id: string) => {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('students').delete().eq('id', id);
      if (error) {
        return { ok: false, error: error.message };
      }
    }
    setStudents((prev) => prev.filter((s) => s.id !== id));
    setLastSyncedAt(new Date());
    return { ok: true };
  };

  const deductMedicineStockInSupabase = async (medicineId: string, qtyToDeduct: number) => {
    const { data: currentMed, error: fetchErr } = await supabase
      .from('medicines')
      .select('stock')
      .eq('id', medicineId)
      .maybeSingle();

    if (fetchErr || !currentMed) return;
    const nextStock = Math.max(0, Number(currentMed.stock || 0) - qtyToDeduct);
    await supabase.from('medicines').update({ stock: nextStock }).eq('id', medicineId);
    setMedicines((prev) =>
      prev.map((m) => (m.id === medicineId ? { ...m, stock: nextStock } : m))
    );
  };

  const addVisit = async (visitData: Omit<VisitRecord, 'id'>) => {
    const created: VisitWithReportMeta = {
      ...visitData,
      id: `vis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      is_self_report: Boolean(visitData.source_report_id),
    };

    const nextStudentStatus: UksStatus = (
      visitData.status === 'Kembali ke Kelas' ? 'Sehat / Di Kelas' : visitData.status
    ) as UksStatus;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('visits')
        .insert(mapVisitToRow(created))
        .select('*')
        .single();

      if (error) {
        return { ok: false, error: `Gagal mencatat kunjungan ke Supabase: ${error.message}` };
      }

      const savedVisit = mapVisitFromRow(data);
      setVisits((prev) => [savedVisit, ...prev.filter((v) => v.id !== savedVisit.id)]);

      // Update student UKS status in Supabase
      await supabase
        .from('students')
        .update({
          uks_status: nextStudentStatus,
          last_visit_date: visitData.visit_date,
        })
        .or(`id.eq.${visitData.student_id},nis.eq.${visitData.student_nis}`);

      setStudents((prev) =>
        prev.map((s) =>
          s.id === visitData.student_id || s.nis === visitData.student_nis
            ? { ...s, uksStatus: nextStudentStatus, lastVisitDate: visitData.visit_date }
            : s
        )
      );

      if (visitData.medicine_id) {
        const qtyToDeduct = Math.max(1, Number(visitData.medicine_qty) || 1);
        await deductMedicineStockInSupabase(visitData.medicine_id, qtyToDeduct);
      }

      setLastSyncedAt(new Date());
      return { ok: true, visit: savedVisit };
    }

    setVisits((prev) => [created, ...prev]);
    setStudents((prev) =>
      prev.map((s) =>
        s.id === visitData.student_id || s.nis === visitData.student_nis
          ? { ...s, uksStatus: nextStudentStatus, lastVisitDate: visitData.visit_date }
          : s
      )
    );
    if (visitData.medicine_id) {
      const qtyToDeduct = Math.max(1, Number(visitData.medicine_qty) || 1);
      setMedicines((prev) =>
        prev.map((m) =>
          m.id === visitData.medicine_id ? { ...m, stock: Math.max(0, m.stock - qtyToDeduct) } : m
        )
      );
    }
    setLastSyncedAt(new Date());
    return { ok: true, visit: created };
  };

  const addSelfReport = async (
    reportData: Omit<SelfReportRequest, 'id' | 'status' | 'createdAt'>
  ) => {
    const nowIso = new Date().toISOString();
    const uid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const reportId = `sr-${uid}`;
    const visitId = `vis-sr-${uid}`;

    const createdVisit: VisitWithReportMeta = {
      id: visitId,
      is_self_report: true,
      source_report_id: reportId,
      student_id: reportData.studentId,
      student_nis: reportData.studentNis,
      student_username: reportData.studentUsername || reportData.studentNis,
      student_name: reportData.studentName,
      student_class: reportData.studentClass,
      visit_date: nowIso,
      complaint_type: reportData.complaintType,
      description: reportData.description,
      complaint: `${reportData.complaintType} — ${reportData.description}`,
      urgency: reportData.urgency,
      report_status: 'Menunggu',
      temperature: '-',
      blood_pressure: '-',
      medication: 'Belum diperiksa petugas',
      action: 'Belum diperiksa petugas',
      severity:
        reportData.urgency === 'darurat'
          ? 'berat'
          : reportData.urgency === 'sedang'
          ? 'sedang'
          : 'ringan',
      status: 'Menunggu Pemeriksaan',
      staff_name: 'Menunggu Petugas UKS',
      condition_notes: '',
    };

    const createdReport: SelfReportRequest = {
      ...reportData,
      id: reportId,
      linkedVisitId: visitId,
      studentUsername: reportData.studentUsername || reportData.studentNis,
      status: 'Menunggu',
      action: 'Belum diperiksa petugas',
      medication: 'Belum diperiksa petugas',
      createdAt: nowIso,
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('visits')
        .insert(mapVisitToRow(createdVisit))
        .select('*')
        .single();

      if (error) {
        return { ok: false, error: `Gagal mengirim laporan ke Supabase: ${error.message}` };
      }

      const savedVisit = mapVisitFromRow(data);
      setVisits((prev) => [savedVisit, ...prev.filter((v) => v.id !== savedVisit.id)]);

      await supabase
        .from('students')
        .update({ uks_status: 'Menunggu Pemeriksaan', last_visit_date: nowIso })
        .or(`id.eq.${reportData.studentId},nis.eq.${reportData.studentNis}`);

      setStudents((prev) =>
        prev.map((s) =>
          s.id === reportData.studentId || s.nis.toLowerCase() === reportData.studentNis.toLowerCase()
            ? { ...s, uksStatus: 'Menunggu Pemeriksaan' as UksStatus, lastVisitDate: nowIso }
            : s
        )
      );

      setLastSyncedAt(new Date());
      return { ok: true, report: createdReport, visit: savedVisit };
    }

    setVisits((prev) => [createdVisit, ...prev]);
    setStudents((prev) =>
      prev.map((s) =>
        s.id === reportData.studentId || s.nis.toLowerCase() === reportData.studentNis.toLowerCase()
          ? { ...s, uksStatus: 'Menunggu Pemeriksaan' as UksStatus, lastVisitDate: nowIso }
          : s
      )
    );
    setLastSyncedAt(new Date());
    return { ok: true, report: createdReport, visit: createdVisit };
  };

  const updateSelfReportStatus = async (
    id: string,
    status: SelfReportRequest['status'],
    details?: SelfReportProcessDetails
  ) => {
    const targetVisit = visits.find((v) => v.source_report_id === id || v.id === id);

    const mappedVisitStatus: UksStatus =
      details?.uksStatus ||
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

    const resolvedAction = details?.action?.trim() || defaultAction;
    const resolvedStaff =
      details?.staffName?.trim() ||
      (status === 'Menunggu' ? 'Menunggu Petugas UKS' : 'Petugas UKS');
    const resolvedMedication =
      details?.medication?.trim() ||
      (status === 'Menunggu'
        ? 'Belum diperiksa petugas'
        : targetVisit?.medication === 'Belum diperiksa petugas'
        ? 'Observasi & istirahat UKS'
        : targetVisit?.medication || 'Observasi & istirahat UKS');
    const resolvedNotes = details?.conditionNotes?.trim();

    const updatedFields: Partial<VisitWithReportMeta> = {
      report_status: status,
      status: mappedVisitStatus,
      staff_name: resolvedStaff,
      action: resolvedAction,
      medication: resolvedMedication,
      medicine_id: details?.medicineId ?? targetVisit?.medicine_id,
      medicine_qty: details?.medicineQty ?? targetVisit?.medicine_qty,
      temperature: details?.temperature?.trim() || targetVisit?.temperature || '-',
      blood_pressure: details?.bloodPressure?.trim() || targetVisit?.blood_pressure || '-',
      condition_notes:
        resolvedNotes !== undefined ? resolvedNotes : targetVisit?.condition_notes || '',
    };

    const nextStudentUksStatus: UksStatus =
      mappedVisitStatus === 'Selesai' || mappedVisitStatus === 'Kembali ke Kelas'
        ? 'Sudah Ditangani'
        : mappedVisitStatus;

    if (isSupabaseConfigured && targetVisit) {
      const { data, error } = await supabase
        .from('visits')
        .update({
          report_status: updatedFields.report_status,
          status: updatedFields.status,
          staff_name: updatedFields.staff_name,
          action: updatedFields.action,
          medication: updatedFields.medication,
          medicine_id: updatedFields.medicine_id || null,
          medicine_qty: updatedFields.medicine_qty ?? null,
          temperature: updatedFields.temperature,
          blood_pressure: updatedFields.blood_pressure,
          condition_notes: updatedFields.condition_notes,
        })
        .eq('id', targetVisit.id)
        .select('*')
        .single();

      if (error) {
        return { ok: false, error: `Gagal memperbarui status keluhan: ${error.message}` };
      }

      const saved = mapVisitFromRow(data);
      setVisits((prev) => prev.map((v) => (v.id === saved.id ? saved : v)));

      await supabase
        .from('students')
        .update({ uks_status: nextStudentUksStatus })
        .or(`id.eq.${targetVisit.student_id},nis.eq.${targetVisit.student_nis}`);

      setStudents((prev) =>
        prev.map((s) =>
          s.id === targetVisit.student_id ||
          s.nis.toLowerCase() === targetVisit.student_nis.toLowerCase()
            ? { ...s, uksStatus: nextStudentUksStatus }
            : s
        )
      );

      if (details?.medicineId) {
        const qtyToDeduct = Math.max(1, Number(details.medicineQty) || 1);
        await deductMedicineStockInSupabase(details.medicineId, qtyToDeduct);
      }

      setLastSyncedAt(new Date());
      return { ok: true };
    }

    if (targetVisit) {
      setVisits((prev) =>
        prev.map((v) => (v.id === targetVisit.id ? { ...v, ...updatedFields } : v))
      );
      setStudents((prev) =>
        prev.map((s) =>
          s.id === targetVisit.student_id ||
          s.nis.toLowerCase() === targetVisit.student_nis.toLowerCase()
            ? { ...s, uksStatus: nextStudentUksStatus }
            : s
        )
      );
    }

    if (details?.medicineId) {
      const qtyToDeduct = Math.max(1, Number(details.medicineQty) || 1);
      setMedicines((prev) =>
        prev.map((m) =>
          m.id === details.medicineId ? { ...m, stock: Math.max(0, m.stock - qtyToDeduct) } : m
        )
      );
    }
    setLastSyncedAt(new Date());
    return { ok: true };
  };

  const ensureStudentForAccount = async ({
    nis,
    fullName,
    phone,
  }: {
    nis: string;
    fullName: string;
    phone?: string;
  }): Promise<StudentRecord> => {
    const cleanNis = nis.trim();
    const existing = students.find((s) => s.nis.toLowerCase() === cleanNis.toLowerCase());
    if (existing) return existing;

    const created: StudentRecord = {
      id: `stu-${cleanNis}`,
      nis: cleanNis,
      fullName: fullName.trim(),
      gender: 'L',
      age: 15,
      className: 'X IPA 1',
      grade: 'X',
      bloodType: 'O',
      guardianName: `Wali ${fullName.trim()}`,
      guardianPhone: phone?.trim() || '081200000000',
      allergies: [],
      chronicConditions: [],
      medicalSummary: 'Sehat (tidak ada riwayat penyakit kronis).',
      uksStatus: 'Sehat / Di Kelas',
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('students')
        .upsert(mapStudentToRow(created), { onConflict: 'nis', ignoreDuplicates: true })
        .select('*')
        .maybeSingle();

      if (!error && data) {
        const saved = mapStudentFromRow(data);
        setStudents((prev) => [saved, ...prev.filter((s) => s.nis !== saved.nis)]);
        return saved;
      }
    }

    setStudents((prev) => [created, ...prev]);
    setLastSyncedAt(new Date());
    return created;
  };

  const addMedicine = async (item: Omit<MedicineItem, 'id'>) => {
    const cleanName = item.name.trim();
    if (!cleanName) {
      return { ok: false, error: 'Nama obat atau alat P3K wajib diisi.' };
    }
    const duplicate = medicines.some((m) => m.name.toLowerCase() === cleanName.toLowerCase());
    if (duplicate) {
      return { ok: false, error: `Item "${cleanName}" sudah ada di inventaris UKS.` };
    }

    const created: MedicineItem = {
      ...item,
      id: `med-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      stock: Math.max(0, Number(item.stock) || 0),
      minThreshold: item.minThreshold || 10,
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('medicines')
        .insert(mapMedicineToRow(created))
        .select('*')
        .single();
      if (error) {
        return { ok: false, error: `Gagal menambahkan obat ke Supabase: ${error.message}` };
      }
      const saved = mapMedicineFromRow(data);
      setMedicines((prev) => [saved, ...prev.filter((m) => m.id !== saved.id)]);
      setLastSyncedAt(new Date());
      return { ok: true, medicine: saved };
    }

    setMedicines((prev) => [created, ...prev]);
    setLastSyncedAt(new Date());
    return { ok: true, medicine: created };
  };

  const updateMedicine = async (id: string, updates: Partial<MedicineItem>) => {
    const existing = medicines.find((m) => m.id === id);
    if (!existing) return { ok: false, error: 'Item obat tidak ditemukan.' };

    const merged: MedicineItem = {
      ...existing,
      ...updates,
      stock: Math.max(0, Number(updates.stock ?? existing.stock)),
    };

    if (isSupabaseConfigured) {
      const row = mapMedicineToRow(merged);
      const { id: _ignoreId, ...updateCols } = row;
      const { data, error } = await supabase
        .from('medicines')
        .update(updateCols)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        return { ok: false, error: `Gagal memperbarui stok obat di Supabase: ${error.message}` };
      }
      const saved = mapMedicineFromRow(data);
      setMedicines((prev) => prev.map((m) => (m.id === id ? saved : m)));
      setLastSyncedAt(new Date());
      return { ok: true };
    }

    setMedicines((prev) => prev.map((m) => (m.id === id ? merged : m)));
    setLastSyncedAt(new Date());
    return { ok: true };
  };

  const adjustMedicineStock = async (id: string, delta: number) => {
    const existing = medicines.find((m) => m.id === id);
    if (!existing) return { ok: false, error: 'Item obat tidak ditemukan.' };

    if (isSupabaseConfigured) {
      const { data: latestRow } = await supabase
        .from('medicines')
        .select('stock')
        .eq('id', id)
        .maybeSingle();

      const baseStock = latestRow ? Number(latestRow.stock) : existing.stock;
      const nextStock = Math.max(0, baseStock + delta);

      const { data, error } = await supabase
        .from('medicines')
        .update({ stock: nextStock })
        .eq('id', id)
        .select('*')
        .single();

      if (error) {
        return { ok: false, error: `Gagal mengubah stok di Supabase: ${error.message}` };
      }
      const saved = mapMedicineFromRow(data);
      setMedicines((prev) => prev.map((m) => (m.id === id ? saved : m)));
      setLastSyncedAt(new Date());
      return { ok: true };
    }

    setMedicines((prev) =>
      prev.map((m) => (m.id === id ? { ...m, stock: Math.max(0, m.stock + delta) } : m))
    );
    setLastSyncedAt(new Date());
    return { ok: true };
  };

  const deleteMedicine = async (id: string) => {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('medicines').delete().eq('id', id);
      if (error) {
        return { ok: false, error: error.message };
      }
    }
    setMedicines((prev) => prev.filter((m) => m.id !== id));
    setLastSyncedAt(new Date());
    return { ok: true };
  };

  const resetDemoData = async () => {
    if (isSupabaseConfigured) {
      const [stuRes, medRes, visRes] = await Promise.all([
        supabase.from('students').upsert(MOCK_STUDENTS.map(mapStudentToRow), { onConflict: 'nis' }),
        supabase.from('medicines').upsert(MOCK_MEDICINES.map(mapMedicineToRow), { onConflict: 'name' }),
        supabase.from('visits').upsert(buildDefaultVisitRows(), { onConflict: 'id' }),
      ]);

      const err = stuRes.error || medRes.error || visRes.error;
      if (err) {
        return { ok: false, error: err.message };
      }

      await syncAllFromSupabase({ includeAccounts: true, silent: false });
      return { ok: true };
    }

    setStudents(MOCK_STUDENTS);
    setVisits(buildInMemoryDefaultVisits());
    setMedicines(MOCK_MEDICINES);
    setLastSyncedAt(new Date());
    return { ok: true };
  };

  return (
    <UksDataContext.Provider
      value={{
        students,
        visits,
        selfReports,
        medicines,
        lastSyncedAt,
        syncStatus,
        realtimeConnected,
        syncError,
        addStudent,
        updateStudent,
        deleteStudent,
        addVisit,
        addSelfReport,
        updateSelfReportStatus,
        ensureStudentForAccount,
        addMedicine,
        updateMedicine,
        adjustMedicineStock,
        deleteMedicine,
        refreshData,
        resetDemoData,
      }}
    >
      {children}
    </UksDataContext.Provider>
  );
}

export function useUksData() {
  const ctx = useContext(UksDataContext);
  if (!ctx) {
    throw new Error('useUksData must be used within a UksDataProvider');
  }
  return ctx;
}
