import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  HeartPulse,
  Droplets,
  Calendar,
  Thermometer,
  Pill,
  Phone,
  Send,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Stethoscope,
  Activity,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { useAuth } from '../../contexts/AuthContext';
import { useUksData } from '../../contexts/UksDataContext';
import { SelfReportRequest, UksStatus, VisitRecord } from '../../types/uks';
import Toast, { ToastType } from '../../components/Toast';

const COMPLAINT_OPTIONS = [
  'Pusing / Lelah',
  'Maag / Sakit Perut',
  'Nyeri Haid',
  'Cedera Olahraga',
  'Demam / Flu',
  'Sesak / Asma',
  'Lainnya',
];

function getVisitStatusBadgeClass(status: UksStatus) {
  switch (status) {
    case 'Menunggu Pemeriksaan':
      return 'bg-amber-100 text-amber-800 border border-amber-300';
    case 'Sedang Ditangani':
    case 'Sedang Istirahat di UKS':
      return 'bg-sky-50 text-sky-800 border border-sky-200';
    case 'Perlu Rujukan':
      return 'bg-rose-50 text-rose-700 border border-rose-200';
    default:
      return 'bg-brand-50 text-[#059669] border border-brand-200';
  }
}

export default function StudentPortal() {
  const { account, accounts } = useAuth();
  const { students, visits, selfReports, addSelfReport } = useUksData();

  const historySectionRef = useRef<HTMLDivElement | null>(null);
  const [selectedComplaint, setSelectedComplaint] = useState('Pusing / Lelah');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<SelfReportRequest['urgency']>('ringan');
  const [submitting, setSubmitting] = useState(false);
  const [highlightedVisitId, setHighlightedVisitId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: ToastType; visible: boolean }>({
    message: '',
    type: 'success',
    visible: false,
  });

  const showToast = (message: string, type: ToastType = 'success') => {
    setToast({ message, type, visible: true });
  };

  // Resolve active student profile dynamically using nis, username, id, or fullName
  const studentProfile = useMemo(() => {
    const candidateKeys = [account?.nis, account?.username, account?.id]
      .filter(Boolean)
      .map((k) => String(k).trim().toLowerCase());

    const matched = students.find((s) => {
      const sNis = s.nis.trim().toLowerCase();
      const sId = s.id.trim().toLowerCase();
      if (candidateKeys.includes(sNis) || candidateKeys.includes(sId)) return true;
      if (account?.fullName && s.fullName.trim().toLowerCase() === account.fullName.trim().toLowerCase()) {
        return true;
      }
      return false;
    });

    if (matched) return matched;
    return {
      id: account?.id || 'stu-guest',
      nis: account?.nis || account?.username || '-',
      fullName: account?.fullName || 'Siswa SanaSchola',
      gender: 'L' as const,
      age: 16,
      className: 'X IPA 1',
      grade: 'X' as const,
      bloodType: 'O' as const,
      guardianName: 'Wali Murid',
      guardianPhone: account?.phone || '-',
      allergies: [],
      chronicConditions: [],
      medicalSummary: 'Sehat (tidak ada riwayat penyakit kronis).',
      uksStatus: 'Sehat / Di Kelas' as const,
    };
  }, [account, students]);

  const activeIdentityKeys = useMemo(() => {
    return new Set(
      [
        studentProfile.id,
        studentProfile.nis,
        account?.id,
        account?.nis,
        account?.username,
      ]
        .filter((val) => val && val !== '-')
        .map((val) => String(val).trim().toLowerCase())
    );
  }, [studentProfile, account]);

  // Personal self-reports matched consistently by nis, studentId, username, or name
  const myReports = useMemo(() => {
    const activeName = (studentProfile.fullName || account?.fullName || '').trim().toLowerCase();
    return selfReports
      .filter((r) => {
        const keys = [r.studentId, r.studentNis, r.studentUsername]
          .filter(Boolean)
          .map((k) => String(k).trim().toLowerCase());
        if (keys.some((k) => activeIdentityKeys.has(k))) return true;
        return Boolean(activeName && r.studentName.trim().toLowerCase() === activeName);
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [selfReports, activeIdentityKeys, studentProfile.fullName, account?.fullName]);

  // Personal visit & complaint history (merges visits + any unlinked legacy self-reports)
  const myVisits = useMemo(() => {
    const activeName = (studentProfile.fullName || account?.fullName || '').trim().toLowerCase();

    const matchedVisits = visits.filter((v) => {
      const keys = [v.student_id, v.student_nis, v.student_username]
        .filter(Boolean)
        .map((k) => String(k).trim().toLowerCase());
      if (keys.some((k) => activeIdentityKeys.has(k))) return true;
      return Boolean(activeName && v.student_name.trim().toLowerCase() === activeName);
    });

    const linkedReportIds = new Set(
      matchedVisits.map((v) => v.source_report_id).filter(Boolean) as string[]
    );
    const linkedVisitIds = new Set(matchedVisits.map((v) => v.id));

    const fallbackReportVisits: VisitRecord[] = myReports
      .filter((r) => !linkedReportIds.has(r.id) && !(r.linkedVisitId && linkedVisitIds.has(r.linkedVisitId)))
      .map((r) => ({
        id: r.linkedVisitId || `vis-${r.id}`,
        source_report_id: r.id,
        student_id: r.studentId,
        student_nis: r.studentNis,
        student_username: r.studentUsername || r.studentNis,
        student_name: r.studentName,
        student_class: r.studentClass,
        visit_date: r.createdAt,
        complaint: `${r.complaintType} — ${r.description}`,
        temperature: '-',
        blood_pressure: '-',
        medication: r.medication || 'Belum diperiksa petugas',
        action: r.action || 'Belum diperiksa petugas',
        severity: r.urgency === 'darurat' ? 'berat' : r.urgency === 'sedang' ? 'sedang' : 'ringan',
        status:
          r.status === 'Menunggu'
            ? 'Menunggu Pemeriksaan'
            : r.status === 'Diproses'
            ? 'Sedang Ditangani'
            : 'Selesai',
        staff_name: r.staffName || 'Menunggu Petugas UKS',
        condition_notes: r.conditionNotes || '',
      }));

    return [...matchedVisits, ...fallbackReportVisits].sort(
      (a, b) => new Date(b.visit_date).getTime() - new Date(a.visit_date).getTime()
    );
  }, [visits, myReports, activeIdentityKeys, studentProfile.fullName, account?.fullName]);

  // Active Piket UKS Staff
  const activePetugas = useMemo(() => {
    const staff = accounts.find((a) => a.role === 'petugas' && a.status === 'aktif');
    return staff || { fullName: 'Siti Aminah, S.Kep', phone: '081398765432' };
  }, [accounts]);

  const hasAllergies = studentProfile.allergies.length > 0;
  const hasChronic = studentProfile.chronicConditions.length > 0;

  // Tailored adolescent health tips
  const healthTips = useMemo(() => {
    const tips: { title: string; body: string }[] = [];
    const summaryText = `${studentProfile.medicalSummary} ${studentProfile.chronicConditions.join(' ')} ${studentProfile.allergies.join(' ')}`.toLowerCase();

    if (summaryText.includes('maag') || summaryText.includes('gastritis')) {
      tips.push({
        title: 'Jaga Pola Makan Sebelum Jam Pertama',
        body: 'Usahakan sarapan bergizi sebelum berangkat sekolah dan hindari menunda makan siang agar asam lambung tidak naik.',
      });
    }
    if (summaryText.includes('asma')) {
      tips.push({
        title: 'Siapkan Inhaler Saat Olahraga',
        body: 'Selalu bawa inhaler pribadi ke lapangan dan lakukan pemanasan perlahan sebelum aktivitas fisik intens.',
      });
    }
    if (summaryText.includes('dismenore') || summaryText.includes('haid')) {
      tips.push({
        title: 'Kompres Hangat & Hidrasi Saat Nyeri Haid',
        body: 'Perbanyak minum air hangat dan segera kunjungi UKS bila kram terasa mengganggu konsentrasi belajar.',
      });
    }
    if (hasAllergies) {
      tips.push({
        title: 'Selalu Konfirmasi Riwayat Alergi',
        body: `Pastikan petugas UKS atau kantin mengetahui alergi Anda (${studentProfile.allergies.join(', ')}) sebelum mengonsumsi obat maupun makanan.`,
      });
    }

    tips.push({
      title: 'Cukupi Kebutuhan Air Putih & Tidur',
      body: 'Minum minimal 6–8 gelas air selama beraktivitas di sekolah dan tidur 7–8 jam setiap malam agar terhindar dari pusing dan kelelahan.',
    });
    return tips.slice(0, 3);
  }, [studentProfile, hasAllergies]);

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!description.trim()) {
      showToast('Tuliskan sedikit rincian keluhan Anda terlebih dahulu.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const resolvedNis =
        studentProfile.nis && studentProfile.nis !== '-'
          ? studentProfile.nis
          : account?.nis || account?.username || '-';

      const res = await addSelfReport({
        studentId: studentProfile.id,
        studentNis: resolvedNis,
        studentUsername: account?.username || resolvedNis,
        studentName: studentProfile.fullName,
        studentClass: studentProfile.className,
        complaintType: selectedComplaint,
        description: description.trim(),
        urgency,
      });

      if (!res.ok || !res.visit) {
        showToast(res.error || 'Gagal mengirim laporan ke Supabase.', 'error');
        return;
      }

      setSelectedComplaint('Pusing / Lelah');
      setDescription('');
      setUrgency('ringan');
      setHighlightedVisitId(res.visit.id);
      showToast('Laporan berhasil dikirim dan ditambahkan ke riwayat');

      window.setTimeout(() => {
        historySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
      window.setTimeout(() => {
        setHighlightedVisitId((prev) => (prev === res.visit!.id ? null : prev));
      }, 3500);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 pb-12 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold text-[#059669] uppercase tracking-widest mb-1">
            Portal Kesehatan Siswa
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-black text-[#0F172A]">
            Halo, {studentProfile.fullName}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pantau kartu kesehatan digital, riwayat kunjungan UKS, dan lapor keluhan mandiri.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 self-start">
          <Activity size={15} className="text-[#059669]" />
          <span>Status Saat Ini:</span>
          <span className="text-[#059669]">{studentProfile.uksStatus}</span>
        </div>
      </div>

      {/* Prominent Red Warning Banner if Allergies or Chronic Conditions Exist */}
      {(hasAllergies || hasChronic) && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <ShieldAlert size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-black uppercase tracking-wider">
                  Peringatan Medis Penting
                </span>
                {hasAllergies && (
                  <span className="text-xs font-extrabold text-rose-800">
                    Alergi: {studentProfile.allergies.join(', ')}
                  </span>
                )}
              </div>
              <p className="text-sm font-bold text-rose-900">
                {hasChronic
                  ? `Kondisi Bawaan: ${studentProfile.chronicConditions.join(', ')}. `
                  : ''}
                {studentProfile.medicalSummary}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Row 1: Digital Health Card + Lapor Keluhan Mandiri */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Kartu Identitas Kesehatan Digital */}
        <div className="lg:col-span-5 bg-[#0F172A] text-white rounded-3xl p-6 sm:p-7 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-3 pb-5 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#059669] flex items-center justify-center">
                  <HeartPulse size={22} className="text-white" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-brand-300 uppercase tracking-wider">
                    Digital Health Card
                  </p>
                  <p className="text-sm font-bold text-white">SanaSchola ID</p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-lg bg-white/10 text-xs font-mono font-bold tabular-nums">
                NIS {studentProfile.nis}
              </span>
            </div>

            <div className="py-6 space-y-5">
              <div>
                <p className="text-xs text-slate-400 font-semibold">Nama Lengkap</p>
                <p className="text-xl font-display font-black mt-0.5">{studentProfile.fullName}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                  <p className="text-[11px] text-slate-400 font-semibold">Kelas</p>
                  <p className="text-sm font-extrabold mt-1">{studentProfile.className}</p>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                  <p className="text-[11px] text-slate-400 font-semibold">Usia</p>
                  <p className="text-sm font-extrabold mt-1 tabular-nums">{studentProfile.age} Thn</p>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                  <p className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                    <Droplets size={12} className="text-rose-400" /> Gol. Darah
                  </p>
                  <p className="text-sm font-extrabold mt-1">{studentProfile.bloodType}</p>
                </div>
              </div>

              {/* Alergi & Bawaan Status inside Card */}
              <div
                className={`rounded-2xl p-4 border ${
                  hasAllergies || hasChronic
                    ? 'bg-rose-500/20 border-rose-400/50'
                    : 'bg-emerald-500/15 border-emerald-400/30'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider mb-1">
                  {hasAllergies || hasChronic ? (
                    <>
                      <AlertTriangle size={14} className="text-rose-300" />
                      <span className="text-rose-200">Catatan Alergi & Medis</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} className="text-emerald-300" />
                      <span className="text-emerald-200">Bebas Alergi & Kronis</span>
                    </>
                  )}
                </div>
                <p className="text-xs text-slate-100 leading-relaxed">
                  {hasAllergies || hasChronic
                    ? [
                        hasAllergies ? `Alergi: ${studentProfile.allergies.join(', ')}` : '',
                        hasChronic ? `Riwayat: ${studentProfile.chronicConditions.join(', ')}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : 'Tidak ada alergi obat/makanan maupun penyakit bawaan tercatat.'}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>Wali: {studentProfile.guardianName}</span>
            <span className="font-mono">{studentProfile.guardianPhone}</span>
          </div>
        </div>

        {/* Form Lapor Keluhan / Izin ke UKS Mandiri */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-sm">
          <div className="mb-5">
            <h2 className="text-lg sm:text-xl font-display font-black text-[#0F172A]">
              Lapor Keluhan & Izin ke UKS Mandiri
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Kirim keluhan awal sebelum menuju ruang UKS agar petugas langsung menyiapkan penanganan.
            </p>
          </div>

          <form onSubmit={handleSubmitComplaint} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Pilih Keluhan Utama
              </label>
              <div className="flex flex-wrap gap-2">
                {COMPLAINT_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSelectedComplaint(opt)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                      selectedComplaint === opt
                        ? 'bg-[#059669] border-[#059669] text-white'
                        : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Tingkat Kondisi
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { key: 'ringan', label: 'Ringan' },
                    { key: 'sedang', label: 'Sedang' },
                    { key: 'darurat', label: 'Butuh Bantuan Segera' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setUrgency(item.key)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors ${
                      urgency === item.key
                        ? item.key === 'darurat'
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : item.key === 'sedang'
                          ? 'bg-amber-500 border-amber-500 text-white'
                          : 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-[#F8FAFC] border-slate-200 text-slate-600'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="student-complaint-desc"
                className="block text-xs font-bold text-slate-700 mb-2"
              >
                Keterangan Tambahan
              </label>
              <textarea
                id="student-complaint-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Merasa mual dan pusing sejak jam istirahat karena belum sarapan..."
                className="w-full px-4 py-3 bg-[#F8FAFC] border border-slate-200 rounded-2xl focus:border-[#059669] focus:bg-white outline-none text-sm font-medium text-[#0F172A]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#059669] hover:bg-brand-700 text-white rounded-xl font-bold text-sm transition-colors shadow-sm disabled:opacity-60"
            >
              <Send size={16} /> {submitting ? 'Mengirim ke UKS...' : 'Kirim Laporan ke UKS'}
            </button>
          </form>

          {/* Status Laporan Mandiri Terbaru */}
          {myReports.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-200">
              <p className="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-3">
                Status Laporan Mandiri Anda
              </p>
              <div className="space-y-2.5">
                {myReports.slice(0, 3).map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 flex flex-wrap items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0F172A] truncate">
                        {rep.complaintType} ·{' '}
                        <span className="font-normal text-slate-600">{rep.description}</span>
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                        {(() => {
                          try {
                            return format(parseISO(rep.createdAt), 'dd MMM yyyy · HH:mm', {
                              locale: idLocale,
                            });
                          } catch {
                            return '-';
                          }
                        })()}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 border ${
                        rep.status === 'Selesai'
                          ? 'bg-brand-50 text-[#059669] border-brand-200'
                          : rep.status === 'Diproses'
                          ? 'bg-sky-50 text-sky-800 border-sky-200'
                          : 'bg-amber-100 text-amber-800 border-amber-300'
                      }`}
                    >
                      {rep.status === 'Menunggu'
                        ? 'Menunggu Pemeriksaan'
                        : rep.status === 'Diproses'
                        ? 'Sedang Ditangani'
                        : 'Selesai'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Riwayat Keluhan & Kunjungan UKS + Tips & Kontak Darurat */}
      <div ref={historySectionRef} className="grid lg:grid-cols-12 gap-6 scroll-mt-6">
        {/* Riwayat Keluhan & Rekam Medis Pribadi */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-lg sm:text-xl font-display font-black text-[#0F172A]">
                Riwayat Keluhan & Kunjungan UKS
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Laporan mandiri dan catatan pemeriksaan Anda di ruang UKS tersinkron otomatis.
              </p>
            </div>
            <span className="text-xs font-bold text-[#059669] bg-brand-50 px-3 py-1.5 rounded-lg tabular-nums">
              {myVisits.length} Riwayat
            </span>
          </div>

          {myVisits.length > 0 ? (
            <div className="space-y-4">
              {myVisits.map((visit) => {
                const isHighlighted = highlightedVisitId === visit.id;
                return (
                  <div
                    key={visit.id}
                    className={`p-5 rounded-2xl border transition-all space-y-3 ${
                      isHighlighted
                        ? 'border-[#059669] bg-brand-50/40 ring-2 ring-[#059669]/20'
                        : 'border-slate-200 bg-[#F8FAFC]/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-500 tabular-nums">
                        <Calendar size={14} className="text-[#059669]" />
                        {(() => {
                          try {
                            return format(parseISO(visit.visit_date), 'dd MMMM yyyy · HH:mm', {
                              locale: idLocale,
                            });
                          } catch {
                            return '-';
                          }
                        })()}
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-lg ${getVisitStatusBadgeClass(
                          visit.status
                        )}`}
                      >
                        {visit.status}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-bold text-base text-[#0F172A]">{visit.complaint}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1">
                        Tindakan:{' '}
                        <span className="font-semibold text-[#0F172A]">
                          {visit.action || 'Belum diperiksa petugas'}
                        </span>
                      </p>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-2.5 pt-1">
                      <div className="bg-white rounded-xl border border-slate-200/80 px-3 py-2 text-xs">
                        <span className="text-slate-400 flex items-center gap-1">
                          <Thermometer size={12} /> Suhu / Tensi
                        </span>
                        <span className="font-bold text-[#0F172A] font-mono mt-0.5 block">
                          {visit.temperature || '-'} · {visit.blood_pressure || '-'}
                        </span>
                      </div>
                      <div className="bg-white rounded-xl border border-slate-200/80 px-3 py-2 text-xs">
                        <span className="text-slate-400 flex items-center gap-1">
                          <Pill size={12} /> Obat Diberikan
                        </span>
                        <span className="font-bold text-[#0F172A] mt-0.5 block truncate">
                          {visit.medication || 'Belum diperiksa petugas'}
                        </span>
                      </div>
                      <div className="bg-white rounded-xl border border-slate-200/80 px-3 py-2 text-xs">
                        <span className="text-slate-400 flex items-center gap-1">
                          <UserCheck size={12} /> Petugas UKS
                        </span>
                        <span className="font-bold text-[#0F172A] mt-0.5 block truncate">
                          {visit.staff_name || 'Menunggu Petugas UKS'}
                        </span>
                      </div>
                    </div>

                    {visit.condition_notes && (
                      <p className="text-xs text-slate-600 bg-white rounded-xl px-3.5 py-2.5 border border-slate-200/80">
                        <span className="font-bold text-[#0F172A]">Catatan Petugas: </span>
                        {visit.condition_notes}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-10 rounded-2xl border border-dashed border-slate-200 text-center space-y-2">
              <Stethoscope size={32} className="mx-auto text-slate-300" />
              <p className="font-bold text-[#0F172A] text-sm">Belum Ada Riwayat Kunjungan UKS</p>
              <p className="text-xs text-slate-500">
                Riwayat pemeriksaan Anda akan otomatis tampil di sini setelah berkunjung ke UKS.
              </p>
            </div>
          )}
        </div>

        {/* Tips Kesehatan Remaja & Kontak Darurat UKS */}
        <div className="lg:col-span-4 space-y-6">
          {/* Kontak Darurat UKS */}
          <div className="bg-[#059669] text-white rounded-3xl p-6 space-y-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                <Phone size={20} />
              </div>
              <div>
                <p className="text-xs font-bold text-brand-100 uppercase tracking-wider">
                  Kontak Darurat UKS
                </p>
                <p className="font-display font-black text-lg">Layanan Piket Aktif</p>
              </div>
            </div>

            <div className="bg-white/10 border border-white/15 rounded-2xl p-4 space-y-1">
              <p className="text-xs text-brand-100">Petugas Bertugas Hari Ini</p>
              <p className="font-bold text-sm">{activePetugas.fullName}</p>
              <p className="text-xs font-mono text-brand-100">
                Ruang UKS Lt. 1 · {activePetugas.phone || '081398765432'}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <a
                href={`tel:${activePetugas.phone || '081398765432'}`}
                onClick={(e) => {
                  e.preventDefault();
                  showToast(
                    `Menghubungi ${activePetugas.fullName} (${activePetugas.phone || '081398765432'}). Petugas UKS siap membantu Anda.`,
                    'info'
                  );
                }}
                className="w-full py-3 bg-white text-[#059669] rounded-xl font-bold text-sm text-center hover:bg-brand-50 transition-colors inline-flex items-center justify-center gap-2"
              >
                <Phone size={16} /> Hubungi Petugas UKS
              </a>
            </div>
          </div>

          {/* Tips Kesehatan Remaja */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-[#059669]" />
              <h3 className="font-display font-black text-base text-[#0F172A]">
                Tips Kesehatan Remaja
              </h3>
            </div>
            <div className="space-y-3">
              {healthTips.map((tip, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 space-y-1"
                >
                  <p className="text-xs font-extrabold text-[#0F172A]">{tip.title}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{tip.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.visible}
        onClose={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </div>
  );
}
