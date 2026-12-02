import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import {
  HeartPulse,
  Lock,
  AlertCircle,
  UserCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
  Stethoscope,
  GraduationCap,
  KeyRound,
  Mail,
  Phone,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useUksData } from '../contexts/UksDataContext';
import { UserRole } from '../types/uks';
import Toast, { ToastType } from '../components/Toast';

type AuthTab = 'login' | 'register';

export default function LoginPage() {
  const [activeTab, setActiveTab] = useState<AuthTab>('login');

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register state
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('petugas');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regAccessCode, setRegAccessCode] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: ToastType; visible: boolean }>({
    message: '',
    type: 'success',
    visible: false,
  });

  const navigate = useNavigate();
  const { user, loading: authLoading, supabaseConfigured, signInWithIdentifier, createAccount } = useAuth();
  const { ensureStudentForAccount } = useUksData();

  useEffect(() => {
    if (user && !authLoading) {
      navigate('/app', { replace: true });
    }
  }, [user, authLoading, navigate]);

  const showToast = (message: string, type: ToastType = 'success') => {
    setToast({ message, type, visible: true });
  };

  const handleFillDemo = (targetRole: UserRole) => {
    setError(null);
    setActiveTab('login');
    if (targetRole === 'admin') {
      setIdentifier('admin@sanaschola.id');
      setPassword('AdminUKS2026');
      showToast('Akun demo Admin diisi. Klik Masuk Sekarang untuk uji coba.', 'info');
    } else if (targetRole === 'petugas') {
      setIdentifier('petugas.uks');
      setPassword('PetugasUKS2026');
      showToast('Akun demo Petugas UKS diisi. Klik Masuk Sekarang untuk uji coba.', 'info');
    } else {
      setIdentifier('2026001');
      setPassword('Siswa2026');
      showToast('Akun demo Siswa (Raka Pratama · NIS 2026001) diisi.', 'info');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    setError(null);

    try {
      const result = await signInWithIdentifier(identifier, password);
      if (!result.ok) {
        setError(result.error || 'Gagal masuk. Periksa kembali kredensial Anda.');
        return;
      }
      navigate('/app', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Terjadi kendala saat memproses login.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    setError(null);
    try {
      const result = await createAccount({
        fullName: regFullName,
        username: regUsername,
        role: regRole,
        password: regPassword,
        email: regEmail,
        phone: regPhone,
        accessCode: regAccessCode,
        requireAccessCode: true,
      });

      if (!result.ok || !result.account) {
        setError(result.error || 'Pendaftaran gagal. Periksa kembali isian formulir.');
        showToast(result.error || 'Pendaftaran gagal', 'error');
        return;
      }

      if (result.account.role === 'siswa') {
        await ensureStudentForAccount({
          nis: result.account.username,
          fullName: result.account.fullName,
          phone: result.account.phone,
        });
      }

      showToast(`Akun ${result.account.fullName} berhasil dibuat! Silakan masuk.`, 'success');
      setIdentifier(result.account.username);
      setPassword(regPassword);
      setRegFullName('');
      setRegUsername('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
      setRegAccessCode('');
      setActiveTab('login');
    } catch (err: any) {
      setError(err?.message || 'Pendaftaran gagal.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col lg:flex-row overflow-x-hidden">
      {/* Kolom Kiri: Branding */}
      <div className="lg:w-5/12 p-5 sm:p-10 lg:p-16 flex flex-col justify-between bg-white border-b lg:border-b-0 lg:border-r border-slate-200 relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-8 sm:mb-12 lg:mb-16">
            <Link to="/" className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 bg-[#059669] rounded-xl flex items-center justify-center shadow-sm">
                <HeartPulse className="text-white" size={22} />
              </div>
              <span className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[#0F172A]">
                SanaSchola
              </span>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#059669] transition-colors"
            >
              <ArrowLeft size={15} /> Beranda
            </Link>
          </div>

          <div className="max-w-md">
            <p className="text-xs font-extrabold text-[#059669] uppercase tracking-widest mb-3 sm:mb-4">
              Portal Kesehatan Sekolah Terpadu
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-black text-[#0F172A] leading-[1.12] mb-4 sm:mb-6 [text-wrap:balance]">
              Kesehatan Itu Inti, <span className="text-[#059669]">Kami Ada Disini.</span>
            </h1>
            <p className="text-sm sm:text-lg text-slate-600 font-medium leading-relaxed">
              Masuk menggunakan Email, Nomor Telepon, Username, atau NIS Anda untuk mengakses dashboard Admin, Petugas UKS, maupun Portal Siswa.
            </p>
          </div>
        </div>

        <div className="relative z-10 pt-8 sm:pt-10 border-t border-slate-100 mt-8 sm:mt-12 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <p className="text-2xl font-black text-[#0F172A] tabular-nums">90+</p>
            <p className="text-xs font-bold text-slate-500 mt-0.5">Profil Siswa</p>
          </div>
          <div>
            <p className="text-2xl font-black text-[#059669]">3 Peran</p>
            <p className="text-xs font-bold text-slate-500 mt-0.5">Admin · UKS · Siswa</p>
          </div>
          <div>
            <p className="text-2xl font-black text-[#0F172A]">Real-Time</p>
            <p className="text-xs font-bold text-slate-500 mt-0.5">Pantauan UKS</p>
          </div>
        </div>
      </div>

      {/* Kolom Kanan: Form Auth Multi-Identifier & Registrasi */}
      <div className="lg:w-7/12 flex items-center justify-center p-4 sm:p-10 lg:p-16 bg-[#F8FAFC]">
        <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-10">
          {/* Switcher Masuk / Daftar Akun */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-slate-100 rounded-2xl mb-6 sm:mb-8">
            <button
              type="button"
              onClick={() => {
                setActiveTab('login');
                setError(null);
              }}
              className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                activeTab === 'login'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-slate-500 hover:text-[#0F172A]'
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('register');
                setError(null);
              }}
              className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                activeTab === 'register'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-slate-500 hover:text-[#0F172A]'
              }`}
            >
              Daftar Petugas / Admin
            </button>
          </div>

          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-2xl mb-6 flex items-start gap-3"
              >
                <AlertCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm font-semibold leading-relaxed">{error}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {!supabaseConfigured && (
            <div className="mb-5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold flex items-start gap-2.5">
              <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <span>
                Konfigurasi <span className="font-mono">VITE_SUPABASE_URL</span> &{' '}
                <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> belum diisi. Mode pratinjau berjalan sementara di memori browser.
              </span>
            </div>
          )}

          {activeTab === 'login' ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-display font-black text-[#0F172A]">
                  Masuk ke SanaSchola
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Gunakan satu kolom login fleksibel untuk seluruh peran sekolah.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-bold text-slate-700 mb-2"
                  >
                    Email, No. Telepon, atau Username / NIS
                  </label>
                  <div className="relative">
                    <UserCircle
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                      size={18}
                    />
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Contoh: admin@sanaschola.id, 0813..., petugas.uks, atau 2026001"
                      className="w-full pl-11 pr-4 py-3.5 bg-[#F8FAFC] border border-slate-200 rounded-2xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold text-[#0F172A] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-bold text-slate-700 mb-2"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                      size={18}
                    />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password Anda"
                      className="w-full pl-11 pr-12 py-3.5 bg-[#F8FAFC] border border-slate-200 rounded-2xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold text-[#0F172A] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0F172A] transition-colors"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-[#059669] hover:bg-brand-700 text-white rounded-2xl font-bold text-sm transition-colors shadow-sm disabled:opacity-50"
                >
                  {loading ? 'Memverifikasi...' : 'Masuk Sekarang'}
                </button>
              </form>

              {/* 1-Klik Isi Otomatis Akun Demo */}
              <div className="pt-5 border-t border-slate-200">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles size={15} className="text-[#059669]" />
                  <p className="text-xs font-extrabold text-[#0F172A] uppercase tracking-wider">
                    Isi Otomatis Akun Demo
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleFillDemo('admin')}
                    className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:border-[#059669] hover:bg-brand-50 text-xs font-bold text-[#0F172A] transition-colors"
                  >
                    <ShieldCheck size={15} className="text-[#059669]" />
                    Demo Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFillDemo('petugas')}
                    className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:border-[#059669] hover:bg-brand-50 text-xs font-bold text-[#0F172A] transition-colors"
                  >
                    <Stethoscope size={15} className="text-[#059669]" />
                    Demo Petugas
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFillDemo('siswa')}
                    className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:border-[#059669] hover:bg-brand-50 text-xs font-bold text-[#0F172A] transition-colors"
                  >
                    <GraduationCap size={15} className="text-[#059669]" />
                    Demo Siswa
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-2.5 leading-relaxed">
                  Tip: Semua 90 siswa (NIS <span className="font-mono font-bold">2026001</span>–
                  <span className="font-mono font-bold">2026090</span>) dapat masuk dengan sandi{' '}
                  <span className="font-mono font-bold">Siswa2026</span>.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-display font-black text-[#0F172A]">
                  Buat Akun Baru
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Daftarkan akun Admin, Petugas UKS, atau Siswa agar siap digunakan login.
                </p>
              </div>

              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Nama Lengkap <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="Contoh: Ns. Lestari Putri"
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Username / NIS <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="Contoh: lestari.uks atau 2026091"
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Peran Akun (Role) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value as UserRole)}
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold"
                  >
                    <option value="petugas">Petugas UKS</option>
                    <option value="admin">Admin Sekolah</option>
                    <option value="siswa">Siswa</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Email <span className="text-slate-400 font-normal">(Fleksibel)</span>
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="nama@sekolah.sch.id"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      No. Telepon <span className="text-slate-400 font-normal">(Fleksibel)</span>
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                      <input
                        type="tel"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold font-mono"
                      />
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 -mt-1">
                  Cukup isi salah satu antara Email atau No. Telepon (atau keduanya).
                </p>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Password <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full pl-10 pr-10 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0F172A]"
                    >
                      {showRegPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {(regRole === 'admin' || regRole === 'petugas') && (
                  <div className="p-4 rounded-2xl bg-brand-50/70 border border-brand-200 space-y-2">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-brand-900">
                      <KeyRound size={14} className="text-[#059669]" />
                      Kode Akses Sekolah <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={regAccessCode}
                      onChange={(e) => setRegAccessCode(e.target.value)}
                      placeholder="Masukkan kode sekolah"
                      className="w-full px-3.5 py-2.5 bg-white border border-brand-200 rounded-xl focus:border-[#059669] outline-none text-sm font-bold font-mono uppercase tracking-wider"
                    />
                    <p className="text-[11px] text-brand-800">
                      Kode akses sekolah default: <span className="font-mono font-bold">SANASCHOLA2026</span>
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3.5 bg-[#0F172A] hover:bg-slate-800 text-white rounded-2xl font-bold text-sm transition-colors flex items-center justify-center gap-2"
                >
                  <CheckCircle2 size={17} /> Daftarkan Akun Sekarang
                </button>
              </form>
            </div>
          )}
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
