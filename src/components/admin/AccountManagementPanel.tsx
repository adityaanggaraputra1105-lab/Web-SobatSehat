import React, { useState, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Edit2,
  Trash2,
  KeyRound,
  X,
  Check,
  Mail,
  Phone,
  ShieldCheck,
  Stethoscope,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import { useUksData } from '../../contexts/UksDataContext';
import { AccountUser, UserRole } from '../../types/uks';
import Toast, { ToastType } from '../Toast';

const DAYS_OF_WEEK = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
const PAGE_SIZE = 10;

export default function AccountManagementPanel() {
  const { accounts, account: currentAccount, createAccount, updateAccount, resetAccountPassword, deleteAccount } = useAuth();
  const { ensureStudentForAccount } = useUksData();

  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);

  // Add Account Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    fullName: '',
    username: '',
    role: 'petugas' as UserRole,
    email: '',
    phone: '',
    password: '',
    piketDays: ['Senin', 'Rabu'] as string[],
  });
  const [formError, setFormError] = useState<string | null>(null);

  // Edit Account Modal
  const [editingAcc, setEditingAcc] = useState<AccountUser | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<AccountUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<AccountUser | null>(null);

  // Toast
  const [toast, setToast] = useState<{ message: string; type: ToastType; visible: boolean }>({
    message: '',
    type: 'success',
    visible: false,
  });

  const showToast = (message: string, type: ToastType = 'success') => {
    setToast({ message, type, visible: true });
  };

  const counts = useMemo(() => {
    return {
      all: accounts.length,
      admin: accounts.filter((a) => a.role === 'admin').length,
      petugas: accounts.filter((a) => a.role === 'petugas').length,
      siswa: accounts.filter((a) => a.role === 'siswa').length,
    };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (roleFilter !== 'all' && acc.role !== roleFilter) return false;
      if (!q) return true;
      return (
        acc.fullName.toLowerCase().includes(q) ||
        acc.username.toLowerCase().includes(q) ||
        (acc.nis || '').toLowerCase().includes(q) ||
        (acc.email || '').toLowerCase().includes(q) ||
        (acc.phone || '').includes(q)
      );
    });
  }, [accounts, roleFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedAccounts = filteredAccounts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleOpenAdd = () => {
    setFormError(null);
    setAddForm({
      fullName: '',
      username: '',
      role: 'petugas',
      email: '',
      phone: '',
      password: '',
      piketDays: ['Senin', 'Rabu'],
    });
    setIsAddOpen(true);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const result = await createAccount({
      fullName: addForm.fullName,
      username: addForm.username,
      role: addForm.role,
      email: addForm.email,
      phone: addForm.phone,
      password: addForm.password,
      piketDays: addForm.piketDays,
      requireAccessCode: false,
    });

    if (!result.ok || !result.account) {
      setFormError(result.error || 'Gagal membuat akun baru.');
      showToast(result.error || 'Gagal membuat akun baru', 'error');
      return;
    }

    if (result.account.role === 'siswa') {
      await ensureStudentForAccount({
        nis: result.account.username,
        fullName: result.account.fullName,
        phone: result.account.phone,
      });
    }

    setIsAddOpen(false);
    setPage(1);
    showToast(`Akun "${result.account.fullName}" berhasil dibuat dan siap digunakan untuk login!`);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAcc) return;
    setEditError(null);

    const result = await updateAccount(editingAcc.id, {
      fullName: editingAcc.fullName,
      username: editingAcc.username,
      email: editingAcc.email,
      phone: editingAcc.phone,
      role: editingAcc.role,
      piketDays: editingAcc.piketDays,
      status: editingAcc.status,
    });

    if (!result.ok) {
      setEditError(result.error || 'Gagal memperbarui akun.');
      showToast(result.error || 'Gagal memperbarui akun', 'error');
      return;
    }

    setEditingAcc(null);
    showToast('Data akun & peran berhasil diperbarui.');
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);

    const result = await resetAccountPassword(resetTarget.id, newPassword);
    if (!result.ok) {
      setResetError(result.error || 'Gagal mereset password.');
      showToast(result.error || 'Gagal mereset password', 'error');
      return;
    }

    setResetTarget(null);
    setNewPassword('');
    showToast(`Password untuk ${resetTarget.fullName} berhasil diperbarui.`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const result = await deleteAccount(deleteTarget.id);
    if (!result.ok) {
      showToast(result.error || 'Gagal menghapus akun', 'error');
    } else {
      showToast(`Akun "${deleteTarget.fullName}" telah dihapus.`);
    }
    setDeleteTarget(null);
  };

  const roleBadge = (role: UserRole) => {
    if (role === 'admin') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg bg-[#0F172A] text-white">
          <ShieldCheck size={13} /> Admin
        </span>
      );
    }
    if (role === 'petugas') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg bg-brand-50 text-[#059669] border border-brand-200">
          <Stethoscope size={13} /> Petugas UKS
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
        <GraduationCap size={13} /> Siswa
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-display font-black text-[#0F172A]">
            Manajemen Akun Sistem
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola akun Admin, Petugas UKS, dan Siswa yang dapat masuk ke portal SanaSchola.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#059669] hover:bg-brand-700 text-white rounded-xl font-bold text-sm transition-colors shadow-sm whitespace-nowrap shrink-0"
        >
          <UserPlus size={18} /> + Tambah Akun Baru
        </button>
      </div>

      {/* Role Filter Cards / Tabs & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl self-start">
            {(
              [
                { key: 'all', label: `Semua (${counts.all})` },
                { key: 'admin', label: `Admin (${counts.admin})` },
                { key: 'petugas', label: `Petugas UKS (${counts.petugas})` },
                { key: 'siswa', label: `Siswa (${counts.siswa})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setRoleFilter(tab.key);
                  setPage(1);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap tabular-nums ${
                  roleFilter === tab.key
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, username, email, atau no. HP..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-medium text-[#0F172A]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full w-full text-left">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                <th className="px-5 py-3.5 whitespace-nowrap">Pengguna</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Username / NIS</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Kontak</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Peran</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Jadwal / Status</th>
                <th className="px-5 py-3.5 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {pagedAccounts.map((acc) => {
                const isSelf = currentAccount?.id === acc.id;
                return (
                  <tr key={acc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-brand-50 text-[#059669] font-bold flex items-center justify-center shrink-0">
                          {acc.fullName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#0F172A] truncate max-w-[200px]">
                            {acc.fullName}
                            {isSelf && (
                              <span className="ml-2 text-[11px] font-semibold text-[#059669]">
                                (Anda)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-400">
                            Dibuat {new Date(acc.createdAt).toLocaleDateString('id-ID')}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs font-bold text-slate-700 whitespace-nowrap">
                      {acc.username}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600 space-y-1 whitespace-nowrap">
                      {acc.email && (
                        <div className="flex items-center gap-1.5">
                          <Mail size={13} className="text-slate-400 shrink-0" />
                          <span className="truncate max-w-[190px]">{acc.email}</span>
                        </div>
                      )}
                      {acc.phone && (
                        <div className="flex items-center gap-1.5 font-mono">
                          <Phone size={13} className="text-slate-400 shrink-0" />
                          <span>{acc.phone}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">{roleBadge(acc.role)}</td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-xs font-bold ${
                            acc.status === 'aktif' ? 'text-[#059669]' : 'text-rose-600'
                          }`}
                        >
                          {acc.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                        </span>
                        {acc.piketDays && acc.piketDays.length > 0 && (
                          <span className="text-xs text-slate-400">
                            · {acc.piketDays.slice(0, 3).join(', ')}
                            {acc.piketDays.length > 3 ? '...' : ''}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Edit Role & Profil"
                          onClick={() => {
                            setEditError(null);
                            setEditingAcc({ ...acc });
                          }}
                          className="p-2 rounded-lg text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 transition-colors"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          type="button"
                          title="Reset Password"
                          onClick={() => {
                            setResetError(null);
                            setNewPassword('');
                            setResetTarget(acc);
                          }}
                          className="p-2 rounded-lg text-slate-500 hover:text-[#059669] hover:bg-brand-50 transition-colors"
                        >
                          <KeyRound size={16} />
                        </button>
                        <button
                          type="button"
                          title="Hapus Akun"
                          disabled={isSelf}
                          onClick={() => setDeleteTarget(acc)}
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {pagedAccounts.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center text-slate-400">
                    <Users className="mx-auto mb-3 opacity-30" size={36} />
                    <p className="text-sm font-semibold">Tidak ada akun yang sesuai dengan filter.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-slate-600">
          <span className="tabular-nums">
            Menampilkan {pagedAccounts.length} dari {filteredAccounts.length} akun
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

      {/* Modal: + Tambah Akun Baru */}
      <AnimatePresence>
        {isAddOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddOpen(false)}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 16, opacity: 0 }}
              className="relative w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-xl font-display font-black text-[#0F172A]">
                    Tambah Akun Baru
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Buat akun Admin, Petugas UKS, atau Siswa agar langsung bisa login.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>

              {formError && (
                <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleAddSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Nama Lengkap <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={addForm.fullName}
                      onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
                      placeholder="Contoh: Dr. Andi Pratama"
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
                      value={addForm.username}
                      onChange={(e) => setAddForm({ ...addForm, username: e.target.value })}
                      placeholder="Contoh: andi.uks"
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Role <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={addForm.role}
                    onChange={(e) => setAddForm({ ...addForm, role: e.target.value as UserRole })}
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold"
                  >
                    <option value="petugas">Petugas UKS</option>
                    <option value="admin">Admin</option>
                    <option value="siswa">Siswa</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Email <span className="text-slate-400 font-normal">(Fleksibel)</span>
                    </label>
                    <input
                      type="email"
                      value={addForm.email}
                      onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                      placeholder="nama@sanaschola.id"
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      No. Telepon <span className="text-slate-400 font-normal">(Fleksibel)</span>
                    </label>
                    <input
                      type="tel"
                      value={addForm.phone}
                      onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                      placeholder="0812xxxxxxxx"
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold font-mono"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 -mt-1">
                  Isi salah satu antara Email atau No. Telepon (atau keduanya).
                </p>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Password <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-semibold"
                  />
                </div>

                {(addForm.role === 'admin' || addForm.role === 'petugas') && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-2">
                      Jadwal Piket UKS
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {DAYS_OF_WEEK.map((day) => {
                        const active = addForm.piketDays.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => {
                              const nextDays = active
                                ? addForm.piketDays.filter((d) => d !== day)
                                : [...addForm.piketDays, day];
                              setAddForm({ ...addForm, piketDays: nextDays });
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                              active
                                ? 'bg-[#059669] border-[#059669] text-white'
                                : 'bg-white border-slate-200 text-slate-600'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="pt-4 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsAddOpen(false)}
                    className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm hover:bg-slate-200 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 rounded-xl bg-[#059669] text-white font-bold text-sm hover:bg-brand-700 transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <Check size={17} /> Simpan Akun
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Edit Role & Profil */}
      <AnimatePresence>
        {editingAcc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingAcc(null)}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 16, opacity: 0 }}
              className="relative w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-xl font-display font-black text-[#0F172A]">Edit Akun</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Perbarui peran, kontak, dan status akun.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingAcc(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>

              {editError && (
                <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {editError}
                </div>
              )}

              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={editingAcc.fullName}
                    onChange={(e) => setEditingAcc({ ...editingAcc, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Username / NIS</label>
                    <input
                      type="text"
                      required
                      value={editingAcc.username}
                      onChange={(e) => setEditingAcc({ ...editingAcc, username: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Role</label>
                    <select
                      value={editingAcc.role}
                      onChange={(e) => setEditingAcc({ ...editingAcc, role: e.target.value as UserRole })}
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold"
                    >
                      <option value="admin">Admin</option>
                      <option value="petugas">Petugas UKS</option>
                      <option value="siswa">Siswa</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Email</label>
                    <input
                      type="email"
                      value={editingAcc.email || ''}
                      onChange={(e) => setEditingAcc({ ...editingAcc, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">No. Telepon</label>
                    <input
                      type="tel"
                      value={editingAcc.phone || ''}
                      onChange={(e) => setEditingAcc({ ...editingAcc, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Status Akun</label>
                  <select
                    value={editingAcc.status}
                    onChange={(e) =>
                      setEditingAcc({ ...editingAcc, status: e.target.value as 'aktif' | 'nonaktif' })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>

                {(editingAcc.role === 'admin' || editingAcc.role === 'petugas') && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-2">Jadwal Piket</label>
                    <div className="flex flex-wrap gap-2">
                      {DAYS_OF_WEEK.map((day) => {
                        const active = editingAcc.piketDays?.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => {
                              const curr = editingAcc.piketDays || [];
                              const nextDays = active ? curr.filter((d) => d !== day) : [...curr, day];
                              setEditingAcc({ ...editingAcc, piketDays: nextDays });
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                              active
                                ? 'bg-[#059669] border-[#059669] text-white'
                                : 'bg-white border-slate-200 text-slate-600'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="pt-4 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingAcc(null)}
                    className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm hover:bg-slate-200"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 rounded-xl bg-[#0F172A] text-white font-bold text-sm hover:bg-slate-800 inline-flex items-center justify-center gap-2"
                  >
                    <Check size={17} /> Simpan Perubahan
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Reset Password */}
      <AnimatePresence>
        {resetTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setResetTarget(null)}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="relative w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-display font-black text-[#0F172A]">Reset Password</h3>
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-400"
                >
                  <X size={18} />
                </button>
              </div>
              <p className="text-sm text-slate-600 mb-5">
                Masukkan password baru untuk akun{' '}
                <span className="font-bold text-[#0F172A]">{resetTarget.fullName}</span> (
                <span className="font-mono">{resetTarget.username}</span>).
              </p>

              {resetError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {resetError}
                </div>
              )}

              <form onSubmit={handleResetSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Password Baru (Min. 6 karakter)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Masukkan password baru"
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-[#059669] text-white font-bold text-sm hover:bg-brand-700"
                  >
                    Perbarui Password
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Konfirmasi Hapus Akun */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteTarget(null)}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="relative w-full max-w-sm bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 text-center max-h-[90vh] overflow-y-auto"
            >
              <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Trash2 size={24} />
              </div>
              <h3 className="text-lg font-display font-black text-[#0F172A] mb-2">Hapus Akun Ini?</h3>
              <p className="text-sm text-slate-600 mb-6">
                Akun <span className="font-bold text-[#0F172A]">{deleteTarget.fullName}</span> tidak
                akan dapat digunakan untuk login lagi.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-bold text-sm hover:bg-rose-700"
                >
                  Ya, Hapus
                </button>
              </div>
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
