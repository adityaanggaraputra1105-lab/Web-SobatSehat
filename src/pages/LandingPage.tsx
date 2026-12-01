/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import {
  HeartPulse,
  ShieldCheck,
  Activity,
  ArrowRight,
  BellRing,
  PackageCheck,
  FileBarChart2,
  ClipboardPlus,
  AlertTriangle,
  Send,
  Pill,
  UserSearch,
  Stethoscope,
  RefreshCw,
  Menu,
  X,
  ChevronDown,
  CheckCircle2,
  Clock,
  UserCheck,
  Building2,
  Users,
} from 'lucide-react';

type RoleKey = 'petugas' | 'kepsek' | 'ortu';

interface RoleData {
  label: string;
  headline: string;
  description: string;
  benefits: string[];
  previewTitle: string;
  previewSubtitle: string;
  previewBadge: string;
  previewItems: { label: string; value: string; note?: string; tone?: 'emerald' | 'amber' | 'slate' }[];
  previewFooter: string;
}

const ROLE_DATA: Record<RoleKey, RoleData> = {
  petugas: {
    label: 'Petugas UKS / Perawat',
    headline: 'Penanganan Siswa Lebih Cepat, Bebas Salah Catat',
    description:
      'Cari profil kesehatan siswa dalam hitungan detik tanpa perlu membongkar arsip kertas saat siswa membutuhkan pertolongan segera.',
    benefits: [
      'Akses instan riwayat alergi obat, makanan, dan kondisi medis bawaan siswa.',
      'Form pencatatan keluhan, suhu tubuh, dan tindakan medis terstruktur rapi.',
      'Pengingat otomatis stok obat UKS menipis atau mendekati tanggal kedaluwarsa.',
      'Ekspor laporan kunjungan harian dan bulanan tanpa rekap manual ulang.',
    ],
    previewTitle: 'Kartu Pemeriksaan Cepat',
    previewSubtitle: 'Nadia Putri · Kelas X IPS 1',
    previewBadge: 'Peringatan Alergi Aktif',
    previewItems: [
      { label: 'Riwayat Alergi', value: 'Kacang & Aspirin', note: 'Hindari obat mengandung salisilat', tone: 'amber' },
      { label: 'Suhu & Keluhan', value: '37.8 °C · Pusing Ringan', tone: 'slate' },
      { label: 'Tindakan UKS', value: 'Kompres & Istirahat 30 Menit', tone: 'emerald' },
    ],
    previewFooter: 'Notifikasi otomatis siap dikirim ke wali kelas dan orang tua.',
  },
  kepsek: {
    label: 'Kepala Sekolah & Guru',
    headline: 'Pantau Tren Kesehatan Sekolah Secara Menyeluruh',
    description:
      'Dapatkan gambaran nyata kondisi kesehatan siswa per kelas maupun tingkat sekolah untuk pengambilan kebijakan preventif yang tepat.',
    benefits: [
      'Ringkasan kunjungan UKS harian, kasus rujukan, dan tren keluhan terbanyak.',
      'Wali kelas langsung terinfo ketika siswa izin beristirahat di ruang UKS.',
      'Laporan kesehatan sekolah standar siap unduh untuk rapat evaluasi berkala.',
      'Transparansi penggunaan logistik obat dan fasilitas UKS setiap bulan.',
    ],
    previewTitle: 'Ringkasan Kesehatan Bulanan',
    previewSubtitle: 'Periode Berjalan · Seluruh Tingkat',
    previewBadge: 'Laporan Terverifikasi',
    previewItems: [
      { label: 'Total Kunjungan UKS', value: '148 Kunjungan', note: '94% ditangani tuntas di sekolah', tone: 'emerald' },
      { label: 'Keluhan Dominan', value: 'Demam Ringan & Kelelahan', tone: 'slate' },
      { label: 'Kasus Rujukan Faskes', value: '5 Siswa', note: 'Seluruhnya terkonfirmasi wali murid', tone: 'amber' },
    ],
    previewFooter: 'Rekapitulasi tersedia dalam format siap cetak kapan saja.',
  },
  ortu: {
    label: 'Orang Tua Siswa',
    headline: 'Tenang Memantau Kondisi Anak Selama di Sekolah',
    description:
      'Tidak ada lagi kabar terlambat. Orang tua menerima informasi akurat ketika anak masuk UKS hingga penanganan yang diberikan.',
    benefits: [
      'Pemberitahuan real-time saat anak melapor ke UKS lengkap dengan jam masuk.',
      'Informasi jelas mengenai keluhan, obat yang diberikan, dan anjuran istirahat.',
      'Peringatan segera apabila kondisi siswa memerlukan penjemputan atau rujukan.',
      'Data alergi dan catatan medis anak tersimpan aman untuk tindakan darurat.',
    ],
    previewTitle: 'Pembaruan Kondisi Siswa',
    previewSubtitle: 'Raka Pratama · XI IPA 2',
    previewBadge: 'Terkirim ke Wali Murid',
    previewItems: [
      { label: 'Waktu Masuk UKS', value: '09.40 WIB · Ditangani Perawat', tone: 'emerald' },
      { label: 'Keluhan & Suhu', value: 'Demam Ringan (37.6 °C)', tone: 'slate' },
      { label: 'Status Saat Ini', value: 'Stabil · Istirahat di UKS', note: 'Tidak perlu penjemputan segera', tone: 'emerald' },
    ],
    previewFooter: 'Orang tua dapat memantau perkembangan hingga siswa kembali ke kelas.',
  },
};

const FAQ_ITEMS = [
  {
    question: 'Bagaimana keamanan dan privasi data rekam medis siswa di SanaSchola?',
    answer:
      'Setiap catatan kesehatan siswa dilindungi kontrol akses berbasis peran. Hanya petugas UKS dan pihak berwenang yang dapat mengakses detail medis sensitif, sementara data alergi dan riwayat kunjungan tersimpan terenkripsi.',
  },
  {
    question: 'Apakah sekolah perlu menginstal aplikasi atau server khusus?',
    answer:
      'Tidak perlu. SanaSchola berjalan langsung melalui browser di komputer UKS, laptop guru, maupun tablet tanpa instalasi rumit atau pengadaan server lokal.',
  },
  {
    question: 'Bisakah data siswa dan kelas disesuaikan dengan struktur sekolah kami?',
    answer:
      'Bisa. Petugas atau admin sekolah dapat menambahkan, memperbarui, dan mengelompokkan data siswa berdasarkan NIS/NISM, rombongan belajar, serta faktor risiko atau riwayat alergi masing-masing.',
  },
  {
    question: 'Bagaimana cara mencoba demo SanaSchola sebelum diterapkan di sekolah?',
    answer:
      'Anda dapat langsung menekan tombol Coba Demo atau Masuk Sekarang untuk melihat alur pencatatan kunjungan UKS, daftar siswa, hingga rekap laporan secara langsung.',
  },
];

const NAV_LINKS = [
  { label: 'Fitur', href: '#fitur' },
  { label: 'Cara Kerja', href: '#cara-kerja' },
  { label: 'Manfaat', href: '#manfaat' },
  { label: 'FAQ', href: '#faq' },
];

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeRole, setActiveRole] = useState<RoleKey>('petugas');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const handleSmoothScroll = (e: React.MouseEvent<HTMLAnchorElement>, targetId: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const id = targetId.replace('#', '');
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const currentRole = ROLE_DATA[activeRole];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] overflow-x-hidden">
      {/* Sticky Navbar */}
      <header className="fixed top-0 inset-x-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-3 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#059669] rounded-lg">
            <div className="w-9 h-9 sm:w-10 sm:h-10 bg-brand-600 rounded-xl flex items-center justify-center shadow-sm">
              <HeartPulse size={20} className="text-white" />
            </div>
            <span className="text-lg sm:text-xl font-display font-bold text-[#0F172A] tracking-tight">SanaSchola</span>
          </Link>

          {/* Zone 2: Center Navigation Links */}
          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-600">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleSmoothScroll(e, item.href)}
                className="relative py-1 hover:text-[#059669] transition-colors whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-0.5 after:bg-[#059669] hover:after:w-full after:transition-all after:duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#059669] rounded"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: Primary Action & Mobile Toggle */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 bg-[#059669] text-white text-sm rounded-xl font-bold hover:bg-brand-700 transition-colors shadow-sm whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669]"
            >
              Masuk Sekarang
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-[#059669]"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 shadow-lg max-h-[80vh] overflow-y-auto">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleSmoothScroll(e, item.href)}
                className="block py-2.5 px-3 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#059669] transition-colors"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-2 border-t border-slate-100">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center px-5 py-3 bg-[#059669] text-white text-sm rounded-xl font-bold hover:bg-brand-700 transition-colors"
              >
                Masuk Sekarang
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="pt-24 sm:pt-32 lg:pt-40 pb-14 sm:pb-16 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-100 text-brand-700 rounded-lg text-xs font-black uppercase tracking-widest mb-6">
              <Activity size={14} />
              <span>Digital Health Monitoring</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-black text-[#0F172A] leading-[1.1] mb-6 [text-wrap:balance]">
              Kesehatan Itu Inti, <span className="text-[#059669]">Kami Ada Disini.</span>
            </h1>
            <p className="text-lg sm:text-xl text-slate-600 font-medium leading-relaxed mb-9 max-w-lg">
              Sistem manajemen UKS digital yang memudahkan pencatatan riwayat medis, peringatan alergi, dan pemantauan kesehatan siswa secara real-time.
            </p>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <Link
                to="/login"
                className="px-6 py-3.5 sm:px-7 sm:py-4 bg-[#0F172A] text-white rounded-2xl font-bold inline-flex items-center gap-3 hover:bg-slate-800 transition-colors shadow-lg whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
              >
                Coba Demo <ArrowRight size={18} />
              </Link>
              <a
                href="#fitur"
                onClick={(e) => handleSmoothScroll(e, '#fitur')}
                className="px-6 py-3.5 sm:px-7 sm:py-4 bg-white border border-slate-200 text-slate-700 rounded-2xl font-bold hover:bg-slate-100/70 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669]"
              >
                Pelajari Dulu
              </a>
            </div>
          </motion.div>

          {/* Hero Preview Card: Status UKS Hari Ini */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-8 space-y-5 sm:space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-black text-[#0F172A]">Status UKS Hari Ini</h2>
                <p className="text-xs font-medium text-slate-500 mt-0.5">Ringkasan operasional ruang kesehatan</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#059669] bg-brand-50 px-3 py-1 rounded-lg uppercase tracking-wide whitespace-nowrap shrink-0">
                <Activity size={13} />
                Live Update
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div className="bg-[#F8FAFC] p-4 sm:p-5 rounded-xl border border-slate-200/80">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Pasien</p>
                <p className="text-2xl sm:text-3xl font-black text-[#059669] tabular-nums">24</p>
              </div>
              <div className="bg-[#F8FAFC] p-4 sm:p-5 rounded-xl border border-slate-200/80">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Rujukan</p>
                <p className="text-2xl sm:text-3xl font-black text-rose-600 tabular-nums">2</p>
              </div>
            </div>

            {/* Aktivitas Terkini */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Aktivitas Terkini</h3>
                <span className="text-xs font-medium text-slate-400">Hari ini</span>
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl bg-[#F8FAFC]/70">
                <div className="px-4 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A] truncate">Raka Pratama (XI IPA 2)</p>
                    <p className="text-xs text-slate-600 mt-0.5">Demam Ringan · Orang Tua Terinfo</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] whitespace-nowrap shrink-0 mt-0.5">
                    <Clock size={12} /> 09:42
                  </span>
                </div>
                <div className="px-4 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A] truncate">Nadia Putri (X IPS 1)</p>
                    <p className="text-xs text-slate-600 mt-0.5">Riwayat Alergi Kacang · Ditangani</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 whitespace-nowrap shrink-0 mt-0.5">
                    <AlertTriangle size={12} /> Alergi
                  </span>
                </div>
                <div className="px-4 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A] truncate">Dimas Wijaya (XII IPA 1)</p>
                    <p className="text-xs text-slate-600 mt-0.5">Keseleo Ringan · Istirahat UKS</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 whitespace-nowrap shrink-0 mt-0.5">
                    <CheckCircle2 size={12} /> Stabil
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 bg-[#059669] rounded-xl text-white">
              <p className="text-xs font-bold opacity-85 mb-1">Pemberitahuan Sistem</p>
              <p className="text-sm font-bold leading-snug">Pencatatan riwayat alergi siswa kini terintegrasi otomatis.</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Trust & Value Strip */}
      <section className="py-6 px-6">
        <div className="max-w-7xl mx-auto bg-white rounded-2xl border border-slate-200 px-6 py-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x lg:divide-slate-200">
            <TrustItem
              icon={<ShieldCheck size={20} />}
              text="Rekam Medis & Peringatan Alergi Otomatis"
            />
            <TrustItem
              icon={<BellRing size={20} />}
              text="Notifikasi Real-Time ke Wali Murid"
            />
            <TrustItem
              icon={<PackageCheck size={20} />}
              text="Pemantauan Stok Obat & Alat UKS"
            />
            <TrustItem
              icon={<FileBarChart2 size={20} />}
              text="Rekap Laporan Kesehatan Sekolah Instan"
            />
          </div>
        </div>
      </section>

      {/* Section Fitur Unggulan (#fitur) */}
      <section id="fitur" className="scroll-mt-24 py-20 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-14">
            <p className="text-xs font-extrabold text-[#059669] uppercase tracking-widest mb-3">Fitur Unggulan</p>
            <h2 className="text-3xl sm:text-4xl font-display font-black text-[#0F172A] leading-tight mb-4 [text-wrap:balance]">
              Dirancang Khusus untuk Operasional UKS Sekolah Modern
            </h2>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
              Gantikan buku catatan manual dengan alur kerja digital yang rapi, akurat, dan terhubung antara ruang UKS, wali kelas, dan orang tua.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <FeatureCard
              icon={<ClipboardPlus size={24} />}
              title="Pencatatan Kunjungan Cepat"
              description="Input keluhan, diagnosis awal, dan tindakan medis siswa dalam hitungan detik."
            />
            <FeatureCard
              icon={<AlertTriangle size={24} />}
              title="Peringatan Alergi & Riwayat Medis"
              description="Sistem otomatis memunculkan peringatan jika siswa memiliki riwayat alergi obat/makanan atau penyakit bawaan."
            />
            <FeatureCard
              icon={<Send size={24} />}
              title="Integrasi Notifikasi Orang Tua"
              description="Kirim update otomatis saat siswa masuk UKS, butuh penjemputan, atau dirujuk ke fasilitas kesehatan."
            />
            <FeatureCard
              icon={<Pill size={24} />}
              title="Manajemen Inventaris Obat"
              description="Pantau stok obat-obatan UKS, tanggal kedaluwarsa, dan laporan bulanan secara otomatis."
            />
          </div>
        </div>
      </section>

      {/* Section Cara Kerja (#cara-kerja) */}
      <section id="cara-kerja" className="scroll-mt-24 py-20 px-6 bg-white border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-14">
            <p className="text-xs font-extrabold text-[#059669] uppercase tracking-widest mb-3">Cara Kerja</p>
            <h2 className="text-3xl sm:text-4xl font-display font-black text-[#0F172A] leading-tight mb-4 [text-wrap:balance]">
              Alur Penanganan UKS dalam 3 Langkah Sederhana
            </h2>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
              Setiap kunjungan siswa tercatat dari awal datang hingga pembaruan status ke pihak terkait.
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            <StepCard
              step="01"
              icon={<UserSearch size={24} />}
              title="Siswa Melapor & Cek Data"
              description="Petugas mencari nama atau NIS siswa dan langsung melihat riwayat kesehatan serta alerginya sebelum bertindak."
            />
            <StepCard
              step="02"
              icon={<Stethoscope size={24} />}
              title="Penanganan & Pencatatan"
              description="Petugas mencatat keluhan, suhu tubuh, obat yang diberikan, atau status rujukan secara terstruktur."
            />
            <StepCard
              step="03"
              icon={<RefreshCw size={24} />}
              title="Update Otomatis"
              description="Sistem memperbarui dashboard UKS dan mengirimkan pemberitahuan ke wali kelas maupun orang tua."
            />
          </div>
        </div>
      </section>

      {/* Section Manfaat Berdasarkan Peran (#manfaat) */}
      <section id="manfaat" className="scroll-mt-24 py-20 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold text-[#059669] uppercase tracking-widest mb-3">Manfaat Terukur</p>
              <h2 className="text-3xl sm:text-4xl font-display font-black text-[#0F172A] leading-tight [text-wrap:balance]">
                Satu Platform untuk Seluruh Ekosistem Sekolah
              </h2>
            </div>

            {/* Interactive Tab Switcher */}
            <div
              role="tablist"
              aria-label="Pilih peran pengguna"
              className="inline-flex flex-wrap gap-1.5 p-1.5 bg-slate-200/70 rounded-xl self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeRole === 'petugas'}
                onClick={() => setActiveRole('petugas')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#059669] ${
                  activeRole === 'petugas'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <UserCheck size={16} className={activeRole === 'petugas' ? 'text-[#059669]' : ''} />
                Petugas UKS / Perawat
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeRole === 'kepsek'}
                onClick={() => setActiveRole('kepsek')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#059669] ${
                  activeRole === 'kepsek'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <Building2 size={16} className={activeRole === 'kepsek' ? 'text-[#059669]' : ''} />
                Kepala Sekolah & Guru
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeRole === 'ortu'}
                onClick={() => setActiveRole('ortu')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#059669] ${
                  activeRole === 'ortu'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <Users size={16} className={activeRole === 'ortu' ? 'text-[#059669]' : ''} />
                Orang Tua Siswa
              </button>
            </div>
          </div>

          {/* Tab Panel Content */}
          <div
            role="tabpanel"
            aria-label={currentRole.label}
            className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center"
          >
            <div className="lg:col-span-6 space-y-6">
              <div>
                <p className="text-xs font-bold text-[#059669] uppercase tracking-wider mb-2">
                  Peran · {currentRole.label}
                </p>
                <h3 className="text-2xl sm:text-3xl font-display font-black text-[#0F172A] leading-snug mb-3">
                  {currentRole.headline}
                </h3>
                <p className="text-slate-600 text-base leading-relaxed">
                  {currentRole.description}
                </p>
              </div>

              <ul className="space-y-3.5">
                {currentRole.benefits.map((benefit, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm sm:text-base text-slate-700 font-medium">
                    <CheckCircle2 size={18} className="text-[#059669] shrink-0 mt-0.5" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Role Preview Card */}
            <div className="lg:col-span-6">
              <div className="bg-[#F8FAFC] rounded-2xl border border-slate-200 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                  <div>
                    <h4 className="font-black text-[#0F172A] text-base">{currentRole.previewTitle}</h4>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">{currentRole.previewSubtitle}</p>
                  </div>
                  <span className="text-xs font-bold text-[#059669] bg-brand-50 border border-brand-200 px-3 py-1 rounded-lg whitespace-nowrap shrink-0">
                    {currentRole.previewBadge}
                  </span>
                </div>

                <div className="space-y-3">
                  {currentRole.previewItems.map((item, index) => (
                    <div
                      key={index}
                      className="bg-white rounded-xl border border-slate-200/90 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-500">{item.label}</p>
                        {item.note && <p className="text-xs text-slate-400 mt-0.5">{item.note}</p>}
                      </div>
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          item.tone === 'amber'
                            ? 'text-amber-700'
                            : item.tone === 'emerald'
                            ? 'text-[#059669]'
                            : 'text-[#0F172A]'
                        }`}
                      >
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>

                <p className="text-xs font-medium text-slate-500 pt-1">{currentRole.previewFooter}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section FAQ (#faq) */}
      <section id="faq" className="scroll-mt-24 py-20 px-6 bg-white border-t border-slate-200/80">
        <div className="max-w-4xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-extrabold text-[#059669] uppercase tracking-widest mb-3">Pertanyaan Umum</p>
            <h2 className="text-3xl sm:text-4xl font-display font-black text-[#0F172A] leading-tight mb-3 [text-wrap:balance]">
              Informasi yang Sering Ditanyakan Pihak Sekolah
            </h2>
            <p className="text-base text-slate-600">
              Jawaban ringkas seputar keamanan data medis siswa, implementasi, hingga akses demo platform.
            </p>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-[#F8FAFC]/50 overflow-hidden">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={idx} className="bg-white">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#059669]"
                  >
                    <span className="font-bold text-[#0F172A] text-base">{item.question}</span>
                    <ChevronDown
                      size={18}
                      className={`text-slate-500 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#059669]' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 pt-0 text-sm sm:text-base text-slate-600 leading-relaxed">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Closing CTA Banner */}
      <section className="py-12 sm:py-16 px-4 sm:px-6 bg-white">
        <div className="max-w-7xl mx-auto bg-[#0F172A] rounded-3xl px-6 py-10 sm:px-14 sm:py-16 relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold text-brand-400 uppercase tracking-widest mb-3">
                Mulai Transformasi UKS Digital
              </p>
              <h2 className="text-2xl sm:text-4xl font-display font-black text-white leading-tight mb-3 [text-wrap:balance]">
                Siap Modernisasi Layanan UKS Sekolah Anda?
              </h2>
              <p className="text-slate-300 text-sm sm:text-lg leading-relaxed">
                Coba langsung alur pencatatan kunjungan, pantauan alergi, dan rekap kesehatan siswa melalui portal demo SanaSchola.
              </p>
            </div>
            <div className="shrink-0">
              <Link
                to="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-7 py-4 bg-[#059669] text-white rounded-2xl font-bold hover:bg-brand-500 transition-colors shadow-lg whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Coba Demo Sekarang <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#F8FAFC] border-t border-slate-200 py-14 px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-[#059669] rounded-xl flex items-center justify-center">
                <HeartPulse size={20} className="text-white" />
              </div>
              <span className="text-xl font-display font-bold text-[#0F172A]">SanaSchola</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed max-w-sm">
              Platform manajemen Usaha Kesehatan Sekolah (UKS) digital untuk pencatatan kunjungan siswa, peringatan alergi, pemantauan stok obat, dan pelaporan kesehatan sekolah.
            </p>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs font-extrabold text-[#0F172A] uppercase tracking-wider mb-4">Tautan Cepat</h3>
            <ul className="space-y-2.5 text-sm font-medium text-slate-600">
              {NAV_LINKS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={(e) => handleSmoothScroll(e, item.href)}
                    className="hover:text-[#059669] transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-extrabold text-[#0F172A] uppercase tracking-wider mb-4">Akses Sistem</h3>
            <ul className="space-y-2.5 text-sm font-medium text-slate-600">
              <li>
                <Link to="/login" className="hover:text-[#059669] transition-colors">
                  Masuk Portal UKS
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#059669] transition-colors">
                  Coba Demo Aplikasi
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="max-w-7xl mx-auto mt-12 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-medium text-slate-500">
          <p>© {new Date().getFullYear()} SanaSchola. Hak Cipta Dilindungi.</p>
          <p>Sistem Manajemen Kesehatan Sekolah Digital</p>
        </div>
      </footer>
    </div>
  );
}

function TrustItem({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-3.5 lg:px-6 first:lg:pl-0 last:lg:pr-0">
      <div className="w-10 h-10 rounded-xl bg-brand-50 text-[#059669] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <p className="text-sm font-bold text-[#0F172A] leading-snug">{text}</p>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-7 hover:-translate-y-1 hover:border-brand-300 hover:shadow-md transition-all duration-200">
      <div className="w-12 h-12 bg-brand-50 text-[#059669] rounded-xl flex items-center justify-center mb-5">
        {icon}
      </div>
      <h3 className="text-lg font-black text-[#0F172A] mb-2.5 leading-snug">{title}</h3>
      <p className="text-slate-600 text-sm leading-relaxed">{description}</p>
    </div>
  );
}

function StepCard({
  step,
  icon,
  title,
  description,
}: {
  step: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-[#F8FAFC] rounded-2xl border border-slate-200 p-7 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-6">
          <span className="text-sm font-black text-[#059669] tracking-wider tabular-nums">
            Langkah {step}
          </span>
          <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 text-[#059669] flex items-center justify-center">
            {icon}
          </div>
        </div>
        <h3 className="text-xl font-black text-[#0F172A] mb-3">{title}</h3>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{description}</p>
      </div>
    </div>
  );
}
