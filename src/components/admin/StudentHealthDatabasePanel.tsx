import React, { useState, useMemo } from 'react';
import {
  Search,
  UserPlus,
  Edit2,
  Eye,
  AlertTriangle,
  Phone,
  Droplets,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
  Stethoscope,
  Clock,
  CheckCircle2,
  MessageCircle,
  FileText,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useUksData } from '../../contexts/UksDataContext';
import { StudentRecord, UksStatus, VisitRecord } from '../../types/uks';
import { format, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import Toast, { ToastType } from '../Toast';
import { buildParentWhatsAppUrl } from '../../utils/waHelper';
import MedicalLetterModal from '../print/MedicalLetterModal';

const GRADES: Array<'Semua' | 'VII' | 'VIII' | 'IX' | 'X' | 'XI' | 'XII'> = [
  'Semua',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
];

const PAGE_SIZE = 15;

export default function StudentHealthDatabasePanel() {
  const { students, visits, addStudent, updateStudent } = useUksData();

  const [searchTerm, setSearchTerm] = useState('');
  const [gradeFilter, setGradeFilter] = useState<string>('Semua');
  const [healthFilter, setHealthFilter] = useState<'all' | 'allergy' | 'chronic' | 'uks' | 'healthy'>('all');
  const [page, setPage] = useState(1);

  // Detail Medical Record Modal
  const [detailStudent, setDetailStudent] = useState<StudentRecord | null>(null);
  const [letterVisit, setLetterVisit] = useState<VisitRecord | null>(null);

  // Add/Edit Student Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [formData, setFormData] = useState({
    nis: '',
    fullName: '',
    gender: 'L' as 'L' | 'P',
    age: 15,
    className: '',
    grade: 'X' as StudentRecord['grade'],
    bloodType: 'O' as StudentRecord['bloodType'],
    guardianName: '',
    guardianPhone: '',
    allergiesText: '',
    chronicText: '',
    medicalSummary: '',
    uksStatus: 'Sehat / Di Kelas' as UksStatus,
  });

  const [toast, setToast] = useState<{ message: string; type: ToastType; visible: boolean }>({
    message: '',
    type: 'success',
    visible: false,
  });

  const showToast = (message: string, type: ToastType = 'success') => {
    setToast({ message, type, visible: true });
  };

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      if (gradeFilter !== 'Semua' && s.grade !== gradeFilter) return false;
      if (healthFilter === 'allergy' && s.allergies.length === 0) return false;
      if (healthFilter === 'chronic' && s.chronicConditions.length === 0) return false;
      if (
        healthFilter === 'uks' &&
        s.uksStatus !== 'Sedang Istirahat di UKS' &&
        s.uksStatus !== 'Perlu Rujukan'
      ) {
        return false;
      }
      if (
        healthFilter === 'healthy' &&
        (s.allergies.length > 0 || s.chronicConditions.length > 0)
      ) {
        return false;
      }

      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.guardianName.toLowerCase().includes(q) ||
        s.allergies.some((a) => a.toLowerCase().includes(q)) ||
        s.chronicConditions.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [students, searchTerm, gradeFilter, healthFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedStudents = filteredStudents.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const detailVisits = useMemo(() => {
    if (!detailStudent) return [];
    return visits.filter(
      (v) => v.student_id === detailStudent.id || v.student_nis === detailStudent.nis
    );
  }, [detailStudent, visits]);

  const openAddModal = () => {
    setEditingStudent(null);
    setFormData({
      nis: '',
      fullName: '',
      gender: 'L',
      age: 15,
      className: 'X IPA 1',
      grade: 'X',
      bloodType: 'O',
      guardianName: '',
      guardianPhone: '',
      allergiesText: '',
      chronicText: '',
      medicalSummary: 'Sehat (tidak ada riwayat penyakit kronis).',
      uksStatus: 'Sehat / Di Kelas',
    });
    setIsFormOpen(true);
  };

  const openEditModal = (stu: StudentRecord) => {
    setEditingStudent(stu);
    setFormData({
      nis: stu.nis,
      fullName: stu.fullName,
      gender: stu.gender,
      age: stu.age,
      className: stu.className,
      grade: stu.grade,
      bloodType: stu.bloodType,
      guardianName: stu.guardianName,
      guardianPhone: stu.guardianPhone,
      allergiesText: stu.allergies.join(', '),
      chronicText: stu.chronicConditions.join(', '),
      medicalSummary: stu.medicalSummary,
      uksStatus: stu.uksStatus,
    });
    setIsFormOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const allergies = formData.allergiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const chronicConditions = formData.chronicText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      nis: formData.nis,
      fullName: formData.fullName,
      gender: formData.gender,
      age: Number(formData.age),
      className: formData.className,
      grade: formData.grade,
      bloodType: formData.bloodType,
      guardianName: formData.guardianName || `Wali ${formData.fullName}`,
      guardianPhone: formData.guardianPhone || '-',
      allergies,
      chronicConditions,
      medicalSummary:
        formData.medicalSummary.trim() ||
        (allergies.length === 0 && chronicConditions.length === 0
          ? 'Sehat (tidak ada riwayat penyakit kronis).'
          : [...allergies, ...chronicConditions].join(', ')),
      uksStatus: formData.uksStatus,
    };

    if (editingStudent) {
      const res = await updateStudent(editingStudent.id, payload);
      if (!res.ok) {
        showToast(res.error || 'Gagal memperbarui data siswa', 'error');
        return;
      }
      showToast('Data kesehatan siswa berhasil diperbarui');
    } else {
      const res = await addStudent(payload);
      if (!res.ok) {
        showToast(res.error || 'Gagal menambahkan siswa', 'error');
        return;
      }
      showToast('Siswa baru berhasil ditambahkan ke database');
    }
    setIsFormOpen(false);
  };

  const statusBadge = (status: UksStatus) => {
    switch (status) {
      case 'Menunggu Pemeriksaan':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'Sedang Ditangani':
      case 'Sedang Istirahat di UKS':
        return 'bg-sky-50 text-sky-800 border-sky-200';
      case 'Perlu Rujukan':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'Selesai':
      case 'Sudah Ditangani':
        return 'bg-brand-50 text-[#059669] border-brand-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-display font-black text-[#0F172A]">
            Database Kesehatan Siswa ({students.length} Siswa)
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Profil medis lengkap usia 12–18 tahun, alergi obat/makanan, dan status kunjungan UKS.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#059669] hover:bg-brand-700 text-white rounded-xl font-bold text-sm transition-colors shadow-sm whitespace-nowrap shrink-0"
        >
          <UserPlus size={18} /> + Tambah Siswa
        </button>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama siswa, NIS, alergi, atau wali..."
                className="w-full pl-10 pr-4 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-medium"
              />
            </div>

            <div className="lg:col-span-4 flex items-center gap-1.5 overflow-x-auto p-1 bg-slate-100 rounded-xl">
              {GRADES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setGradeFilter(g);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    gradeFilter === g
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>

            <div className="lg:col-span-3">
              <select
                value={healthFilter}
                onChange={(e) => {
                  setHealthFilter(e.target.value as any);
                  setPage(1);
                }}
                className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold text-[#0F172A]"
              >
                <option value="all">Semua Kondisi Medis</option>
                <option value="allergy">Memiliki Alergi Obat/Makanan</option>
                <option value="chronic">Memiliki Penyakit Bawaan</option>
                <option value="uks">Sedang di UKS / Rujukan</option>
                <option value="healthy">Sehat (Tanpa Riwayat Khusus)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full w-full text-left">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                <th className="px-5 py-3.5 whitespace-nowrap">NIS</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Nama & Kelas</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Usia / Gol. Darah</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Alergi & Riwayat Medis</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Status UKS</th>
                <th className="px-5 py-3.5 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {pagedStudents.map((stu) => (
                <tr
                  key={stu.id}
                  onClick={() => setDetailStudent(stu)}
                  className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                >
                  <td className="px-5 py-4 font-mono text-xs font-bold text-slate-600 tabular-nums whitespace-nowrap">
                    {stu.nis}
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-brand-50 text-[#059669] font-bold flex items-center justify-center shrink-0 text-xs">
                        {stu.fullName.charAt(0)}
                      </div>
                      <div>
                        <p className="font-bold text-[#0F172A]">{stu.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {stu.className} · {stu.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                    <span>{stu.age} Thn</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="font-bold text-[#0F172A]">Gol. {stu.bloodType}</span>
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap max-w-[240px]">
                    {stu.allergies.length > 0 || stu.chronicConditions.length > 0 ? (
                      <div className="space-y-1">
                        {stu.allergies.length > 0 && (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
                            <AlertTriangle size={13} className="shrink-0" />
                            <span className="truncate">{stu.allergies.join(', ')}</span>
                          </div>
                        )}
                        {stu.chronicConditions.length > 0 && (
                          <p className="text-xs font-semibold text-amber-800 truncate">
                            {stu.chronicConditions.join(', ')}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">
                        Sehat (tanpa alergi / kronis)
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap">
                    <span
                      className={`inline-block text-xs font-bold px-2.5 py-1 rounded-lg border ${statusBadge(
                        stu.uksStatus
                      )}`}
                    >
                      {stu.uksStatus}
                    </span>
                  </td>
                  <td
                    className="px-5 py-4 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        title="Detail Rekam Medis"
                        onClick={() => setDetailStudent(stu)}
                        className="p-2 rounded-lg text-slate-500 hover:text-[#059669] hover:bg-brand-50 transition-colors"
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        type="button"
                        title="Edit Data Siswa"
                        onClick={() => openEditModal(stu)}
                        className="p-2 rounded-lg text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 transition-colors"
                      >
                        <Edit2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {pagedStudents.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center text-slate-400 text-sm font-semibold">
                    Tidak ada siswa yang sesuai dengan kriteria pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-slate-600">
          <span className="tabular-nums">
            Menampilkan {pagedStudents.length} dari {filteredStudents.length} siswa
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="tabular-nums px-2">
              Hal {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Modal Detail Rekam Medis Siswa */}
      <AnimatePresence>
        {detailStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDetailStudent(null)}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 16, opacity: 0 }}
              className="relative w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#059669] text-white font-display font-black text-xl flex items-center justify-center">
                    {detailStudent.fullName.charAt(0)}
                  </div>
                  <div>
                    <h3 className="text-xl font-display font-black text-[#0F172A]">
                      {detailStudent.fullName}
                    </h3>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5 tabular-nums">
                      NIS {detailStudent.nis} · {detailStudent.className} · {detailStudent.age} Tahun ·{' '}
                      {detailStudent.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailStudent(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="py-6 space-y-6">
                {/* Key Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                    <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                      <Droplets size={14} className="text-rose-500" /> Golongan Darah
                    </p>
                    <p className="text-lg font-black text-[#0F172A] mt-1">
                      {detailStudent.bloodType}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                    <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                      <Phone size={14} className="text-[#059669]" /> Wali Murid
                    </p>
                    <p className="text-sm font-bold text-[#0F172A] mt-1 truncate">
                      {detailStudent.guardianName}
                    </p>
                    <p className="text-xs font-mono text-slate-500">{detailStudent.guardianPhone}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                    <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                      <Stethoscope size={14} className="text-[#059669]" /> Status UKS
                    </p>
                    <p className="text-sm font-bold text-[#0F172A] mt-1">{detailStudent.uksStatus}</p>
                  </div>
                </div>

                {/* Allergy / Chronic Alert */}
                {detailStudent.allergies.length > 0 || detailStudent.chronicConditions.length > 0 ? (
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
                    <div className="flex items-center gap-2 text-rose-800 font-extrabold text-sm">
                      <AlertTriangle size={18} className="text-rose-600 shrink-0" />
                      Peringatan Alergi & Kondisi Medis Siswa
                    </div>
                    {detailStudent.allergies.length > 0 && (
                      <p className="text-xs sm:text-sm font-bold text-rose-700">
                        Alergi: {detailStudent.allergies.join(', ')}
                      </p>
                    )}
                    {detailStudent.chronicConditions.length > 0 && (
                      <p className="text-xs sm:text-sm font-semibold text-amber-800">
                        Riwayat Kondisi: {detailStudent.chronicConditions.join(', ')}
                      </p>
                    )}
                    <p className="text-xs text-slate-700">{detailStudent.medicalSummary}</p>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-brand-50 border border-brand-200 flex items-center gap-3">
                    <CheckCircle2 size={18} className="text-[#059669] shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-brand-900">Kondisi Umum Baik</p>
                      <p className="text-xs text-brand-800">{detailStudent.medicalSummary}</p>
                    </div>
                  </div>
                )}

                {/* Quick Guardian WA Action */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-brand-50/60 border border-brand-200">
                  <div className="text-xs">
                    <p className="font-bold text-[#0F172A]">Komunikasi Cepat Wali Murid</p>
                    <p className="text-slate-600 mt-0.5">
                      Kirim informasi kondisi & penanganan UKS ke WhatsApp {detailStudent.guardianName} ({detailStudent.guardianPhone}).
                    </p>
                  </div>
                  <a
                    href={buildParentWhatsAppUrl({
                      guardianPhone: detailStudent.guardianPhone,
                      studentName: detailStudent.fullName,
                      studentClass: detailStudent.className,
                      visitDate: detailVisits[0]?.visit_date || new Date().toISOString(),
                      complaint: detailVisits[0]?.complaint || detailStudent.medicalSummary,
                      action: detailVisits[0]?.action || 'Pemantauan kesehatan di UKS',
                      medication: detailVisits[0]?.medication,
                      status: detailVisits[0]?.status || detailStudent.uksStatus,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#059669] hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition-colors shadow-sm shrink-0"
                  >
                    <MessageCircle size={15} /> Kirim Info ke WA Orang Tua
                  </a>
                </div>

                {/* Visit History */}
                <div>
                  <h4 className="text-sm font-extrabold text-[#0F172A] mb-3">
                    Riwayat Kunjungan UKS ({detailVisits.length})
                  </h4>
                  {detailVisits.length > 0 ? (
                    <div className="space-y-3">
                      {detailVisits.map((v) => (
                        <div
                          key={v.id}
                          className="p-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-sm text-[#0F172A]">{v.complaint}</p>
                            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 tabular-nums">
                              <Clock size={12} />
                              {(() => {
                                try {
                                  return format(parseISO(v.visit_date), 'dd MMM yyyy · HH:mm', {
                                    locale: idLocale,
                                  });
                                } catch {
                                  return '-';
                                }
                              })()}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            Tindakan: <span className="font-semibold">{v.action}</span>
                            {v.medication ? ` · Obat: ${v.medication}` : ''}
                          </p>
                          {(v.temperature || v.blood_pressure) && (
                            <p className="text-xs text-slate-500 font-mono">
                              {v.temperature ? `Suhu: ${v.temperature}` : ''}{' '}
                              {v.blood_pressure ? `· Tensi: ${v.blood_pressure}` : ''}
                            </p>
                          )}
                          {v.condition_notes && (
                            <p className="text-xs text-slate-500 italic">"{v.condition_notes}"</p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200/70">
                            <a
                              href={buildParentWhatsAppUrl({
                                guardianPhone: detailStudent.guardianPhone,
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
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#059669] hover:bg-brand-700 text-white rounded-lg text-xs font-bold transition-colors"
                            >
                              <MessageCircle size={13} /> Kirim Info ke WA Orang Tua
                            </a>
                            <button
                              type="button"
                              onClick={() => setLetterVisit(v)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-[#0F172A] rounded-lg text-xs font-bold transition-colors"
                            >
                              <FileText size={13} className="text-[#059669]" /> Buat Surat Izin / Rujukan
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                      Belum ada riwayat kunjungan UKS tercatat untuk siswa ini.
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Add/Edit Student */}
      <AnimatePresence>
        {isFormOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFormOpen(false)}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 16, opacity: 0 }}
              className="relative w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-display font-black text-[#0F172A]">
                  {editingStudent ? 'Edit Data Kesehatan Siswa' : 'Tambah Siswa Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveStudent} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">NIS *</label>
                    <input
                      type="text"
                      required
                      value={formData.nis}
                      onChange={(e) => setFormData({ ...formData, nis: e.target.value })}
                      placeholder="2026091"
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Kelas *</label>
                    <input
                      type="text"
                      required
                      value={formData.className}
                      onChange={(e) => setFormData({ ...formData, className: e.target.value })}
                      placeholder="X IPA 1"
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Jenjang</label>
                    <select
                      value={formData.grade}
                      onChange={(e) =>
                        setFormData({ ...formData, grade: e.target.value as StudentRecord['grade'] })
                      }
                      className="w-full px-3 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                    >
                      {['VII', 'VIII', 'IX', 'X', 'XI', 'XII'].map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Usia</label>
                    <input
                      type="number"
                      min={11}
                      max={20}
                      value={formData.age}
                      onChange={(e) => setFormData({ ...formData, age: Number(e.target.value) })}
                      className="w-full px-3 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Gol. Darah</label>
                    <select
                      value={formData.bloodType}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          bloodType: e.target.value as StudentRecord['bloodType'],
                        })
                      }
                      className="w-full px-3 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                    >
                      {['A', 'B', 'AB', 'O'].map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama Wali</label>
                    <input
                      type="text"
                      value={formData.guardianName}
                      onChange={(e) => setFormData({ ...formData, guardianName: e.target.value })}
                      placeholder="Ibu / Bpk..."
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">No. HP Wali</label>
                    <input
                      type="tel"
                      value={formData.guardianPhone}
                      onChange={(e) => setFormData({ ...formData, guardianPhone: e.target.value })}
                      placeholder="0812xxxxxxxx"
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Alergi Obat / Makanan (pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    value={formData.allergiesText}
                    onChange={(e) => setFormData({ ...formData, allergiesText: e.target.value })}
                    placeholder="Contoh: Alergi Kacang, Amoxicillin"
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Riwayat Kondisi Bawaan (pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    value={formData.chronicText}
                    onChange={(e) => setFormData({ ...formData, chronicText: e.target.value })}
                    placeholder="Contoh: Asma ringan, Maag"
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                  />
                </div>

                <div className="pt-3 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 rounded-xl bg-[#059669] text-white font-bold text-sm hover:bg-brand-700 inline-flex items-center justify-center gap-2"
                  >
                    <Check size={17} /> Simpan Data
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <MedicalLetterModal visit={letterVisit} onClose={() => setLetterVisit(null)} />

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.visible}
        onClose={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </div>
  );
}
