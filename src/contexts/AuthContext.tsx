import React, { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { AccountUser, UserRole } from '../types/uks';
import { MOCK_STUDENTS } from '../data/mockStudents';
import { apiRequest, setInMemoryAuthToken } from '../lib/apiClient';
import {
  hashPassword,
  normalizeIdentifier,
  normalizePhone,
  SCHOOL_ACCESS_CODE,
} from '../utils/authCrypto';

const ACCOUNTS_STORAGE_KEY = 'sanaschola_accounts_v2';
const SESSION_STORAGE_KEY = 'sanaschola_active_session_v2';

export type BackendMode = 'local' | 'postgres';

export interface AppUserShape {
  id: string;
  email: string;
  user_metadata: {
    full_name: string;
    role: UserRole;
    username: string;
    nis?: string;
    phone?: string;
  };
}

export interface CreateAccountInput {
  fullName: string;
  username: string;
  role: UserRole;
  password: string;
  email?: string;
  phone?: string;
  piketDays?: string[];
  accessCode?: string;
  requireAccessCode?: boolean;
}

export interface AccountActionResult {
  ok: boolean;
  error?: string;
  account?: AccountUser;
}

interface AuthContextType {
  user: AppUserShape | null;
  account: AccountUser | null;
  role: UserRole | null;
  accounts: AccountUser[];
  backendMode: BackendMode;
  loading: boolean;
  signInWithIdentifier: (identifier: string, password: string) => Promise<AccountActionResult>;
  createAccount: (input: CreateAccountInput) => Promise<AccountActionResult>;
  updateAccount: (
    id: string,
    updates: Partial<
      Pick<AccountUser, 'fullName' | 'username' | 'email' | 'phone' | 'role' | 'piketDays' | 'status'>
    >
  ) => Promise<AccountActionResult>;
  resetAccountPassword: (id: string, newPassword: string) => Promise<AccountActionResult>;
  deleteAccount: (id: string) => Promise<AccountActionResult>;
  setAccountsFromServer: (list: AccountUser[]) => void;
  refreshAccounts: () => void;
  resetDemoAccounts: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function buildDefaultAccounts(): AccountUser[] {
  const adminHash = hashPassword('AdminUKS2026');
  const petugasHash = hashPassword('PetugasUKS2026');
  const siswaHash = hashPassword('Siswa2026');
  const baseDate = new Date(Date.now() - 30 * 86400000).toISOString();

  const staffAndAdmin: AccountUser[] = [
    {
      id: 'acc-admin-1',
      fullName: 'Dr. Hendra Wijaya',
      username: 'admin.uks',
      email: 'admin@sanaschola.id',
      phone: '081234567890',
      role: 'admin',
      passwordHash: adminHash,
      piketDays: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
      status: 'aktif',
      createdAt: baseDate,
    },
    {
      id: 'acc-admin-2',
      fullName: 'Dra. Ratna Sari, M.Pd',
      username: 'ratna.admin',
      email: 'ratna@sanaschola.id',
      phone: '081223344556',
      role: 'admin',
      passwordHash: adminHash,
      piketDays: ['Senin', 'Kamis'],
      status: 'aktif',
      createdAt: baseDate,
    },
    {
      id: 'acc-petugas-1',
      fullName: 'Siti Aminah, S.Kep',
      username: 'petugas.uks',
      email: 'petugas@sanaschola.id',
      phone: '081398765432',
      role: 'petugas',
      passwordHash: petugasHash,
      piketDays: ['Senin', 'Rabu', 'Jumat'],
      status: 'aktif',
      createdAt: baseDate,
    },
    {
      id: 'acc-petugas-2',
      fullName: 'Budi Santoso, S.Pd',
      username: 'budi.uks',
      email: 'budi.uks@sanaschola.id',
      phone: '081566778899',
      role: 'petugas',
      passwordHash: petugasHash,
      piketDays: ['Selasa', 'Kamis'],
      status: 'aktif',
      createdAt: baseDate,
    },
    {
      id: 'acc-petugas-3',
      fullName: 'Ns. Maya Kusuma',
      username: 'maya.uks',
      email: 'maya.uks@sanaschola.id',
      phone: '081711223344',
      role: 'petugas',
      passwordHash: petugasHash,
      piketDays: ['Senin', 'Selasa', 'Jumat'],
      status: 'aktif',
      createdAt: baseDate,
    },
  ];

  const studentAccounts: AccountUser[] = MOCK_STUDENTS.map((stu, idx) => ({
    id: `acc-${stu.nis}`,
    fullName: stu.fullName,
    username: stu.nis,
    nis: stu.nis,
    email:
      idx === 0
        ? 'raka.pratama@siswa.sanaschola.id'
        : idx === 1
        ? 'nadia.putri@siswa.sanaschola.id'
        : `${stu.nis}@siswa.sanaschola.id`,
    phone: stu.guardianPhone,
    role: 'siswa',
    passwordHash: siswaHash,
    status: 'aktif',
    createdAt: baseDate,
  }));

  return [...staffAndAdmin, ...studentAccounts];
}

function loadAccountsFromStorage(): AccountUser[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) {
      const defaults = buildDefaultAccounts();
      localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const defaults = buildDefaultAccounts();
      localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }
    return parsed;
  } catch {
    const defaults = buildDefaultAccounts();
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(defaults));
    return defaults;
  }
}

function toAppUserShape(acc: AccountUser): AppUserShape {
  return {
    id: acc.id,
    email: acc.email || `${acc.username}@sanaschola.local`,
    user_metadata: {
      full_name: acc.fullName,
      role: acc.role,
      username: acc.username,
      nis: acc.nis,
      phone: acc.phone,
    },
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [backendMode, setBackendMode] = useState<BackendMode>('local');
  const [accounts, setAccounts] = useState<AccountUser[]>(() => loadAccountsFromStorage());
  const [account, setAccount] = useState<AccountUser | null>(null);
  const [loading, setLoading] = useState(true);

  const persistLocalAccounts = (next: AccountUser[]) => {
    setAccounts(next);
    try {
      localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.error('Failed persisting accounts:', e);
    }
  };

  useEffect(() => {
    let cancelled = false;

    async function initAuth() {
      try {
        const res = await apiRequest<{
          databaseConfigured?: boolean;
          authenticated?: boolean;
          token?: string;
          account?: AccountUser;
        }>('/api/auth/session');

        if (!cancelled && res.data?.databaseConfigured) {
          setBackendMode('postgres');
          if (res.data.authenticated && res.data.token && res.data.account) {
            setInMemoryAuthToken(res.data.token);
            setAccount(res.data.account);
            setAccounts([res.data.account]);
          } else {
            setInMemoryAuthToken(null);
            setAccount(null);
            setAccounts([]);
          }
          setLoading(false);
          return;
        }
      } catch {
        // Fallback smoothly to localStorage preview mode
      }

      if (cancelled) return;
      setBackendMode('local');
      try {
        const localAccs = loadAccountsFromStorage();
        setAccounts(localAccs);
        const rawSession = localStorage.getItem(SESSION_STORAGE_KEY);
        if (rawSession) {
          const parsed = JSON.parse(rawSession);
          const found = localAccs.find((a) => a.id === parsed.accountId && a.status === 'aktif');
          if (found) {
            setAccount(found);
          } else {
            localStorage.removeItem(SESSION_STORAGE_KEY);
          }
        }
      } catch {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    initAuth();
    return () => {
      cancelled = true;
    };
  }, []);

  // Multi-tab sync for localStorage preview mode
  useEffect(() => {
    if (backendMode !== 'local') return;
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === ACCOUNTS_STORAGE_KEY) {
        setAccounts(loadAccountsFromStorage());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [backendMode]);

  // Keep active account synced if updated by Admin
  useEffect(() => {
    if (account) {
      const latest = accounts.find((a) => a.id === account.id);
      if (latest && latest !== account) {
        setAccount(latest);
      }
    }
  }, [accounts, account]);

  const setAccountsFromServer = useCallback((list: AccountUser[]) => {
    setAccounts(list);
  }, []);

  const signInWithIdentifier = async (
    identifier: string,
    password: string
  ): Promise<AccountActionResult> => {
    const rawId = identifier.trim();
    if (!rawId || !password) {
      return { ok: false, error: 'Masukkan Email / No. Telepon / Username / NIS serta kata sandi.' };
    }

    if (backendMode === 'postgres') {
      const res = await apiRequest<{
        ok: boolean;
        error?: string;
        token?: string;
        account?: AccountUser;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: rawId, password }),
      });

      if (!res.ok || !res.data.account || !res.data.token) {
        return {
          ok: false,
          error: res.data?.error || 'Gagal masuk. Periksa kembali kredensial Anda.',
        };
      }

      setInMemoryAuthToken(res.data.token);
      setAccount(res.data.account);
      return { ok: true, account: res.data.account };
    }

    const normId = normalizeIdentifier(rawId);
    const normPhone = normalizePhone(rawId);

    const matched = accounts.find((acc) => {
      if (acc.username.toLowerCase() === normId) return true;
      if (acc.nis && acc.nis.toLowerCase() === normId) return true;
      if (acc.email && acc.email.toLowerCase() === normId) return true;
      if (acc.phone && normPhone.length >= 6 && normalizePhone(acc.phone) === normPhone) return true;
      return false;
    });

    if (matched) {
      if (matched.status !== 'aktif') {
        return { ok: false, error: 'Akun ini sedang dinonaktifkan oleh Administrator.' };
      }
      const hashedInput = hashPassword(password);
      if (matched.passwordHash !== hashedInput) {
        return { ok: false, error: 'Kata sandi tidak sesuai. Periksa kembali dan coba lagi.' };
      }
      setAccount(matched);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ accountId: matched.id }));
      return { ok: true, account: matched };
    }

    // Optional fallback: try Supabase Auth if external Supabase keys are configured
    if (rawId.includes('@')) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: rawId,
          password,
        });
        if (!error && data.user) {
          const extRole: UserRole = data.user.email?.endsWith('@student.sanaschola.id')
            ? 'siswa'
            : 'petugas';
          const syncedAccount: AccountUser = {
            id: data.user.id,
            fullName: data.user.user_metadata?.full_name || rawId.split('@')[0],
            username: rawId.split('@')[0],
            email: data.user.email || rawId,
            role: extRole,
            passwordHash: hashPassword(password),
            status: 'aktif',
            createdAt: new Date().toISOString(),
          };
          const next = [syncedAccount, ...accounts];
          persistLocalAccounts(next);
          setAccount(syncedAccount);
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ accountId: syncedAccount.id }));
          return { ok: true, account: syncedAccount };
        }
      } catch {
        // Ignore unconfigured Supabase client errors
      }
    }

    return {
      ok: false,
      error: 'Akun tidak ditemukan. Pastikan Email, No. Telepon, atau Username / NIS sudah terdaftar.',
    };
  };

  const createAccount = async (input: CreateAccountInput): Promise<AccountActionResult> => {
    if (backendMode === 'postgres') {
      const endpoint = input.requireAccessCode ? '/api/auth/register' : '/api/accounts';
      const res = await apiRequest<{ ok: boolean; error?: string; account?: AccountUser }>(
        endpoint,
        {
          method: 'POST',
          body: JSON.stringify(input),
        }
      );
      if (!res.ok || !res.data.account) {
        return { ok: false, error: res.data?.error || 'Gagal membuat akun baru.' };
      }
      if (!input.requireAccessCode) {
        setAccounts((prev) => [res.data.account!, ...prev]);
      }
      return { ok: true, account: res.data.account };
    }

    const fullName = input.fullName.trim();
    const username = input.username.trim();
    const email = input.email?.trim() || '';
    const phone = input.phone?.trim() || '';
    const password = input.password;
    const targetRole = input.role;

    if (!fullName) {
      return { ok: false, error: 'Nama Lengkap wajib diisi.' };
    }
    if (!username || username.length < 3) {
      return { ok: false, error: 'Username / NIS wajib diisi (minimal 3 karakter).' };
    }
    if (!password || password.length < 6) {
      return { ok: false, error: 'Password wajib diisi minimal 6 karakter.' };
    }
    if (!email && !phone) {
      return { ok: false, error: 'Isi minimal salah satu antara Email atau No. Telepon.' };
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: 'Format email tidak valid.' };
    }
    if (phone && normalizePhone(phone).length < 9) {
      return { ok: false, error: 'Nomor telepon minimal 9 digit angka.' };
    }

    if (input.requireAccessCode && (targetRole === 'admin' || targetRole === 'petugas')) {
      if ((input.accessCode || '').trim().toUpperCase() !== SCHOOL_ACCESS_CODE) {
        return {
          ok: false,
          error: `Kode akses sekolah tidak valid. Gunakan kode sekolah resmi (${SCHOOL_ACCESS_CODE}).`,
        };
      }
    }

    const normUsername = normalizeIdentifier(username);
    const normEmail = normalizeIdentifier(email);
    const normPhone = normalizePhone(phone);

    const dupUsername = accounts.some(
      (a) =>
        a.username.toLowerCase() === normUsername ||
        (a.nis && a.nis.toLowerCase() === normUsername)
    );
    if (dupUsername) {
      return { ok: false, error: `Username / NIS "${username}" sudah digunakan akun lain.` };
    }

    if (normEmail) {
      const dupEmail = accounts.some((a) => a.email && a.email.toLowerCase() === normEmail);
      if (dupEmail) {
        return { ok: false, error: `Email "${email}" sudah terdaftar pada akun lain.` };
      }
    }

    if (normPhone) {
      const dupPhone = accounts.some((a) => a.phone && normalizePhone(a.phone) === normPhone);
      if (dupPhone) {
        return { ok: false, error: `Nomor telepon "${phone}" sudah terdaftar pada akun lain.` };
      }
    }

    const newAccount: AccountUser = {
      id: `acc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      fullName,
      username,
      nis: targetRole === 'siswa' ? username : undefined,
      email: email || undefined,
      phone: phone || undefined,
      role: targetRole,
      passwordHash: hashPassword(password),
      piketDays:
        targetRole === 'petugas' || targetRole === 'admin'
          ? input.piketDays || ['Senin', 'Rabu']
          : undefined,
      status: 'aktif',
      createdAt: new Date().toISOString(),
    };

    const next = [newAccount, ...accounts];
    persistLocalAccounts(next);
    return { ok: true, account: newAccount };
  };

  const updateAccount = async (
    id: string,
    updates: Partial<
      Pick<AccountUser, 'fullName' | 'username' | 'email' | 'phone' | 'role' | 'piketDays' | 'status'>
    >
  ): Promise<AccountActionResult> => {
    if (backendMode === 'postgres') {
      const res = await apiRequest<{ ok: boolean; error?: string; account?: AccountUser }>(
        `/api/accounts/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(updates),
        }
      );
      if (!res.ok || !res.data.account) {
        return { ok: false, error: res.data?.error || 'Gagal memperbarui akun.' };
      }
      setAccounts((prev) => prev.map((a) => (a.id === id ? res.data.account! : a)));
      return { ok: true, account: res.data.account };
    }

    const target = accounts.find((a) => a.id === id);
    if (!target) return { ok: false, error: 'Akun tidak ditemukan.' };

    const nextUsername = updates.username !== undefined ? updates.username.trim() : target.username;
    const nextEmail = updates.email !== undefined ? updates.email.trim() : target.email || '';
    const nextPhone = updates.phone !== undefined ? updates.phone.trim() : target.phone || '';

    if (!nextUsername) return { ok: false, error: 'Username / NIS tidak boleh kosong.' };
    if (!nextEmail && !nextPhone) {
      return { ok: false, error: 'Minimal salah satu antara Email atau No. Telepon harus terisi.' };
    }

    if (
      accounts.some(
        (a) =>
          a.id !== id &&
          (a.username.toLowerCase() === nextUsername.toLowerCase() ||
            (a.nis && a.nis.toLowerCase() === nextUsername.toLowerCase()))
      )
    ) {
      return { ok: false, error: `Username / NIS "${nextUsername}" sudah digunakan akun lain.` };
    }

    if (
      nextEmail &&
      accounts.some((a) => a.id !== id && a.email && a.email.toLowerCase() === nextEmail.toLowerCase())
    ) {
      return { ok: false, error: `Email "${nextEmail}" sudah digunakan akun lain.` };
    }

    if (
      nextPhone &&
      accounts.some(
        (a) => a.id !== id && a.phone && normalizePhone(a.phone) === normalizePhone(nextPhone)
      )
    ) {
      return { ok: false, error: `No. Telepon "${nextPhone}" sudah digunakan akun lain.` };
    }

    const updatedAccount: AccountUser = {
      ...target,
      ...updates,
      username: nextUsername,
      nis: (updates.role || target.role) === 'siswa' ? nextUsername : undefined,
      email: nextEmail || undefined,
      phone: nextPhone || undefined,
    };

    const next = accounts.map((a) => (a.id === id ? updatedAccount : a));
    persistLocalAccounts(next);
    return { ok: true, account: updatedAccount };
  };

  const resetAccountPassword = async (
    id: string,
    newPassword: string
  ): Promise<AccountActionResult> => {
    if (!newPassword || newPassword.length < 6) {
      return { ok: false, error: 'Password baru minimal 6 karakter.' };
    }

    if (backendMode === 'postgres') {
      const res = await apiRequest<{ ok: boolean; error?: string; account?: AccountUser }>(
        `/api/accounts/${encodeURIComponent(id)}/reset-password`,
        {
          method: 'POST',
          body: JSON.stringify({ newPassword }),
        }
      );
      if (!res.ok || !res.data.account) {
        return { ok: false, error: res.data?.error || 'Gagal mereset password.' };
      }
      return { ok: true, account: res.data.account };
    }

    const target = accounts.find((a) => a.id === id);
    if (!target) return { ok: false, error: 'Akun tidak ditemukan.' };

    const updated: AccountUser = {
      ...target,
      passwordHash: hashPassword(newPassword),
    };
    persistLocalAccounts(accounts.map((a) => (a.id === id ? updated : a)));
    return { ok: true, account: updated };
  };

  const deleteAccount = async (id: string): Promise<AccountActionResult> => {
    if (account?.id === id) {
      return { ok: false, error: 'Tidak dapat menghapus akun yang sedang aktif digunakan.' };
    }

    if (backendMode === 'postgres') {
      const res = await apiRequest<{ ok: boolean; error?: string }>(
        `/api/accounts/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        return { ok: false, error: res.data?.error || 'Gagal menghapus akun.' };
      }
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      return { ok: true };
    }

    persistLocalAccounts(accounts.filter((a) => a.id !== id));
    return { ok: true };
  };

  const refreshAccounts = () => {
    if (backendMode === 'local') {
      setAccounts(loadAccountsFromStorage());
    }
  };

  const resetDemoAccounts = () => {
    if (backendMode === 'local') {
      const defaults = buildDefaultAccounts();
      persistLocalAccounts(defaults);
    }
  };

  const signOut = async () => {
    try {
      if (backendMode === 'postgres') {
        await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
        setInMemoryAuthToken(null);
        setAccount(null);
        setAccounts([]);
        return;
      }

      localStorage.removeItem(SESSION_STORAGE_KEY);
      const keys = Object.keys(localStorage);
      for (const key of keys) {
        if (key.includes('supabase.auth.token')) {
          localStorage.removeItem(key);
        }
      }
      setAccount(null);
      await supabase.auth.signOut().catch(() => {});
    } catch {
      setInMemoryAuthToken(null);
      setAccount(null);
    }
  };

  const user = account ? toAppUserShape(account) : null;
  const role = account?.role ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        account,
        role,
        accounts,
        backendMode,
        loading,
        signInWithIdentifier,
        createAccount,
        updateAccount,
        resetAccountPassword,
        deleteAccount,
        setAccountsFromServer,
        refreshAccounts,
        resetDemoAccounts,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
