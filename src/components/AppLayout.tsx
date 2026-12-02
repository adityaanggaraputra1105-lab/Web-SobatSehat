import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useUksData } from '../contexts/UksDataContext';
import {
  LayoutDashboard,
  Users,
  UserSquare,
  ClipboardPlus,
  History,
  PieChart,
  LogOut,
  HeartPulse,
  Menu,
  X,
  Pill,
  RefreshCw,
  Wifi,
  WifiOff,
  AlertTriangle,
} from 'lucide-react';
import { useState } from 'react';
import Toast, { ToastType } from './Toast';

export default function AppLayout() {
  const { account, role, signOut, refreshAccounts, supabaseConfigured } = useAuth();
  const { lastSyncedAt, syncStatus, syncError, refreshData } = useUksData();
  const location = useLocation();
  const navigate = useNavigate();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: ToastType; visible: boolean }>({
    message: '',
    type: 'success',
    visible: false,
  });

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await refreshAccounts();
      const res = await refreshData();
      if (!supabaseConfigured) {
        setToast({
          message: 'Konfigurasi Supabase (.env) belum diisi. Atur VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY.',
          type: 'error',
          visible: true,
        });
      } else if (!res.ok) {
        setToast({
          message: res.error || 'Gagal menyinkronkan data dari Supabase.',
          type: 'error',
          visible: true,
        });
      } else {
        setToast({
          message: 'Data berhasil disinkronkan',
          type: 'success',
          visible: true,
        });
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Logout process error:', error);
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const navItems =
    role === 'admin'
      ? [
          { name: 'Dashboard Admin', icon: <LayoutDashboard size={19} />, path: '/app' },
          { name: 'Manajemen Akun', icon: <Users size={19} />, path: '/app/staff' },
          { name: 'Database Siswa', icon: <UserSquare size={19} />, path: '/app/students' },
          { name: 'Stok Obat & P3K', icon: <Pill size={19} />, path: '/app/medicines' },
          { name: 'Input Kunjungan', icon: <ClipboardPlus size={19} />, path: '/app/new-visit' },
          { name: 'Data Kunjungan', icon: <History size={19} />, path: '/app/visits' },
          { name: 'Rekap Kesehatan', icon: <PieChart size={19} />, path: '/app/reports' },
        ]
      : role === 'petugas'
      ? [
          { name: 'Dashboard Petugas', icon: <LayoutDashboard size={19} />, path: '/app' },
          { name: 'Database Siswa', icon: <UserSquare size={19} />, path: '/app/students' },
          { name: 'Stok Obat & P3K', icon: <Pill size={19} />, path: '/app/medicines' },
          { name: 'Input Kunjungan', icon: <ClipboardPlus size={19} />, path: '/app/new-visit' },
          { name: 'Data Kunjungan', icon: <History size={19} />, path: '/app/visits' },
          { name: 'Rekap Kesehatan', icon: <PieChart size={19} />, path: '/app/reports' },
        ]
      : [
          { name: 'Portal Kesehatan', icon: <LayoutDashboard size={19} />, path: '/app' },
          { name: 'Riwayat Medis Saya', icon: <History size={19} />, path: '/app/visits' },
        ];

  const currentPageTitle =
    navItems.find((i) => i.path === location.pathname)?.name || 'Dashboard';

  const formattedLastSync = lastSyncedAt.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  return (
    <div className="flex h-screen bg-[#F8FAFC] overflow-hidden text-[#0F172A]">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex flex-col w-64 bg-[#0F172A] text-white shrink-0">
        <div className="p-6 flex items-center gap-3 border-b border-white/10">
          <div className="w-10 h-10 bg-[#059669] rounded-xl flex items-center justify-center">
            <HeartPulse size={22} className="text-white" />
          </div>
          <span className="text-xl font-display font-bold tracking-tight">SanaSchola</span>
        </div>

        <nav className="flex-1 px-4 space-y-1.5 mt-5 overflow-y-auto">
          {navItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#059669] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate">{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-5 bg-white/5 border-t border-white/10">
          <p className="text-[11px] uppercase tracking-wider font-extrabold text-brand-300 mb-1">
            Peran · {role === 'admin' ? 'Admin' : role === 'petugas' ? 'Petugas UKS' : 'Siswa'}
          </p>
          <p className="font-bold truncate text-sm text-white">
            {account?.fullName || 'Pengguna'}
          </p>
          <p className="text-xs text-slate-400 font-mono truncate mt-0.5">
            {account?.username || ''}
          </p>
        </div>
      </aside>

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="min-h-16 bg-white border-b border-slate-200 px-3.5 py-2.5 sm:px-8 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Buka menu"
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg shrink-0"
            >
              <Menu size={20} />
            </button>
            <h2 className="text-sm sm:text-lg font-display font-bold text-[#0F172A] truncate">
              {currentPageTitle}
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 ml-auto">
            {/* Live Sync Status Badge */}
            {syncStatus === 'online' ? (
              <span
                title="Terhubung ke Supabase Realtime & Auto-Sync 5 detik"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] sm:text-xs font-bold text-[#059669] whitespace-nowrap"
              >
                <span className="w-2 h-2 rounded-full bg-[#059669] animate-pulse" />
                <span>Live Sync • Online</span>
              </span>
            ) : syncStatus === 'unconfigured' ? (
              <span
                title="VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY belum diisi"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-[11px] sm:text-xs font-bold text-amber-800 whitespace-nowrap"
              >
                <AlertTriangle size={13} className="text-amber-600 shrink-0" />
                <span>Supabase Belum Diatur</span>
              </span>
            ) : syncStatus === 'connecting' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] sm:text-xs font-bold text-slate-600 whitespace-nowrap">
                <Wifi size={13} className="text-slate-500 animate-pulse" />
                <span>Menghubungkan...</span>
              </span>
            ) : (
              <span
                title={syncError || 'Koneksi ke Supabase terganggu'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] sm:text-xs font-bold text-rose-700 whitespace-nowrap"
              >
                <WifiOff size={13} className="text-rose-600 shrink-0" />
                <span>Offline · Gagal Sync</span>
              </span>
            )}

            {/* Smart Refresh & Timestamp */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] sm:text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap">
                <span className="hidden sm:inline">Terakhir diperbarui: </span>
                <span className="sm:hidden">Sync: </span>
                <strong className="text-[#0F172A]">{formattedLastSync}</strong>
              </span>
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-brand-50 hover:border-brand-200 text-xs font-bold text-[#0F172A] transition-colors whitespace-nowrap"
              >
                <RefreshCw
                  size={14}
                  className={`text-[#059669] transition-transform ${
                    isRefreshing ? 'animate-spin' : ''
                  }`}
                />
                <span>Refresh Data</span>
              </button>
            </div>

            <div className="hidden xl:block text-right pl-2 border-l border-slate-200">
              <p className="text-xs font-bold text-[#0F172A]">{account?.fullName}</p>
              <p className="text-[11px] text-slate-500 capitalize">
                {role === 'petugas' ? 'Petugas UKS' : role}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="inline-flex items-center gap-1.5 bg-rose-50 text-rose-700 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border border-rose-200 hover:bg-rose-100 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <span className="hidden sm:inline">{isLoggingOut ? 'Keluar...' : 'Keluar'}</span>
              <LogOut size={15} />
            </button>
          </div>
        </header>

        {(!supabaseConfigured || syncStatus === 'error') && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle size={15} className="text-amber-600 shrink-0" />
              <span>
                {!supabaseConfigured
                  ? 'Variabel VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY belum dikonfigurasi. Data berjalan sementara di memori hingga Supabase dihubungkan.'
                  : `Sinkronisasi Supabase terganggu: ${syncError || 'Periksa tabel & koneksi internet Anda.'}`}
              </span>
            </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-3.5 sm:p-6 lg:p-8 overflow-x-hidden">
          <Outlet />
        </main>
      </div>

      {/* Mobile Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 bg-[#0F172A] text-white flex flex-col">
            <div className="p-6 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-[#059669] rounded-xl flex items-center justify-center">
                  <HeartPulse size={20} className="text-white" />
                </div>
                <span className="text-lg font-display font-bold">SanaSchola</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2 text-slate-300 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="flex-1 px-4 py-4 space-y-1.5 overflow-y-auto">
              {navItems.map((item) => {
                const active = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold ${
                      active
                        ? 'bg-[#059669] text-white'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {item.icon}
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="p-5 border-t border-white/10 bg-white/5 space-y-3">
              <div>
                <p className="text-xs font-bold text-brand-300 uppercase">
                  {role === 'petugas' ? 'Petugas UKS' : role}
                </p>
                <p className="text-sm font-bold truncate">{account?.fullName}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="w-full flex items-center justify-center gap-2 py-3 bg-rose-600 text-white rounded-xl text-sm font-bold hover:bg-rose-700"
              >
                <LogOut size={17} /> Keluar Aplikasi
              </button>
            </div>
          </aside>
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
