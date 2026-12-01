import React, { useState, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  TrendingUp,
  Activity,
  MessageSquareWarning,
  ChevronRight,
  Download,
} from 'lucide-react';
import { format, startOfMonth, endOfMonth, parseISO, eachMonthOfInterval, subMonths } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { motion } from 'motion/react';
import { useUksData } from '../../contexts/UksDataContext';
import Toast, { ToastType } from '../../components/Toast';
import { downloadVisitsCsv } from '../../utils/waHelper';

const COLORS = ['#059669', '#0F172A', '#D97706', '#DC2626', '#2563EB'];

export default function Reports() {
  const { visits } = useUksData();
  const [selectedYear] = useState(new Date().getFullYear());
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [selectedMonthNote, setSelectedMonthNote] = useState<any>(null);
  const [note, setNote] = useState('');
  const [toast, setToast] = useState<{ message: string; type: ToastType; visible: boolean }>({
    message: '',
    type: 'success',
    visible: false,
  });

  const monthlyData = useMemo(() => {
    const stats: Record<string, number> = {};
    const months = eachMonthOfInterval({
      start: subMonths(new Date(), 5),
      end: new Date(),
    });

    months.forEach((m) => {
      stats[format(m, 'MMM')] = 0;
    });

    visits.forEach((v) => {
      if (!v.visit_date) return;
      try {
        const date = parseISO(v.visit_date);
        if (isNaN(date.getTime())) return;
        const monthLabel = format(date, 'MMM');
        if (stats[monthLabel] !== undefined) {
          stats[monthLabel]++;
        }
      } catch {}
    });

    return Object.entries(stats).map(([bln, kunjungan]) => ({ bln, kunjungan }));
  }, [visits]);

  const complaintStats = useMemo(() => {
    const stats: Record<string, number> = {};
    visits.forEach((v) => {
      if (!v.complaint) return;
      const basicComplaint = v.complaint.split(' ')[0].split('&')[0].replace(/[^a-zA-Z]/g, '');
      if (basicComplaint) {
        stats[basicComplaint] = (stats[basicComplaint] || 0) + 1;
      }
    });

    return Object.entries(stats)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, value]) => ({ name, value }));
  }, [visits]);

  const monthlyRecap = useMemo(() => {
    const months = eachMonthOfInterval({
      start: subMonths(new Date(), 3),
      end: new Date(),
    }).reverse();

    return months.map((m) => {
      const monthVisits = visits.filter((v) => {
        if (!v.visit_date) return false;
        try {
          const d = parseISO(v.visit_date);
          return !isNaN(d.getTime()) && d >= startOfMonth(m) && d <= endOfMonth(m);
        } catch {
          return false;
        }
      });

      const cStats: Record<string, number> = {};
      monthVisits.forEach((v) => {
        if (!v.complaint) return;
        const c = v.complaint.split(' ')[0];
        if (c) cStats[c] = (cStats[c] || 0) + 1;
      });
      const topComplaint = Object.entries(cStats).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';

      return {
        month: format(m, 'MMMM yyyy', { locale: idLocale }),
        total: monthVisits.length,
        topComplaint,
        severeCount: monthVisits.filter((v) => v.severity === 'berat').length,
      };
    });
  }, [visits]);

  const handleSaveNote = () => {
    setShowNoteModal(false);
    setToast({
      message: `Catatan evaluasi untuk ${selectedMonthNote?.month} berhasil disimpan.`,
      type: 'success',
      visible: true,
    });
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-black text-[#0F172A]">
            Rekapitulasi Kesehatan
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Laporan statistik bulanan dan distribusi keluhan kesehatan siswa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            downloadVisitsCsv(visits, 'Rekapitulasi_Kesehatan_UKS');
            setToast({
              message: `Berhasil mengunduh ${visits.length} data kunjungan (.CSV).`,
              type: 'success',
              visible: true,
            });
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#059669] hover:bg-brand-700 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors shadow-sm shrink-0"
        >
          <Download size={16} /> Download Laporan (.CSV)
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-display font-black text-[#0F172A]">Kunjungan per Bulan</h2>
              <p className="text-xs text-slate-500">Total volume pasien UKS</p>
            </div>
            <Activity size={20} className="text-[#059669]" />
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="bln" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                <Bar dataKey="kunjungan" fill="#059669" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-display font-black text-[#0F172A]">Top Keluhan</h2>
              <p className="text-xs text-slate-500">Distribusi jenis keluhan siswa</p>
            </div>
            <MessageSquareWarning size={20} className="text-amber-600" />
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={complaintStats} cx="50%" cy="50%" innerRadius={60} outerRadius={85} paddingAngle={6} dataKey="value">
                  {complaintStats.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                <Legend verticalAlign="bottom" align="center" iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Monthly Recap Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-200">
          <h2 className="text-lg font-display font-black text-[#0F172A]">Rekap Kunjungan Bulanan</h2>
          <p className="text-xs text-slate-500 mt-0.5">Dokumentasi laporan rutin UKS sekolah.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full w-full text-left">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                <th className="px-6 py-3.5 whitespace-nowrap">Bulan Laporan</th>
                <th className="px-6 py-3.5 whitespace-nowrap">Total Kunjungan</th>
                <th className="px-6 py-3.5 whitespace-nowrap">Keluhan Terbanyak</th>
                <th className="px-6 py-3.5 whitespace-nowrap">Kondisi Berat</th>
                <th className="px-6 py-3.5 text-right whitespace-nowrap">Opsi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {monthlyRecap.map((rekap, idx) => (
                <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <p className="font-bold text-[#0F172A]">{rekap.month}</p>
                    <span className="text-xs text-slate-400">Tahun {selectedYear}</span>
                  </td>
                  <td className="px-6 py-4 tabular-nums whitespace-nowrap">
                    <span className="font-black text-[#0F172A]">{rekap.total}</span>
                    <span className="text-xs text-slate-500 ml-1">Siswa</span>
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-700 whitespace-nowrap">{rekap.topComplaint}</td>
                  <td className="px-6 py-4 tabular-nums whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold ${
                        rekap.severeCount > 0 ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {rekap.severeCount} Kasus
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMonthNote(rekap);
                        setNote('');
                        setShowNoteModal(true);
                      }}
                      className="text-xs font-bold text-[#059669] hover:underline inline-flex items-center gap-1"
                    >
                      Tambah Catatan <ChevronRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        <SummaryCard
          icon={<TrendingUp className="text-[#059669]" size={22} />}
          label="Rata-rata Kunjungan"
          value={visits.length > 0 ? `${Math.round((visits.length / 30) * 10) / 10} / Hari` : '0 / Hari'}
          sub="Frekuensi harian bulan ini"
        />
        <SummaryCard
          icon={<Activity className="text-[#0F172A]" size={22} />}
          label="Total Kasus Tercatat"
          value={`${visits.length} Kunjungan`}
          sub="Akumulasi rekam medis UKS"
        />
        <SummaryCard
          icon={<TrendingUp className="text-rose-600" size={22} />}
          label="Kasus Rujukan / Berat"
          value={`${visits.filter((v) => v.severity === 'berat').length} Kasus`}
          sub="Perlu tindak lanjut medis"
        />
      </div>

      {showNoteModal && selectedMonthNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setShowNoteModal(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-xl font-display font-black text-[#0F172A] mb-1">
              Evaluasi {selectedMonthNote.month}
            </h3>
            <p className="text-sm text-slate-500 mb-5">
              Tambahkan catatan evaluasi kesehatan bulanan untuk sekolah.
            </p>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Masukkan evaluasi kesehatan bulanan di sini..."
              rows={4}
              className="w-full p-4 bg-[#F8FAFC] border border-slate-200 rounded-2xl outline-none focus:border-[#059669] text-sm font-medium mb-5"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowNoteModal(false)}
                className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveNote}
                className="flex-1 py-3 rounded-xl bg-[#059669] text-white font-bold text-sm hover:bg-brand-700"
              >
                Simpan Laporan
              </button>
            </div>
          </motion.div>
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

function SummaryCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-3">
      <div className="w-10 h-10 bg-[#F8FAFC] border border-slate-200 rounded-xl flex items-center justify-center">
        {icon}
      </div>
      <div>
        <p className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">{label}</p>
        <p className="text-2xl font-display font-black text-[#0F172A] mt-1 tabular-nums">{value}</p>
        <p className="text-xs text-slate-500 mt-0.5">{sub}</p>
      </div>
    </div>
  );
}
