import { useState, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useUksData } from '../../contexts/UksDataContext';
import {
  Search,
  Filter,
  Calendar,
  AlertCircle,
  Download,
  MessageCircle,
  FileText,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { VisitRecord } from '../../types/uks';
import { buildParentWhatsAppUrl, downloadVisitsCsv } from '../../utils/waHelper';
import MedicalLetterModal from '../../components/print/MedicalLetterModal';
import Toast, { ToastType } from '../../components/Toast';

export default function VisitHistory() {
  const { role, account } = useAuth();
  const { visits, students } = useUksData();

  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [letterVisit, setLetterVisit] = useState<VisitRecord | null>(null);
  const [toast, setToast] = useState<{ message: string; type: ToastType; visible: boolean }>({
    message: '',
    type: 'success',
    visible: false,
  });

  const phoneLookup = useMemo(() => {
    const map = new Map<string, string>();
    students.forEach((s) => {
      if (s.id) map.set(s.id, s.guardianPhone);
      if (s.nis) map.set(s.nis, s.guardianPhone);
    });
    return map;
  }, [students]);

  const scopedVisits = useMemo(() => {
    const identityKeys = new Set(
      [account?.id, account?.nis, account?.username]
        .filter(Boolean)
        .map((k) => String(k).trim().toLowerCase())
    );
    const activeName = (account?.fullName || '').trim().toLowerCase();

    const base =
      role === 'siswa'
        ? visits.filter((v) => {
            const keys = [v.student_id, v.student_nis, v.student_username]
              .filter(Boolean)
              .map((k) => String(k).trim().toLowerCase());
            if (keys.some((k) => identityKeys.has(k))) return true;
            return Boolean(activeName && v.student_name.trim().toLowerCase() === activeName);
          })
        : visits;

    return [...base].sort(
      (a, b) => new Date(b.visit_date).getTime() - new Date(a.visit_date).getTime()
    );
  }, [visits, role, account]);

  const filteredVisits = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedVisits.filter((v) => {
      const matchesSearch =
        !q ||
        v.student_name.toLowerCase().includes(q) ||
        v.complaint.toLowerCase().includes(q) ||
        v.student_class.toLowerCase().includes(q);
      const matchesSeverity = severityFilter === 'all' || v.severity === severityFilter;
      const matchesDate = !dateFilter || v.visit_date.startsWith(dateFilter);
      return matchesSearch && matchesSeverity && matchesDate;
    });
  }, [scopedVisits, searchTerm, severityFilter, dateFilter]);

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-black text-[#0F172A]">
            {role === 'siswa' ? 'Riwayat Medis Saya' : 'Data Kunjungan UKS'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {role === 'siswa'
              ? 'Daftar pemeriksaan kesehatan dan obat yang pernah diterima di UKS.'
              : 'Riwayat lengkap pasien yang ditangani oleh petugas UKS.'}
          </p>
        </div>
        {role !== 'siswa' && (
          <button
            type="button"
            onClick={() => {
              downloadVisitsCsv(filteredVisits, 'Data_Kunjungan_UKS');
              setToast({
                message: `Berhasil mengunduh ${filteredVisits.length} data kunjungan (.CSV).`,
                type: 'success',
                visible: true,
              });
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#059669] hover:bg-brand-700 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors shadow-sm shrink-0"
          >
            <Download size={16} /> Download Laporan (.CSV)
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
          <input
            type="text"
            placeholder="Cari siswa, kelas, atau keluhan..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-medium"
          />
        </div>

        <div className="flex items-center gap-2 bg-white px-4 border border-slate-200 rounded-xl">
          <Filter size={17} className="text-slate-400" />
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="w-full py-3 bg-transparent outline-none text-sm font-semibold"
          >
            <option value="all">Semua Tingkat Keparahan</option>
            <option value="ringan">Ringan</option>
            <option value="sedang">Sedang</option>
            <option value="berat">Berat / Rujukan</option>
          </select>
        </div>

        <div className="flex items-center gap-2 bg-white px-4 border border-slate-200 rounded-xl">
          <Calendar size={17} className="text-slate-400" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full py-3 bg-transparent outline-none text-sm font-semibold"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full w-full text-left">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                <th className="px-6 py-3.5 whitespace-nowrap">Waktu</th>
                <th className="px-6 py-3.5 whitespace-nowrap">Siswa</th>
                <th className="px-6 py-3.5 whitespace-nowrap">Keluhan & Vital</th>
                <th className="px-6 py-3.5 whitespace-nowrap">Tindakan & Obat</th>
                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-6 py-3.5 whitespace-nowrap">Urgensi</th>
                {role !== 'siswa' && <th className="px-6 py-3.5 text-right whitespace-nowrap">Layanan Cepat</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredVisits.map((visit) => {
                const guardianPhone =
                  phoneLookup.get(visit.student_id) ||
                  phoneLookup.get(visit.student_nis || '') ||
                  '';

                return (
                  <tr key={visit.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap tabular-nums">
                      {(() => {
                        try {
                          const parsed = parseISO(visit.visit_date);
                          return (
                            <>
                              <span className="font-bold text-[#0F172A] block">
                                {format(parsed, 'HH:mm')}
                              </span>
                              <span className="text-xs text-slate-400">
                                {format(parsed, 'dd MMM yyyy', { locale: idLocale })}
                              </span>
                            </>
                          );
                        } catch {
                          return '-';
                        }
                      })()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <p className="font-bold text-[#0F172A]">{visit.student_name}</p>
                      <p className="text-xs text-slate-500">{visit.student_class}</p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap max-w-[240px]">
                      <p className="font-semibold text-[#0F172A] truncate">{visit.complaint}</p>
                      {visit.temperature && (
                        <p className="text-xs text-slate-500 font-mono mt-0.5">
                          {visit.temperature} · {visit.blood_pressure || '-'}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap max-w-[240px]">
                      <p className="font-semibold text-slate-700 truncate">{visit.action}</p>
                      {visit.medication && (
                        <p className="text-xs text-slate-500 mt-0.5 truncate">Obat: {visit.medication}</p>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                          visit.status === 'Menunggu Pemeriksaan'
                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                            : visit.status === 'Sedang Ditangani' || visit.status === 'Sedang Istirahat di UKS'
                            ? 'bg-sky-50 text-sky-800 border-sky-200'
                            : visit.status === 'Perlu Rujukan'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-brand-50 text-[#059669] border-brand-200'
                        }`}
                      >
                        {visit.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                          visit.severity === 'berat'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : visit.severity === 'sedang'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-brand-50 text-[#059669] border-brand-200'
                        }`}
                      >
                        {visit.severity}
                      </span>
                    </td>
                    {role !== 'siswa' && (
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={buildParentWhatsAppUrl({
                              guardianPhone,
                              studentName: visit.student_name,
                              studentClass: visit.student_class,
                              visitDate: visit.visit_date,
                              complaint: visit.complaint,
                              action: visit.action,
                              medication: visit.medication,
                              status: visit.status,
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-brand-700 text-white text-xs font-bold transition-colors"
                          >
                            <MessageCircle size={13} /> Kirim Info ke WA Orang Tua
                          </a>
                          <button
                            type="button"
                            onClick={() => setLetterVisit(visit)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#0F172A] text-xs font-bold transition-colors"
                          >
                            <FileText size={13} className="text-[#059669]" /> Buat Surat Izin / Rujukan
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredVisits.length === 0 && (
          <div className="py-16 flex flex-col items-center justify-center text-slate-400">
            <AlertCircle size={40} className="mb-3 opacity-30" />
            <p className="font-bold text-sm">Tidak ada data kunjungan ditemukan.</p>
          </div>
        )}

        <div className="px-6 py-3.5 bg-[#F8FAFC] border-t border-slate-200 text-xs font-semibold text-slate-600 tabular-nums">
          Menampilkan {filteredVisits.length} catatan kunjungan
        </div>
      </div>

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
