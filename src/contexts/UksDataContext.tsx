import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  StudentRecord,
  VisitRecord,
  SelfReportRequest,
  UksStatus,
  MedicineItem,
  AccountUser,
} from '../types/uks';
import { MOCK_STUDENTS, INITIAL_VISITS, INITIAL_SELF_REPORTS } from '../data/mockStudents';
import { MOCK_MEDICINES } from '../data/mockMedicines';
import { useAuth } from './AuthContext';
import { apiRequest } from '../lib/apiClient';

export const UKS_STORAGE_KEYS = {
  students: 'sanaschola_students_v2',
  visits: 'sanaschola_visits_v2',
  selfReports: 'sanaschola_self_reports_v2',
  medicines: 'sanaschola_medicines_v2',
};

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
  visits: VisitRecord[];
  selfReports: SelfReportRequest[];
  medicines: MedicineItem[];
  lastSyncedAt: Date;
  addStudent: (student: Omit<StudentRecord, 'id'>) => { ok: boolean; error?: string; student?: StudentRecord };
  updateStudent: (id: string, updates: Partial<StudentRecord>) => { ok: boolean; error?: string };
  deleteStudent: (id: string) => void;
  addVisit: (visit: Omit<VisitRecord, 'id'>) => VisitRecord;
  addSelfReport: (
    report: Omit<SelfReportRequest, 'id' | 'status' | 'createdAt'>
  ) => { report: SelfReportRequest; visit: VisitRecord };
  updateSelfReportStatus: (
    id: string,
    status: SelfReportRequest['status'],
    details?: SelfReportProcessDetails
  ) => void;
  ensureStudentForAccount: (params: { nis: string; fullName: string; phone?: string }) => StudentRecord;
  addMedicine: (item: Omit<MedicineItem, 'id'>) => { ok: boolean; error?: string; medicine?: MedicineItem };
  updateMedicine: (id: string, updates: Partial<MedicineItem>) => void;
  adjustMedicineStock: (id: string, delta: number) => void;
  deleteMedicine: (id: string) => void;
  refreshData: () => void;
  resetDemoData: () => void;
}

const UksDataContext = createContext<UksDataContextType | undefined>(undefined);

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw);
  } catch {
    localStorage.setItem(key, JSON.stringify(fallback));
    return fallback;
  }
}

export function UksDataProvider({ children }: { children: React.ReactNode }) {
  const { account, backendMode, setAccountsFromServer } = useAuth();

  const [students, setStudents] = useState<StudentRecord[]>(() =>
    loadFromStorage<StudentRecord[]>(UKS_STORAGE_KEYS.students, MOCK_STUDENTS)
  );
  const [visits, setVisits] = useState<VisitRecord[]>(() =>
    loadFromStorage<VisitRecord[]>(UKS_STORAGE_KEYS.visits, INITIAL_VISITS)
  );
  const [selfReports, setSelfReports] = useState<SelfReportRequest[]>(() =>
    loadFromStorage<SelfReportRequest[]>(UKS_STORAGE_KEYS.selfReports, INITIAL_SELF_REPORTS)
  );
  const [medicines, setMedicines] = useState<MedicineItem[]>(() =>
    loadFromStorage<MedicineItem[]>(UKS_STORAGE_KEYS.medicines, MOCK_MEDICINES)
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());

  const fetchServerBootstrap = useCallback(async () => {
    if (backendMode !== 'postgres' || !account) return;
    try {
      const res = await apiRequest<{
        ok: boolean;
        students: StudentRecord[];
        visits: VisitRecord[];
        selfReports: SelfReportRequest[];
        medicines: MedicineItem[];
        accounts: AccountUser[];
      }>('/api/data/bootstrap');

      if (res.ok) {
        setStudents(res.data.students || []);
        setVisits(res.data.visits || []);
        setSelfReports(res.data.selfReports || []);
        setMedicines(res.data.medicines || []);
        if (Array.isArray(res.data.accounts)) {
          setAccountsFromServer(res.data.accounts);
        }
        setLastSyncedAt(new Date());
      }
    } catch (err) {
      console.error('Failed syncing data from PostgreSQL:', err);
    }
  }, [backendMode, account, setAccountsFromServer]);

  const refreshData = useCallback(() => {
    if (backendMode === 'postgres') {
      void fetchServerBootstrap();
      return;
    }
    setStudents(loadFromStorage<StudentRecord[]>(UKS_STORAGE_KEYS.students, MOCK_STUDENTS));
    setVisits(loadFromStorage<VisitRecord[]>(UKS_STORAGE_KEYS.visits, INITIAL_VISITS));
    setSelfReports(loadFromStorage<SelfReportRequest[]>(UKS_STORAGE_KEYS.selfReports, INITIAL_SELF_REPORTS));
    setMedicines(loadFromStorage<MedicineItem[]>(UKS_STORAGE_KEYS.medicines, MOCK_MEDICINES));
    setLastSyncedAt(new Date());
  }, [backendMode, fetchServerBootstrap]);

  // Hydrate PostgreSQL data whenever user logs in or switches to postgres mode
  useEffect(() => {
    if (backendMode === 'postgres') {
      if (account) {
        void fetchServerBootstrap();
      } else {
        setStudents([]);
        setVisits([]);
        setSelfReports([]);
        setMedicines([]);
      }
    } else {
      setStudents(loadFromStorage<StudentRecord[]>(UKS_STORAGE_KEYS.students, MOCK_STUDENTS));
      setVisits(loadFromStorage<VisitRecord[]>(UKS_STORAGE_KEYS.visits, INITIAL_VISITS));
      setSelfReports(
        loadFromStorage<SelfReportRequest[]>(UKS_STORAGE_KEYS.selfReports, INITIAL_SELF_REPORTS)
      );
      setMedicines(loadFromStorage<MedicineItem[]>(UKS_STORAGE_KEYS.medicines, MOCK_MEDICINES));
    }
  }, [backendMode, account?.id, fetchServerBootstrap]);

  // Multi-tab real-time sync via storage event in local mode
  useEffect(() => {
    if (backendMode !== 'local') return;
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || Object.values(UKS_STORAGE_KEYS).includes(event.key)) {
        refreshData();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [backendMode, refreshData]);

  useEffect(() => {
    if (backendMode !== 'local') return;
    try {
      localStorage.setItem(UKS_STORAGE_KEYS.students, JSON.stringify(students));
    } catch (e) {
      console.error('Failed saving students:', e);
    }
  }, [students, backendMode]);

  useEffect(() => {
    if (backendMode !== 'local') return;
    try {
      localStorage.setItem(UKS_STORAGE_KEYS.visits, JSON.stringify(visits));
      localStorage.setItem('sanaschola_visits', JSON.stringify(visits));
    } catch (e) {
      console.error('Failed saving visits:', e);
    }
  }, [visits, backendMode]);

  useEffect(() => {
    if (backendMode !== 'local') return;
    try {
      localStorage.setItem(UKS_STORAGE_KEYS.selfReports, JSON.stringify(selfReports));
    } catch (e) {
      console.error('Failed saving self reports:', e);
    }
  }, [selfReports, backendMode]);

  useEffect(() => {
    if (backendMode !== 'local') return;
    try {
      localStorage.setItem(UKS_STORAGE_KEYS.medicines, JSON.stringify(medicines));
    } catch (e) {
      console.error('Failed saving medicines:', e);
    }
  }, [medicines, backendMode]);

  const addStudent = (studentData: Omit<StudentRecord, 'id'>) => {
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

    setStudents((prev) => [created, ...prev]);
    setLastSyncedAt(new Date());

    if (backendMode === 'postgres') {
      void apiRequest('/api/students', {
        method: 'POST',
        body: JSON.stringify(created),
      }).then((res) => {
        if (!res.ok) void fetchServerBootstrap();
      });
    }

    return { ok: true, student: created };
  };

  const updateStudent = (id: string, updates: Partial<StudentRecord>) => {
    if (updates.nis) {
      const duplicate = students.some(
        (s) => s.id !== id && s.nis.toLowerCase() === updates.nis!.trim().toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: `NIS ${updates.nis} sudah digunakan siswa lain.` };
      }
    }
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
    setLastSyncedAt(new Date());

    if (backendMode === 'postgres') {
      void apiRequest(`/api/students/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }).then((res) => {
        if (!res.ok) void fetchServerBootstrap();
      });
    }

    return { ok: true };
  };

  const deleteStudent = (id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
    setLastSyncedAt(new Date());

    if (backendMode === 'postgres') {
      void apiRequest(`/api/students/${encodeURIComponent(id)}`, { method: 'DELETE' }).then((res) => {
        if (!res.ok) void fetchServerBootstrap();
      });
    }
  };

  const addVisit = (visitData: Omit<VisitRecord, 'id'>): VisitRecord => {
    const created: VisitRecord = {
      ...visitData,
      id: `vis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setVisits((prev) => [created, ...prev]);

    setStudents((prev) =>
      prev.map((s) =>
        s.id === visitData.student_id || s.nis === visitData.student_nis
          ? {
              ...s,
              uksStatus: (visitData.status === 'Kembali ke Kelas'
                ? 'Sehat / Di Kelas'
                : visitData.status) as UksStatus,
              lastVisitDate: visitData.visit_date,
            }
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

    if (backendMode === 'postgres') {
      void apiRequest('/api/visits', {
        method: 'POST',
        body: JSON.stringify(created),
      }).then((res) => {
        if (!res.ok) void fetchServerBootstrap();
      });
    }

    return created;
  };

  const addSelfReport = (
    reportData: Omit<SelfReportRequest, 'id' | 'status' | 'createdAt'>
  ): { report: SelfReportRequest; visit: VisitRecord } => {
    const nowIso = new Date().toISOString();
    const uid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const reportId = `sr-${uid}`;
    const visitId = `vis-sr-${uid}`;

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

    const createdVisit: VisitRecord = {
      id: visitId,
      source_report_id: reportId,
      student_id: reportData.studentId,
      student_nis: reportData.studentNis,
      student_username: reportData.studentUsername || reportData.studentNis,
      student_name: reportData.studentName,
      student_class: reportData.studentClass,
      visit_date: nowIso,
      complaint: `${reportData.complaintType} — ${reportData.description}`,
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

    setSelfReports((prev) => {
      const next = [createdReport, ...prev];
      if (backendMode === 'local') {
        try {
          localStorage.setItem(UKS_STORAGE_KEYS.selfReports, JSON.stringify(next));
        } catch {}
      }
      return next;
    });

    setVisits((prev) => {
      const next = [createdVisit, ...prev];
      if (backendMode === 'local') {
        try {
          localStorage.setItem(UKS_STORAGE_KEYS.visits, JSON.stringify(next));
          localStorage.setItem('sanaschola_visits', JSON.stringify(next));
        } catch {}
      }
      return next;
    });

    setStudents((prev) => {
      const next = prev.map((s) =>
        s.id === reportData.studentId || s.nis.toLowerCase() === reportData.studentNis.toLowerCase()
          ? {
              ...s,
              uksStatus: 'Menunggu Pemeriksaan' as UksStatus,
              lastVisitDate: nowIso,
            }
          : s
      );
      if (backendMode === 'local') {
        try {
          localStorage.setItem(UKS_STORAGE_KEYS.students, JSON.stringify(next));
        } catch {}
      }
      return next;
    });

    setLastSyncedAt(new Date());

    if (backendMode === 'postgres') {
      void apiRequest('/api/self-reports', {
        method: 'POST',
        body: JSON.stringify({
          ...reportData,
          id: reportId,
          linkedVisitId: visitId,
        }),
      }).then((res) => {
        if (!res.ok) void fetchServerBootstrap();
      });
    }

    return { report: createdReport, visit: createdVisit };
  };

  const updateSelfReportStatus = (
    id: string,
    status: SelfReportRequest['status'],
    details?: SelfReportProcessDetails
  ) => {
    const targetReport = selfReports.find((r) => r.id === id);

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
    const resolvedMedication = details?.medication?.trim();
    const resolvedNotes = details?.conditionNotes?.trim();

    setSelfReports((prev) => {
      const next = prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              staffName: resolvedStaff,
              action: resolvedAction,
              medication: resolvedMedication ?? r.medication,
              conditionNotes: resolvedNotes ?? r.conditionNotes,
            }
          : r
      );
      if (backendMode === 'local') {
        try {
          localStorage.setItem(UKS_STORAGE_KEYS.selfReports, JSON.stringify(next));
        } catch {}
      }
      return next;
    });

    setVisits((prev) => {
      let matched = false;
      const updated = prev.map((v) => {
        const isMatch =
          v.source_report_id === id ||
          (targetReport?.linkedVisitId && v.id === targetReport.linkedVisitId);
        if (!isMatch) return v;
        matched = true;
        return {
          ...v,
          status: mappedVisitStatus,
          staff_name: resolvedStaff,
          action: resolvedAction,
          medication:
            resolvedMedication ||
            (status === 'Menunggu'
              ? 'Belum diperiksa petugas'
              : v.medication === 'Belum diperiksa petugas'
              ? 'Observasi & istirahat UKS'
              : v.medication),
          medicine_id: details?.medicineId ?? v.medicine_id,
          medicine_qty: details?.medicineQty ?? v.medicine_qty,
          temperature: details?.temperature?.trim() || v.temperature,
          blood_pressure: details?.bloodPressure?.trim() || v.blood_pressure,
          condition_notes: resolvedNotes !== undefined ? resolvedNotes : v.condition_notes,
        };
      });

      let next = updated;
      if (!matched && targetReport) {
        const fallbackVisit: VisitRecord = {
          id: targetReport.linkedVisitId || `vis-${id}`,
          source_report_id: id,
          student_id: targetReport.studentId,
          student_nis: targetReport.studentNis,
          student_username: targetReport.studentUsername || targetReport.studentNis,
          student_name: targetReport.studentName,
          student_class: targetReport.studentClass,
          visit_date: targetReport.createdAt,
          complaint: `${targetReport.complaintType} — ${targetReport.description}`,
          temperature: details?.temperature?.trim() || '-',
          blood_pressure: details?.bloodPressure?.trim() || '-',
          medication:
            resolvedMedication ||
            (status === 'Menunggu' ? 'Belum diperiksa petugas' : 'Observasi & istirahat UKS'),
          medicine_id: details?.medicineId,
          medicine_qty: details?.medicineQty,
          action: resolvedAction,
          severity:
            targetReport.urgency === 'darurat'
              ? 'berat'
              : targetReport.urgency === 'sedang'
              ? 'sedang'
              : 'ringan',
          status: mappedVisitStatus,
          staff_name: resolvedStaff,
          condition_notes: resolvedNotes || '',
        };
        next = [fallbackVisit, ...updated];
      }

      if (backendMode === 'local') {
        try {
          localStorage.setItem(UKS_STORAGE_KEYS.visits, JSON.stringify(next));
          localStorage.setItem('sanaschola_visits', JSON.stringify(next));
        } catch {}
      }
      return next;
    });

    if (targetReport) {
      setStudents((prev) => {
        const next = prev.map((s) =>
          s.id === targetReport.studentId ||
          s.nis.toLowerCase() === targetReport.studentNis.toLowerCase()
            ? {
                ...s,
                uksStatus:
                  mappedVisitStatus === 'Selesai' || mappedVisitStatus === 'Kembali ke Kelas'
                    ? ('Sudah Ditangani' as UksStatus)
                    : mappedVisitStatus,
              }
            : s
        );
        if (backendMode === 'local') {
          try {
            localStorage.setItem(UKS_STORAGE_KEYS.students, JSON.stringify(next));
          } catch {}
        }
        return next;
      });
    }

    if (details?.medicineId) {
      const qtyToDeduct = Math.max(1, Number(details.medicineQty) || 1);
      setMedicines((prev) => {
        const next = prev.map((m) =>
          m.id === details.medicineId ? { ...m, stock: Math.max(0, m.stock - qtyToDeduct) } : m
        );
        if (backendMode === 'local') {
          try {
            localStorage.setItem(UKS_STORAGE_KEYS.medicines, JSON.stringify(next));
          } catch {}
        }
        return next;
      });
    }

    setLastSyncedAt(new Date());

    if (backendMode === 'postgres') {
      void apiRequest(`/api/self-reports/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, details }),
      }).then((res) => {
        if (!res.ok) void fetchServerBootstrap();
      });
    }
  };

  const ensureStudentForAccount = ({
    nis,
    fullName,
    phone,
  }: {
    nis: string;
    fullName: string;
    phone?: string;
  }): StudentRecord => {
    const existing = students.find((s) => s.nis.toLowerCase() === nis.trim().toLowerCase());
    if (existing) return existing;

    const created: StudentRecord = {
      id: `stu-${nis.trim()}`,
      nis: nis.trim(),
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
    setStudents((prev) => [created, ...prev]);
    setLastSyncedAt(new Date());
    return created;
  };

  const addMedicine = (item: Omit<MedicineItem, 'id'>) => {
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
    setMedicines((prev) => [created, ...prev]);
    setLastSyncedAt(new Date());

    if (backendMode === 'postgres') {
      void apiRequest('/api/medicines', {
        method: 'POST',
        body: JSON.stringify(created),
      }).then((res) => {
        if (!res.ok) void fetchServerBootstrap();
      });
    }

    return { ok: true, medicine: created };
  };

  const updateMedicine = (id: string, updates: Partial<MedicineItem>) => {
    setMedicines((prev) =>
      prev.map((m) =>
        m.id === id
          ? { ...m, ...updates, stock: Math.max(0, Number(updates.stock ?? m.stock)) }
          : m
      )
    );
    setLastSyncedAt(new Date());

    if (backendMode === 'postgres') {
      void apiRequest(`/api/medicines/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }).then((res) => {
        if (!res.ok) void fetchServerBootstrap();
      });
    }
  };

  const adjustMedicineStock = (id: string, delta: number) => {
    setMedicines((prev) =>
      prev.map((m) => (m.id === id ? { ...m, stock: Math.max(0, m.stock + delta) } : m))
    );
    setLastSyncedAt(new Date());

    if (backendMode === 'postgres') {
      void apiRequest(`/api/medicines/${encodeURIComponent(id)}/adjust`, {
        method: 'POST',
        body: JSON.stringify({ delta }),
      }).then((res) => {
        if (!res.ok) void fetchServerBootstrap();
      });
    }
  };

  const deleteMedicine = (id: string) => {
    setMedicines((prev) => prev.filter((m) => m.id !== id));
    setLastSyncedAt(new Date());

    if (backendMode === 'postgres') {
      void apiRequest(`/api/medicines/${encodeURIComponent(id)}`, { method: 'DELETE' }).then((res) => {
        if (!res.ok) void fetchServerBootstrap();
      });
    }
  };

  const resetDemoData = () => {
    if (backendMode === 'postgres') {
      void apiRequest('/api/admin/reset-demo', { method: 'POST' }).then(() => {
        void fetchServerBootstrap();
      });
      return;
    }

    localStorage.setItem(UKS_STORAGE_KEYS.students, JSON.stringify(MOCK_STUDENTS));
    localStorage.setItem(UKS_STORAGE_KEYS.visits, JSON.stringify(INITIAL_VISITS));
    localStorage.setItem('sanaschola_visits', JSON.stringify(INITIAL_VISITS));
    localStorage.setItem(UKS_STORAGE_KEYS.selfReports, JSON.stringify(INITIAL_SELF_REPORTS));
    localStorage.setItem(UKS_STORAGE_KEYS.medicines, JSON.stringify(MOCK_MEDICINES));
    setStudents(MOCK_STUDENTS);
    setVisits(INITIAL_VISITS);
    setSelfReports(INITIAL_SELF_REPORTS);
    setMedicines(MOCK_MEDICINES);
    setLastSyncedAt(new Date());
  };

  return (
    <UksDataContext.Provider
      value={{
        students,
        visits,
        selfReports,
        medicines,
        lastSyncedAt,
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
