import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ClipboardList,
  Clock,
  AlertTriangle,
  Stethoscope,
  ShieldCheck,
  UserSquare,
  LayoutDashboard,
  CheckCircle2,
  ClipboardPlus,
  Pill,
  RotateCcw,
  MessageCircle,
  FileText,
  Download,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { format, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { useAuth } from '../../contexts/AuthContext';
import { useUksData } from '../../contexts/UksDataContext';
import { SelfReportRequest, UksStatus, VisitRecord } from '../../types/uks';
import StudentPortal from './StudentPortal';
import AccountManagementPanel from '../../components/admin/AccountManagementPanel';
import StudentHealthDatabasePanel from '../../components/admin/StudentHealthDatabasePanel';
import MedicineInventoryPanel from '../../components/admin/MedicineInventoryPanel';
import MedicalLetterModal from '../../components/print/MedicalLetterModal';
import Toast, { ToastType } from '../../components/Toast';
import { buildParentWhatsAppUrl, downloadVisitsCsv } from '../../utils/waHelper';

type DashboardTab = 'overview' | 'accounts' | 'students' | 'medicines';

export default function Dashboard() {
  const { role, account, accounts, resetDemoAccounts } = useAuth();
  const { students, visits, selfReports, medicines, updateSelfReportStatus, resetDemoData } =
    useUksData();

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [letterVisit, setLetterVisit] = useState<VisitRecord | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // Modal tangani laporan mandiri siswa (sinkron dua arah dengan Portal Siswa)
  const [processingReport, setProcessingReport] = useState<SelfReportRequest | null>(null);
  const [processForm, setProcessForm] = useState({
    reportStatus: 'Selesai' as SelfReportRequest['status'],
    uksStatus: 'Selesai' as UksStatus,
    temperature: '36.7 °C',
    bloodPressure: '110/75 mmHg',
    action: 'Pemeriksaan fisik & istirahat di ruang UKS',
    medicineId: '',
    medicineQty: 1,
    medicationNote: '',
    conditionNotes: '',
  });

  // Filter Laporan & Rekapitulasi
  const [recapStartDate, setRecapStartDate] = useState('');
  const [recapEndDate, setRecapEndDate] = useState('');
  const [recapGrade, setRecapGrade] = useState('Semua');

  const [toast, setToast] = useState<{ message: string; type: ToastType; visible: boolean }>({
    message: '',
    type: 'success',
    visible: false,
  });

  const showToast = (message: string, type: ToastType = 'success') => {
    setToast({ message, type, visible: true });
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const stats = useMemo(() => {
    const todayVisits = visits.filter((v) => v.visit_date?.startsWith(todayStr)).length;
    const activeStaff = accounts.filter(
      (a) => (a.role === 'petugas' || a.role === 'admin') && a.status === 'aktif'
    ).length;
    const referralOrSevere = visits.filter(
      (v) => v.severity === 'berat' || v.status === 'Perlu Rujukan'
    ).length;
    return {
      totalStudents: students.length,
      todayVisits,
      activeStaff,
      referralOrSevere,
    };
  }, [students, visits, accounts, todayStr]);

  const phoneLookup = useMemo(() => {
    const map = new Map<string, string>();
    students.forEach((s) => {
      if (s.id) map.set(s.id, s.guardianPhone);
      if (s.nis) map.set(s.nis, s.guardianPhone);
    });
    return map;
  }, [students]);

  const topComplaintsChart = useMemo(() => {
    const buckets: Record<string, number> = {
      'Maag / Gastritis': 0,
      'Pusing / Lelah': 0,
      'Cedera Olahraga': 0,
      'Asma / Napas': 0,
      'Nyeri Haid': 0,
      'Demam / Flu': 0,
    };

    visits.forEach((v) => {
      const c = v.complaint.toLowerCase();
      if (c.includes('maag') || c.includes('ulu hati') || c.includes('gastritis')) {
        buckets['Maag / Gastritis'] += 1;
      } else if (
        c.includes('pusing') ||
        c.includes('lelah') ||
        c.includes('migrain') ||
        c.includes('anemia')
      ) {
        buckets['Pusing / Lelah'] += 1;
      } else if (c.includes('cedera') || c.includes('engkel') || c.includes('keseleo')) {
        buckets['Cedera Olahraga'] += 1;
      } else if (c.includes('asma') || c.includes('sesak')) {
        buckets['Asma / Napas'] += 1;
      } else if (c.includes('haid') || c.includes('dismenore')) {
        buckets['Nyeri Haid'] += 1;
      } else {
        buckets['Demam / Flu'] += 1;
      }
    });

    return Object.entries(buckets).map(([name, jumlah]) => ({ name, jumlah }));
  }, [visits]);

  const sortedVisits = useMemo(() => {
    return [...visits].sort(
      (a, b) => new Date(b.visit_date).getTime() - new Date(a.visit_date).getTime()
    );
  }, [visits]);

  const pendingReports = useMemo(() => {
    return selfReports.filter((r) => r.status !== 'Selesai');
  }, [selfReports]);

  const recapVisits = useMemo(() => {
    return sortedVisits.filter((v) => {
      const datePart = v.visit_date ? v.visit_date.slice(0, 10) : '';
      if (recapStartDate && datePart < recapStartDate) return false;
      if (recapEndDate && datePart > recapEndDate) return false;
      if (recapGrade !== 'Semua') {
        const classUpper = (v.student_class || '').toUpperCase().trim();
        const firstToken = classUpper.split(/\s+/)[0];
        if (firstToken !== recapGrade) return false;
      }
      return true;
    });
  }, [sortedVisits, recapStartDate, recapEndDate, recapGrade]);

  const lowMedicineAlerts = useMemo(() => {
    return medicines.filter((m) => m.stock < 10).length;
  }, [medicines]);

  if (role === 'siswa') {
    return <StudentPortal />;
  }

  const handleConfirmReset = async () => {
    const res = await resetDemoData();
    await resetDemoAccounts();
    setIsResetModalOpen(false);
    if (!res.ok) {
      showToast(res.error || 'Gagal mereset data demo ke Supabase.', 'error');
      return;
    }
    showToast('Data demo (90 siswa, stok obat, kunjungan & akun) berhasil dikembalikan.');
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold text-[#059669] uppercase tracking-widest mb-1">
            {role === 'admin' ? 'Panel Kontrol Administrator' : 'Panel Operasional Petugas UKS'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-black text-[#0F172A]">
            Halo, {account?.fullName || (role === 'admin' ? 'Administrator' : 'Petugas UKS')}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Ringkasan layanan kesehatan sekolah, antrean siswa, stok obat, dan rekap laporan terpusat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/app/new-visit"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#059669] hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition-colors shadow-sm"
          >
            <ClipboardPlus size={16} /> Catat Kunjungan
          </Link>
          {role === 'admin' && (
            <button
              type="button"
              onClick={() => setIsResetModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-xl text-xs font-bold transition-colors"
            >
              <RotateCcw size={15} /> Reset Data Demo
            </button>
          )}
          <div className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl flex items-center gap-2 text-xs font-bold text-slate-600">
            <Clock size={15} className="text-[#059669]" />
            <span>
              {new Date().toLocaleDateString('id-ID', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Tab Switcher (Admin & Petugas) */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-200/70 rounded-2xl w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
            activeTab === 'overview'
              ? 'bg-white text-[#0F172A] shadow-sm'
              : 'text-slate-600 hover:text-[#0F172A]'
          }`}
        >
          <LayoutDashboard size={16} className={activeTab === 'overview' ? 'text-[#059669]' : ''} />
          {role === 'admin' ? 'Ringkasan Statistik UKS' : 'Ringkasan & Layanan UKS'}
        </button>

        {role === 'admin' && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab('accounts')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                activeTab === 'accounts'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <ShieldCheck size={16} className={activeTab === 'accounts' ? 'text-[#059669]' : ''} />
              Manajemen Akun ({accounts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                activeTab === 'students'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <UserSquare size={16} className={activeTab === 'students' ? 'text-[#059669]' : ''} />
              Database Siswa ({students.length})
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('medicines')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
            activeTab === 'medicines'
              ? 'bg-white text-[#0F172A] shadow-sm'
              : 'text-slate-600 hover:text-[#0F172A]'
          }`}
        >
          <Pill size={16} className={activeTab === 'medicines' ? 'text-[#059669]' : ''} />
          Stok Obat & P3K ({medicines.length})
          {lowMedicineAlerts > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-extrabold tabular-nums">
              {lowMedicineAlerts} Menipis
            </span>
          )}
        </button>
      </div>

      {role === 'admin' && activeTab === 'accounts' ? (
        <AccountManagementPanel />
      ) : role === 'admin' && activeTab === 'students' ? (
        <StudentHealthDatabasePanel />
      ) : activeTab === 'medicines' ? (
        <MedicineInventoryPanel />
      ) : (
        <>
          {/* Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              icon={<Users className="text-[#059669]" size={20} />}
              label="Total Siswa Terdaftar"
              value={stats.totalStudents.toString()}
              sub="Profil kesehatan aktif"
            />
            <StatCard
              icon={<ClipboardList className="text-[#059669]" size={20} />}
              label="Kunjungan Hari Ini"
              value={stats.todayVisits.toString()}
              sub="Tercatat di UKS"
              highlight
            />
            <StatCard
              icon={<Stethoscope className="text-[#0F172A]" size={20} />}
              label="Petugas & Admin Aktif"
              value={stats.activeStaff.toString()}
              sub="Siaga layanan piket"
            />
            <StatCard
              icon={<AlertTriangle className="text-rose-600" size={20} />}
              label="Kasus Rujukan / Berat"
              value={stats.referralOrSevere.toString()}
              sub="Memerlukan tindak lanjut"
              urgent={stats.referralOrSevere > 0}
            />
          </div>

          {/* Chart + Student Self-Report Queue */}
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Bar Chart Keluhan Terbanyak Bulan Ini */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-display font-black text-[#0F172A]">
                    Keluhan Kesehatan Terbanyak Bulan Ini
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Distribusi keluhan kunjungan siswa yang ditangani di ruang UKS.
                  </p>
                </div>
                <span className="text-xs font-bold text-[#059669] bg-brand-50 px-3 py-1 rounded-lg tabular-nums">
                  {visits.length} Total Log
                </span>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topComplaintsChart}
                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                        fontWeight: 600,
                      }}
                    />
                    <Bar dataKey="jumlah" name="Jumlah Kasus" fill="#059669" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Antrean Lapor Mandiri Siswa */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="text-lg font-display font-black text-[#0F172A]">
                      Antrean Lapor Mandiri Siswa
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Permintaan izin ke UKS yang dikirim langsung dari Portal Siswa.
                    </p>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 tabular-nums">
                    {pendingReports.length} Aktif
                  </span>
                </div>

                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {pendingReports.length > 0 ? (
                    pendingReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#0F172A]">
                              {rep.studentName}{' '}
                              <span className="text-xs font-semibold text-slate-500">
                                ({rep.studentClass})
                              </span>
                            </p>
                            <p className="text-xs font-bold text-[#059669] mt-0.5">
                              {rep.complaintType}
                            </p>
                          </div>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                              rep.urgency === 'darurat'
                                ? 'bg-rose-100 text-rose-700'
                                : rep.urgency === 'sedang'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {rep.urgency}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{rep.description}</p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {rep.status === 'Menunggu' && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await updateSelfReportStatus(rep.id, 'Diproses', {
                                  staffName: account?.fullName || 'Petugas UKS',
                                  uksStatus: 'Sedang Ditangani',
                                });
                                if (res.ok) {
                                  showToast(
                                    `Laporan ${rep.studentName} sedang ditangani & disinkronkan ke Portal Siswa.`
                                  );
                                } else {
                                  showToast(res.error || 'Gagal memperbarui status keluhan', 'error');
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-bold hover:bg-slate-800"
                            >
                              Proses Sekarang
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setProcessingReport(rep);
                              setProcessForm({
                                reportStatus: rep.status === 'Menunggu' ? 'Diproses' : 'Selesai',
                                uksStatus: rep.status === 'Menunggu' ? 'Sedang Ditangani' : 'Selesai',
                                temperature: '36.7 °C',
                                bloodPressure: '110/75 mmHg',
                                action: rep.action && rep.action !== 'Belum diperiksa petugas'
                                  ? rep.action
                                  : 'Pemeriksaan & istirahat di ruang UKS',
                                medicineId: '',
                                medicineQty: 1,
                                medicationNote:
                                  rep.medication && rep.medication !== 'Belum diperiksa petugas'
                                    ? rep.medication
                                    : '',
                                conditionNotes: rep.conditionNotes || '',
                              });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[#0F172A] text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-1"
                          >
                            <Stethoscope size={13} className="text-[#059669]" /> Tangani & Catat Medis
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await updateSelfReportStatus(rep.id, 'Selesai', {
                                staffName: account?.fullName || 'Petugas UKS',
                                uksStatus: 'Selesai',
                              });
                              if (res.ok) {
                                showToast(
                                  `Laporan ${rep.studentName} ditandai selesai & diperbarui di Portal Siswa.`
                                );
                              } else {
                                showToast(res.error || 'Gagal menyelesaikan keluhan', 'error');
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-brand-50 text-[#059669] border border-brand-200 text-xs font-bold hover:bg-brand-100 inline-flex items-center gap-1"
                          >
                            <CheckCircle2 size={13} /> Tandai Selesai
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 text-slate-400 text-sm">
                      Tidak ada laporan mandiri yang menunggu saat ini.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Kunjungan Terakhir UKS + WA & Printable Letter */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-display font-black text-[#0F172A]">
                  Kunjungan Terakhir UKS
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Log pemeriksaan medis terbaru siswa beserta tombol WA Wali Murid & cetak surat resmi.
                </p>
              </div>
              <Link to="/app/visits" className="text-xs font-bold text-[#059669] hover:underline shrink-0">
                Lihat Semua Kunjungan
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full w-full text-left">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                    <th className="px-6 py-3.5 whitespace-nowrap">Waktu</th>
                    <th className="px-6 py-3.5 whitespace-nowrap">Siswa</th>
                    <th className="px-6 py-3.5 whitespace-nowrap">Keluhan & Obat</th>
                    <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                    <th className="px-6 py-3.5 text-right whitespace-nowrap">Layanan Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {sortedVisits.slice(0, 6).map((v) => {
                    const guardianPhone =
                      phoneLookup.get(v.student_id) ||
                      phoneLookup.get(v.student_nis || '') ||
                      '';
                    return (
                      <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-6 py-4 text-xs font-semibold text-slate-500 whitespace-nowrap tabular-nums">
                          {(() => {
                            try {
                              return format(parseISO(v.visit_date), 'dd MMM · HH:mm', {
                                locale: idLocale,
                              });
                            } catch {
                              return '-';
                            }
                          })()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <p className="font-bold text-[#0F172A]">{v.student_name}</p>
                          <p className="text-xs text-slate-500">{v.student_class}</p>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap max-w-[240px]">
                          <p className="font-semibold text-[#0F172A] truncate">{v.complaint}</p>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {v.action}
                            {v.medication ? ` · ${v.medication}` : ''}
                          </p>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                              v.severity === 'berat' || v.status === 'Perlu Rujukan'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : v.status === 'Menunggu Pemeriksaan'
                                ? 'bg-amber-100 text-amber-800 border-amber-300'
                                : v.status === 'Sedang Ditangani' || v.status === 'Sedang Istirahat di UKS'
                                ? 'bg-sky-50 text-sky-800 border-sky-200'
                                : v.severity === 'sedang'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-brand-50 text-[#059669] border-brand-200'
                            }`}
                          >
                            {v.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <a
                              href={buildParentWhatsAppUrl({
                                guardianPhone,
                                studentName: v.student_name,
                                studentClass: v.student_class,
                                visitDate: v.visit_date,
                                complaint: v.complaint,
                                action: v.action,
                                medication: v.medication,
                                status: v.status,
                              })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-brand-700 text-white text-xs font-bold transition-colors"
                            >
                              <MessageCircle size={13} /> Kirim Info ke WA Orang Tua
                            </a>
                            <button
                              type="button"
                              onClick={() => setLetterVisit(v)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#0F172A] text-xs font-bold transition-colors"
                            >
                              <FileText size={13} className="text-[#059669]" /> Buat Surat Izin / Rujukan
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Laporan & Rekapitulasi + CSV Export */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-50 text-[#059669] flex items-center justify-center shrink-0">
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-display font-black text-[#0F172A]">
                    Laporan & Rekapitulasi
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Filter kunjungan berdasarkan rentang tanggal & jenjang kelas, lalu ekspor ke Excel/Google Sheets.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  downloadVisitsCsv(recapVisits, 'Rekapitulasi_Kunjungan_UKS');
                  showToast(`Berhasil mengekspor ${recapVisits.length} data kunjungan (.CSV).`);
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#059669] hover:bg-brand-700 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors shadow-sm shrink-0"
              >
                <Download size={16} /> Download Laporan (.CSV)
              </button>
            </div>

            <div className="p-6 bg-[#F8FAFC] border-b border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Dari Tanggal</label>
                <input
                  type="date"
                  value={recapStartDate}
                  onChange={(e) => setRecapStartDate(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Sampai Tanggal</label>
                <input
                  type="date"
                  value={recapEndDate}
                  onChange={(e) => setRecapEndDate(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Filter Jenjang / Kelas</label>
                <select
                  value={recapGrade}
                  onChange={(e) => setRecapGrade(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-[#0F172A]"
                >
                  <option value="Semua">Semua Kelas (VII – XII)</option>
                  <option value="VII">Kelas VII</option>
                  <option value="VIII">Kelas VIII</option>
                  <option value="IX">Kelas IX</option>
                  <option value="X">Kelas X</option>
                  <option value="XI">Kelas XI</option>
                  <option value="XII">Kelas XII</option>
                </select>
              </div>
            </div>

            <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
              <div className="flex flex-wrap items-center gap-6 tabular-nums">
                <span className="font-semibold text-slate-600">
                  Hasil Filter:{' '}
                  <strong className="text-[#0F172A]">{recapVisits.length} Kunjungan</strong>
                </span>
                <span className="font-semibold text-slate-600">
                  Sedang di UKS:{' '}
                  <strong className="text-amber-700">
                    {recapVisits.filter((v) => v.status === 'Sedang Istirahat di UKS').length}
                  </strong>
                </span>
                <span className="font-semibold text-slate-600">
                  Perlu Rujukan:{' '}
                  <strong className="text-rose-700">
                    {recapVisits.filter((v) => v.status === 'Perlu Rujukan' || v.severity === 'berat').length}
                  </strong>
                </span>
              </div>
              {(recapStartDate || recapEndDate || recapGrade !== 'Semua') && (
                <button
                  type="button"
                  onClick={() => {
                    setRecapStartDate('');
                    setRecapEndDate('');
                    setRecapGrade('Semua');
                  }}
                  className="text-xs font-bold text-[#059669] hover:underline"
                >
                  Reset Filter Rekap
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* Printable Letter Modal */}
      <MedicalLetterModal visit={letterVisit} onClose={() => setLetterVisit(null)} />

      {/* Modal Penanganan Laporan Mandiri Siswa */}
      {processingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setProcessingReport(null)}
          />
          <div className="relative w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-7 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-extrabold text-[#059669] uppercase tracking-wider">
                  Penanganan Keluhan Siswa
                </p>
                <h3 className="text-lg font-display font-black text-[#0F172A] mt-0.5">
                  {processingReport.studentName} ({processingReport.studentClass})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {processingReport.complaintType} — {processingReport.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProcessingReport(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-400"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const selectedMed = medicines.find((m) => m.id === processForm.medicineId);
                if (selectedMed && processForm.medicineQty > selectedMed.stock) {
                  showToast(
                    `Stok ${selectedMed.name} tersisa ${selectedMed.stock} ${selectedMed.unit}.`,
                    'error'
                  );
                  return;
                }
                const medLabel = selectedMed
                  ? `${selectedMed.name} (${processForm.medicineQty} ${selectedMed.unit})${
                      processForm.medicationNote.trim() ? ` · ${processForm.medicationNote.trim()}` : ''
                    }`
                  : processForm.medicationNote.trim() || undefined;

                const res = await updateSelfReportStatus(processingReport.id, processForm.reportStatus, {
                  staffName: account?.fullName || 'Petugas UKS',
                  uksStatus: processForm.uksStatus,
                  temperature: processForm.temperature,
                  bloodPressure: processForm.bloodPressure,
                  action: processForm.action,
                  medication: medLabel,
                  medicineId: selectedMed?.id,
                  medicineQty: selectedMed ? processForm.medicineQty : undefined,
                  conditionNotes: processForm.conditionNotes,
                });

                if (!res.ok) {
                  showToast(res.error || 'Gagal menyimpan penanganan ke Supabase', 'error');
                  return;
                }

                showToast(
                  `Penanganan ${processingReport.studentName} disimpan & tersinkron ke riwayat siswa.`
                );
                setProcessingReport(null);
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Status Penanganan
                  </label>
                  <select
                    value={processForm.uksStatus}
                    onChange={(e) => {
                      const val = e.target.value as UksStatus;
                      setProcessForm({
                        ...processForm,
                        uksStatus: val,
                        reportStatus: val === 'Sedang Ditangani' || val === 'Sedang Istirahat di UKS' ? 'Diproses' : 'Selesai',
                      });
                    }}
                    className="w-full px-3 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                  >
                    <option value="Sedang Ditangani">Sedang Ditangani</option>
                    <option value="Sedang Istirahat di UKS">Sedang Istirahat di UKS</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Kembali ke Kelas">Kembali ke Kelas</option>
                    <option value="Perlu Rujukan">Perlu Rujukan</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Suhu</label>
                    <input
                      type="text"
                      value={processForm.temperature}
                      onChange={(e) => setProcessForm({ ...processForm, temperature: e.target.value })}
                      className="w-full px-2.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-xs font-mono font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Tensi</label>
                    <input
                      type="text"
                      value={processForm.bloodPressure}
                      onChange={(e) => setProcessForm({ ...processForm, bloodPressure: e.target.value })}
                      className="w-full px-2.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-xs font-mono font-semibold"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tindakan Petugas UKS *
                </label>
                <input
                  type="text"
                  required
                  value={processForm.action}
                  onChange={(e) => setProcessForm({ ...processForm, action: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Obat dari Stok UKS (Opsional)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={processForm.medicineId}
                    onChange={(e) =>
                      setProcessForm({ ...processForm, medicineId: e.target.value, medicineQty: 1 })
                    }
                    className="sm:col-span-9 px-3 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="">-- Tanpa Obat / Hanya Catatan --</option>
                    {medicines.map((m) => (
                      <option key={m.id} value={m.id} disabled={m.stock <= 0}>
                        {m.name} (Stok: {m.stock} {m.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    disabled={!processForm.medicineId}
                    value={processForm.medicineQty}
                    onChange={(e) =>
                      setProcessForm({
                        ...processForm,
                        medicineQty: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="sm:col-span-3 px-2 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-xs font-mono font-bold text-center disabled:opacity-50"
                  />
                </div>
                <input
                  type="text"
                  value={processForm.medicationNote}
                  onChange={(e) => setProcessForm({ ...processForm, medicationNote: e.target.value })}
                  placeholder="Catatan obat / dosis tambahan (misal: Kompres hangat)"
                  className="w-full px-3.5 py-2 bg-[#F8FAFC] border border-slate-200 rounded-xl text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Catatan Medis Petugas
                </label>
                <textarea
                  rows={2}
                  value={processForm.conditionNotes}
                  onChange={(e) => setProcessForm({ ...processForm, conditionNotes: e.target.value })}
                  placeholder="Kondisi terkini siswa setelah pemeriksaan..."
                  className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-medium"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setProcessingReport(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#059669] hover:bg-brand-700 text-white font-bold text-sm"
                >
                  Simpan & Sinkronkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Demo Data Confirmation Modal */}
      {isResetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setIsResetModalOpen(false)}
          />
          <div className="relative w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <RotateCcw size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-display font-black text-[#0F172A]">
                    Reset Data Demo?
                  </h3>
                  <p className="text-xs text-slate-500">
                    Mengembalikan data aplikasi ke kondisi awal standar.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-400"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Seluruh data 90 siswa default, 18 stok obat P3K, riwayat kunjungan awal, dan akun demo
              akan dipulihkan ke nilai bawaan. Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm hover:bg-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm"
              >
                Ya, Reset Data
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.visible}
        onClose={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
  highlight,
  urgent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  highlight?: boolean;
  urgent?: boolean;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
          {label}
        </span>
        <div className="w-9 h-9 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-center">
          {icon}
        </div>
      </div>
      <div>
        <p
          className={`text-3xl font-display font-black tabular-nums ${
            urgent ? 'text-rose-600' : highlight ? 'text-[#059669]' : 'text-[#0F172A]'
          }`}
        >
          {value}
        </p>
        <p className="text-xs font-medium text-slate-500 mt-1">{sub}</p>
      </div>
    </div>
  );
}
