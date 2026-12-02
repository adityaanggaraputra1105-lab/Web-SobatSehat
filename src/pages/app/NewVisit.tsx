import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Plus,
  Thermometer,
  Stethoscope,
  CheckCircle2,
  ChevronRight,
  UserCircle,
  AlertTriangle,
  X,
  Check,
  Pill,
  MessageCircle,
  FileText,
} from 'lucide-react';
import { useUksData } from '../../contexts/UksDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { StudentRecord, UksStatus, VisitRecord } from '../../types/uks';
import Toast, { ToastType } from '../../components/Toast';
import { buildParentWhatsAppUrl } from '../../utils/waHelper';
import MedicalLetterModal from '../../components/print/MedicalLetterModal';

export default function NewVisit() {
  const { students, medicines, addStudent, addVisit } = useUksData();
  const { account } = useAuth();

  const [step, setStep] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [selectedMedicineId, setSelectedMedicineId] = useState('');
  const [medicineQty, setMedicineQty] = useState(1);
  const [savedVisit, setSavedVisit] = useState<VisitRecord | null>(null);
  const [letterVisit, setLetterVisit] = useState<VisitRecord | null>(null);
  const [formData, setFormData] = useState({
    complaint: '',
    temperature: '36.7 °C',
    bloodPressure: '110/75 mmHg',
    medication: '',
    severity: 'ringan' as 'ringan' | 'sedang' | 'berat',
    action: 'Pemberian obat & istirahat UKS',
    status: 'Sudah Ditangani' as UksStatus,
    condition: '',
  });

  // Quick Add Student Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newStudentFormData, setNewStudentFormData] = useState({
    nis: '',
    fullName: '',
    className: '',
    allergies: '',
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
    const q = search.trim().toLowerCase();
    if (!q) return students.slice(0, 20);
    return students
      .filter(
        (s) =>
          s.fullName.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [students, search]);

  const handleQuickRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const allergies = newStudentFormData.allergies
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await addStudent({
      nis: newStudentFormData.nis,
      fullName: newStudentFormData.fullName,
      gender: 'L',
      age: 15,
      className: newStudentFormData.className,
      grade: 'X',
      bloodType: 'O',
      guardianName: `Wali ${newStudentFormData.fullName}`,
      guardianPhone: '-',
      allergies,
      chronicConditions: [],
      medicalSummary:
        allergies.length > 0
          ? `Alergi: ${allergies.join(', ')}`
          : 'Sehat (tidak ada riwayat penyakit kronis).',
      uksStatus: 'Sehat / Di Kelas',
    });

    if (!res.ok || !res.student) {
      showToast(res.error || 'Gagal mendaftarkan siswa baru.', 'error');
      return;
    }

    setSelectedStudent(res.student);
    setStep(2);
    setIsAddModalOpen(false);
    setNewStudentFormData({ nis: '', fullName: '', className: '', allergies: '' });
    showToast(`Siswa ${res.student.fullName} ditambahkan & dipilih.`);
  };

  const selectedMedicine = useMemo(
    () => medicines.find((m) => m.id === selectedMedicineId) || null,
    [medicines, selectedMedicineId]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;

    if (selectedMedicine && medicineQty > selectedMedicine.stock) {
      showToast(
        `Stok ${selectedMedicine.name} tersisa ${selectedMedicine.stock} ${selectedMedicine.unit}.`,
        'error'
      );
      return;
    }

    const medNote = formData.medication.trim();
    const resolvedMedication = selectedMedicine
      ? `${selectedMedicine.name} (${medicineQty} ${selectedMedicine.unit})${medNote ? ` · ${medNote}` : ''}`
      : medNote || 'Istirahat & observasi';

    const res = await addVisit({
      student_id: selectedStudent.id,
      student_nis: selectedStudent.nis,
      student_name: selectedStudent.fullName,
      student_class: selectedStudent.className,
      visit_date: new Date().toISOString(),
      complaint: formData.complaint,
      temperature: formData.temperature,
      blood_pressure: formData.bloodPressure,
      medication: resolvedMedication,
      medicine_id: selectedMedicine ? selectedMedicine.id : undefined,
      medicine_qty: selectedMedicine ? medicineQty : undefined,
      action: formData.action,
      severity: formData.severity,
      status: formData.status,
      staff_name: account?.fullName || 'Petugas UKS',
      condition_notes: formData.condition,
    });

    if (!res.ok || !res.visit) {
      showToast(res.error || 'Gagal menyimpan catatan kunjungan ke Supabase.', 'error');
      return;
    }

    setSavedVisit(res.visit);
    setStep(3);
    showToast(
      selectedMedicine
        ? `Catatan kunjungan disimpan & stok ${selectedMedicine.name} dikurangi ${medicineQty} ${selectedMedicine.unit}.`
        : 'Catatan kunjungan UKS berhasil disimpan!'
    );
  };

  return (
    <div className="max-w-4xl mx-auto pb-12">
      {/* Progress Stepper */}
      <div className="flex items-center justify-between mb-8 sm:mb-10">
        <StepIndicator active={step >= 1} label="Pilih Siswa" number={1} />
        <div className={`flex-1 h-1 mx-2 sm:mx-4 rounded-full ${step >= 2 ? 'bg-[#059669]' : 'bg-slate-200'}`} />
        <StepIndicator active={step >= 2} label="Pemeriksaan" number={2} />
        <div className={`flex-1 h-1 mx-2 sm:mx-4 rounded-full ${step >= 3 ? 'bg-[#059669]' : 'bg-slate-200'}`} />
        <StepIndicator active={step >= 3} label="Selesai" number={3} />
      </div>

      <motion.div
        key={step}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8"
      >
        {step === 1 && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-display font-black text-[#0F172A]">Cari Data Siswa</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih dari {students.length} siswa terdaftar atau daftarkan siswa baru.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="px-4 py-2.5 bg-[#0F172A] hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2"
                >
                  <Plus size={15} /> Daftar Siswa Baru
                </button>
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                  <input
                    type="text"
                    placeholder="Cari NIS, Nama, atau Kelas..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10 pr-4 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl w-full md:w-72 focus:border-[#059669] focus:bg-white outline-none text-sm font-medium"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3">
              {filteredStudents.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSelectedStudent(s);
                    setStep(2);
                  }}
                  className="flex items-center justify-between p-4 bg-[#F8FAFC]/70 hover:bg-brand-50/50 border border-slate-200 hover:border-[#059669] rounded-2xl transition-all group text-left"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-11 h-11 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-500 group-hover:text-[#059669] shrink-0">
                      <UserCircle size={24} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F172A] truncate">{s.fullName}</p>
                      <p className="text-xs text-slate-500 font-medium">
                        NIS {s.nis} · {s.className} · Gol. {s.bloodType}
                      </p>
                      {(s.allergies.length > 0 || s.chronicConditions.length > 0) && (
                        <p className="text-xs font-bold text-rose-700 mt-0.5 flex items-center gap-1">
                          <AlertTriangle size={12} />
                          {[...s.allergies, ...s.chronicConditions].join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-slate-400 group-hover:text-[#059669] shrink-0" />
                </button>
              ))}
              {filteredStudents.length === 0 && (
                <div className="text-center py-12 text-slate-400 text-sm font-semibold">
                  Data siswa tidak ditemukan.
                </div>
              )}
            </div>
          </div>
        )}

        {step === 2 && selectedStudent && (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-brand-50 rounded-2xl border border-brand-200">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center shadow-sm">
                  <UserCircle className="text-[#059669]" size={24} />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#059669] uppercase tracking-wider">
                    Siswa Terpilih
                  </p>
                  <p className="font-bold text-[#0F172A]">
                    {selectedStudent.fullName} ({selectedStudent.className} · NIS {selectedStudent.nis})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs font-bold text-[#059669] underline"
              >
                Ganti Siswa
              </button>
            </div>

            {(selectedStudent.allergies.length > 0 || selectedStudent.chronicConditions.length > 0) && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3">
                <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
                  <p className="font-extrabold text-rose-800">Peringatan Alergi & Riwayat Medis:</p>
                  <p className="text-rose-700 font-semibold mt-0.5">
                    {[...selectedStudent.allergies, ...selectedStudent.chronicConditions].join(' · ')}
                  </p>
                </div>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Keluhan / Diagnosa Awal *
                </label>
                <div className="relative">
                  <Stethoscope className="absolute left-3.5 top-3.5 text-slate-400" size={17} />
                  <textarea
                    rows={4}
                    required
                    placeholder="Contoh: Maag akut karena belum sarapan, pusing ringan..."
                    className="w-full pl-10 pr-4 py-3 bg-[#F8FAFC] border border-slate-200 rounded-2xl focus:border-[#059669] focus:bg-white outline-none text-sm font-medium"
                    value={formData.complaint}
                    onChange={(e) => setFormData({ ...formData, complaint: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Suhu Tubuh
                    </label>
                    <div className="relative">
                      <Thermometer className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                      <input
                        type="text"
                        value={formData.temperature}
                        onChange={(e) => setFormData({ ...formData, temperature: e.target.value })}
                        className="w-full pl-9 pr-3 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-mono font-semibold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Tekanan Darah
                    </label>
                    <input
                      type="text"
                      value={formData.bloodPressure}
                      onChange={(e) => setFormData({ ...formData, bloodPressure: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-mono font-semibold"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Ambil Obat / Perlengkapan dari Stok UKS (Potong Stok Otomatis)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-9 relative">
                      <Pill className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                      <select
                        value={selectedMedicineId}
                        onChange={(e) => {
                          setSelectedMedicineId(e.target.value);
                          setMedicineQty(1);
                        }}
                        className="w-full pl-9 pr-3 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold text-[#0F172A] focus:border-[#059669] outline-none"
                      >
                        <option value="">-- Tanpa Obat / Hanya Observasi --</option>
                        {medicines.map((m) => (
                          <option key={m.id} value={m.id} disabled={m.stock <= 0}>
                            {m.name} (Stok: {m.stock} {m.unit}){m.stock <= 0 ? ' - HABIS' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        min={1}
                        max={selectedMedicine ? Math.max(1, selectedMedicine.stock) : 99}
                        disabled={!selectedMedicineId}
                        value={medicineQty}
                        onChange={(e) => setMedicineQty(Math.max(1, Number(e.target.value) || 1))}
                        aria-label="Jumlah obat"
                        className="w-full px-3 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-mono font-bold text-center disabled:opacity-50"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={formData.medication}
                    onChange={(e) => setFormData({ ...formData, medication: e.target.value })}
                    placeholder="Catatan obat tambahan / dosis (opsional, misal: Kompres hangat)"
                    className="w-full px-3.5 py-2 bg-[#F8FAFC] border border-slate-200 rounded-xl text-xs font-semibold"
                  />
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">Tingkat Keparahan</label>
                <div className="flex flex-wrap gap-2.5">
                  {(['ringan', 'sedang', 'berat'] as const).map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setFormData({ ...formData, severity: sev })}
                      className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold uppercase border transition-colors ${
                        formData.severity === sev
                          ? sev === 'berat'
                            ? 'bg-rose-600 border-rose-600 text-white'
                            : sev === 'sedang'
                            ? 'bg-amber-500 border-amber-500 text-white'
                            : 'bg-[#059669] border-[#059669] text-white'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      {sev}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">Status Kunjungan</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as UksStatus })}
                  className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                >
                  <option value="Sudah Ditangani">Sudah Ditangani</option>
                  <option value="Sedang Istirahat di UKS">Sedang Istirahat di UKS</option>
                  <option value="Perlu Rujukan">Perlu Rujukan</option>
                  <option value="Sehat / Di Kelas">Sehat / Kembali ke Kelas</option>
                </select>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tindakan UKS</label>
                <input
                  type="text"
                  required
                  value={formData.action}
                  onChange={(e) => setFormData({ ...formData, action: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Catatan Petugas (Opsional)
                </label>
                <input
                  type="text"
                  value={formData.condition}
                  onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
                  placeholder="Orang tua diinfo / kondisi stabil..."
                  className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-1 py-3.5 bg-slate-100 text-slate-700 rounded-xl font-bold text-sm hover:bg-slate-200"
              >
                Kembali
              </button>
              <button
                type="submit"
                className="flex-[2] py-3.5 bg-[#059669] hover:bg-brand-700 text-white rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm"
              >
                <CheckCircle2 size={18} /> Simpan Kunjungan UKS
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <div className="text-center py-10 space-y-5">
            <div className="w-20 h-20 bg-brand-50 text-[#059669] rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 size={46} />
            </div>
            <h2 className="text-2xl font-display font-black text-[#0F172A]">Pencatatan Berhasil!</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Rekam kunjungan untuk{' '}
              <span className="font-bold text-[#0F172A]">{selectedStudent?.fullName}</span> telah
              tersimpan dan otomatis memperbarui dashboard UKS serta portal siswa.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {savedVisit && selectedStudent && (
                <>
                  <a
                    href={buildParentWhatsAppUrl({
                      guardianPhone: selectedStudent.guardianPhone,
                      studentName: savedVisit.student_name,
                      studentClass: savedVisit.student_class,
                      visitDate: savedVisit.visit_date,
                      complaint: savedVisit.complaint,
                      action: savedVisit.action,
                      medication: savedVisit.medication,
                      status: savedVisit.status,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-3.5 bg-[#059669] hover:bg-brand-700 text-white rounded-xl font-bold text-sm inline-flex items-center gap-2 shadow-sm"
                  >
                    <MessageCircle size={17} /> Kirim Info ke WA Orang Tua
                  </a>
                  <button
                    type="button"
                    onClick={() => setLetterVisit(savedVisit)}
                    className="px-5 py-3.5 bg-white border border-slate-200 hover:bg-slate-50 text-[#0F172A] rounded-xl font-bold text-sm inline-flex items-center gap-2"
                  >
                    <FileText size={17} className="text-[#059669]" /> Buat Surat Izin / Rujukan
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setSelectedStudent(null);
                  setSavedVisit(null);
                  setSelectedMedicineId('');
                  setMedicineQty(1);
                  setSearch('');
                  setFormData({
                    complaint: '',
                    temperature: '36.7 °C',
                    bloodPressure: '110/75 mmHg',
                    medication: '',
                    severity: 'ringan',
                    action: 'Pemberian obat & istirahat UKS',
                    status: 'Sudah Ditangani',
                    condition: '',
                  });
                }}
                className="px-7 py-3.5 bg-[#0F172A] text-white rounded-xl font-bold text-sm hover:bg-slate-800 inline-flex items-center gap-2"
              >
                <Plus size={17} /> Input Kunjungan Baru
              </button>
            </div>
          </div>
        )}
      </motion.div>

      <MedicalLetterModal visit={letterVisit} onClose={() => setLetterVisit(null)} />

      {/* Quick Register Student Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddModalOpen(false)}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 16, opacity: 0 }}
              className="relative w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-xl font-display font-black text-[#0F172A]">Daftar Siswa Baru</h3>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-400"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleQuickRegister} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">NIS *</label>
                    <input
                      type="text"
                      required
                      value={newStudentFormData.nis}
                      onChange={(e) =>
                        setNewStudentFormData({ ...newStudentFormData, nis: e.target.value })
                      }
                      placeholder="2026091"
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-mono font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Kelas *</label>
                    <input
                      type="text"
                      required
                      value={newStudentFormData.className}
                      onChange={(e) =>
                        setNewStudentFormData({ ...newStudentFormData, className: e.target.value })
                      }
                      placeholder="X IPA 1"
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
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
                    value={newStudentFormData.fullName}
                    onChange={(e) =>
                      setNewStudentFormData({ ...newStudentFormData, fullName: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Riwayat Alergi (Opsional)
                  </label>
                  <input
                    type="text"
                    value={newStudentFormData.allergies}
                    onChange={(e) =>
                      setNewStudentFormData({ ...newStudentFormData, allergies: e.target.value })
                    }
                    placeholder="Contoh: Alergi Kacang, Amoxicillin"
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-[#059669] text-white font-bold text-sm inline-flex items-center justify-center gap-1.5"
                  >
                    <Check size={16} /> Simpan & Pilih
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.visible}
        onClose={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </div>
  );
}

function StepIndicator({
  active,
  number,
  label,
}: {
  active: boolean;
  number: number;
  label: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm ${
          active ? 'bg-[#059669] text-white' : 'bg-slate-200 text-slate-500'
        }`}
      >
        {number}
      </div>
      <span className={`text-xs font-bold ${active ? 'text-[#059669]' : 'text-slate-400'}`}>
        {label}
      </span>
    </div>
  );
}
