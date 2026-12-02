import React, { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { AccountUser, UserRole } from '../types/uks';
import {
  buildDefaultAccounts,
  clearLegacyLocalDatabaseKeys,
  ensureInitialSeed,
  mapAccountFromRow,
  mapAccountToRow,
  SESSION_STORAGE_KEY,
} from '../lib/supabaseSync';
import {
  hashPassword,
  normalizeIdentifier,
  normalizePhone,
  SCHOOL_ACCESS_CODE,
} from '../utils/authCrypto';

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
  supabaseConfigured: boolean;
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
  refreshAccounts: () => Promise<void>;
  resetDemoAccounts: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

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

function readStoredSessionId(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return typeof parsed?.accountId === 'string' && parsed.accountId ? parsed.accountId : null;
  } catch {
    return null;
  }
}

function writeStoredSessionId(accountId: string | null): void {
  try {
    if (!accountId) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ accountId }));
    }
  } catch {
    // Ignore storage quota / privacy restrictions
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [accounts, setAccounts] = useState<AccountUser[]>(() =>
    isSupabaseConfigured ? [] : buildDefaultAccounts()
  );
  const [account, setAccount] = useState<AccountUser | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAccountsFromSupabase = useCallback(async (): Promise<AccountUser[] | null> => {
    if (!isSupabaseConfigured) return null;
    const { data, error } = await supabase
      .from('accounts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Gagal memuat tabel accounts dari Supabase:', error.message);
      return null;
    }

    const mapped = (data || []).map(mapAccountFromRow);
    setAccounts(mapped);
    return mapped;
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initAuth() {
      clearLegacyLocalDatabaseKeys();
      const storedSessionId = readStoredSessionId();

      if (!isSupabaseConfigured) {
        const defaults = buildDefaultAccounts();
        if (!cancelled) {
          setAccounts(defaults);
          if (storedSessionId) {
            const matched = defaults.find((a) => a.id === storedSessionId && a.status === 'aktif');
            if (matched) {
              setAccount(matched);
            } else {
              writeStoredSessionId(null);
            }
          }
          setLoading(false);
        }
        return;
      }

      try {
        await ensureInitialSeed();
        const remoteAccounts = await fetchAccountsFromSupabase();
        if (cancelled) return;

        if (storedSessionId && remoteAccounts) {
          const matched = remoteAccounts.find(
            (a) => a.id === storedSessionId && a.status === 'aktif'
          );
          if (matched) {
            setAccount(matched);
          } else {
            writeStoredSessionId(null);
          }
        }
      } catch (err) {
        console.error('Supabase initAuth error:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void initAuth();
    return () => {
      cancelled = true;
    };
  }, [fetchAccountsFromSupabase]);

  // Keep active account object synced when accounts table updates via Realtime / Admin edit
  useEffect(() => {
    if (!account) return;
    const latest = accounts.find((a) => a.id === account.id);
    if (latest) {
      if (latest.status !== 'aktif') {
        setAccount(null);
        writeStoredSessionId(null);
      } else if (
        latest.fullName !== account.fullName ||
        latest.role !== account.role ||
        latest.username !== account.username ||
        latest.email !== account.email ||
        latest.phone !== account.phone
      ) {
        setAccount(latest);
      }
    }
  }, [accounts, account]);

  const setAccountsFromServer = useCallback((list: AccountUser[]) => {
    setAccounts(list);
  }, []);

  const refreshAccounts = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    await fetchAccountsFromSupabase();
  }, [fetchAccountsFromSupabase]);

  const signInWithIdentifier = async (
    identifier: string,
    password: string
  ): Promise<AccountActionResult> => {
    const rawId = identifier.trim();
    if (!rawId || !password) {
      return { ok: false, error: 'Masukkan Email / No. Telepon / Username / NIS serta kata sandi.' };
    }

    let pool = accounts;
    if (isSupabaseConfigured) {
      await ensureInitialSeed();
      const fresh = await fetchAccountsFromSupabase();
      if (!fresh) {
        return {
          ok: false,
          error: 'Gagal terhubung ke database Supabase. Periksa koneksi internet dan skema tabel.',
        };
      }
      pool = fresh;
    }

    const normId = normalizeIdentifier(rawId);
    const normPhone = normalizePhone(rawId);

    const matched = pool.find((acc) => {
      if (acc.username.toLowerCase() === normId) return true;
      if (acc.nis && acc.nis.toLowerCase() === normId) return true;
      if (acc.email && acc.email.toLowerCase() === normId) return true;
      if (acc.phone && normPhone.length >= 6 && normalizePhone(acc.phone) === normPhone) return true;
      return false;
    });

    if (!matched) {
      return {
        ok: false,
        error: 'Akun tidak ditemukan. Pastikan Email, No. Telepon, atau Username / NIS sudah terdaftar.',
      };
    }

    if (matched.status !== 'aktif') {
      return { ok: false, error: 'Akun ini sedang dinonaktifkan oleh Administrator.' };
    }

    const hashedInput = hashPassword(password);
    if (matched.passwordHash !== hashedInput) {
      return { ok: false, error: 'Kata sandi tidak sesuai. Periksa kembali dan coba lagi.' };
    }

    setAccount(matched);
    writeStoredSessionId(matched.id);
    return { ok: true, account: matched };
  };

  const createAccount = async (input: CreateAccountInput): Promise<AccountActionResult> => {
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

    let pool = accounts;
    if (isSupabaseConfigured) {
      const fresh = await fetchAccountsFromSupabase();
      if (fresh) pool = fresh;
    }

    const normUsername = normalizeIdentifier(username);
    const normEmail = normalizeIdentifier(email);
    const normPhone = normalizePhone(phone);

    const dupUsername = pool.some(
      (a) =>
        a.username.toLowerCase() === normUsername ||
        (a.nis && a.nis.toLowerCase() === normUsername)
    );
    if (dupUsername) {
      return { ok: false, error: `Username / NIS "${username}" sudah digunakan akun lain.` };
    }

    if (normEmail) {
      const dupEmail = pool.some((a) => a.email && a.email.toLowerCase() === normEmail);
      if (dupEmail) {
        return { ok: false, error: `Email "${email}" sudah terdaftar pada akun lain.` };
      }
    }

    if (normPhone) {
      const dupPhone = pool.some((a) => a.phone && normalizePhone(a.phone) === normPhone);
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

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('accounts')
        .insert(mapAccountToRow(newAccount))
        .select('*')
        .single();

      if (error) {
        return { ok: false, error: `Gagal menyimpan akun ke Supabase: ${error.message}` };
      }

      const saved = mapAccountFromRow(data);
      setAccounts((prev) => [saved, ...prev.filter((a) => a.id !== saved.id)]);
      return { ok: true, account: saved };
    }

    setAccounts((prev) => [newAccount, ...prev]);
    return { ok: true, account: newAccount };
  };

  const updateAccount = async (
    id: string,
    updates: Partial<
      Pick<AccountUser, 'fullName' | 'username' | 'email' | 'phone' | 'role' | 'piketDays' | 'status'>
    >
  ): Promise<AccountActionResult> => {
    let pool = accounts;
    if (isSupabaseConfigured) {
      const fresh = await fetchAccountsFromSupabase();
      if (fresh) pool = fresh;
    }

    const target = pool.find((a) => a.id === id);
    if (!target) return { ok: false, error: 'Akun tidak ditemukan.' };

    const nextUsername = updates.username !== undefined ? updates.username.trim() : target.username;
    const nextEmail = updates.email !== undefined ? updates.email.trim() : target.email || '';
    const nextPhone = updates.phone !== undefined ? updates.phone.trim() : target.phone || '';

    if (!nextUsername) return { ok: false, error: 'Username / NIS tidak boleh kosong.' };
    if (!nextEmail && !nextPhone) {
      return { ok: false, error: 'Minimal salah satu antara Email atau No. Telepon harus terisi.' };
    }

    if (
      pool.some(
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
      pool.some((a) => a.id !== id && a.email && a.email.toLowerCase() === nextEmail.toLowerCase())
    ) {
      return { ok: false, error: `Email "${nextEmail}" sudah digunakan akun lain.` };
    }

    if (
      nextPhone &&
      pool.some(
        (a) => a.id !== id && a.phone && normalizePhone(a.phone) === normalizePhone(nextPhone)
      )
    ) {
      return { ok: false, error: `No. Telepon "${nextPhone}" sudah digunakan akun lain.` };
    }

    const nextRole = updates.role || target.role;
    const updatedAccount: AccountUser = {
      ...target,
      ...updates,
      username: nextUsername,
      nis: nextRole === 'siswa' ? nextUsername : undefined,
      email: nextEmail || undefined,
      phone: nextPhone || undefined,
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('accounts')
        .update({
          full_name: updatedAccount.fullName,
          username: updatedAccount.username,
          nis: updatedAccount.nis || null,
          email: updatedAccount.email || null,
          phone: updatedAccount.phone || null,
          role: updatedAccount.role,
          piket_days: updatedAccount.piketDays || [],
          status: updatedAccount.status,
        })
        .eq('id', id)
        .select('*')
        .single();

      if (error) {
        return { ok: false, error: `Gagal memperbarui akun di Supabase: ${error.message}` };
      }

      const saved = mapAccountFromRow(data);
      setAccounts((prev) => prev.map((a) => (a.id === id ? saved : a)));
      return { ok: true, account: saved };
    }

    setAccounts((prev) => prev.map((a) => (a.id === id ? updatedAccount : a)));
    return { ok: true, account: updatedAccount };
  };

  const resetAccountPassword = async (
    id: string,
    newPassword: string
  ): Promise<AccountActionResult> => {
    if (!newPassword || newPassword.length < 6) {
      return { ok: false, error: 'Password baru minimal 6 karakter.' };
    }

    const target = accounts.find((a) => a.id === id);
    if (!target) return { ok: false, error: 'Akun tidak ditemukan.' };

    const nextHash = hashPassword(newPassword);

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('accounts')
        .update({ password_hash: nextHash })
        .eq('id', id)
        .select('*')
        .single();

      if (error) {
        return { ok: false, error: `Gagal mereset password di Supabase: ${error.message}` };
      }
      const saved = mapAccountFromRow(data);
      setAccounts((prev) => prev.map((a) => (a.id === id ? saved : a)));
      return { ok: true, account: saved };
    }

    const updated: AccountUser = { ...target, passwordHash: nextHash };
    setAccounts((prev) => prev.map((a) => (a.id === id ? updated : a)));
    return { ok: true, account: updated };
  };

  const deleteAccount = async (id: string): Promise<AccountActionResult> => {
    if (account?.id === id) {
      return { ok: false, error: 'Tidak dapat menghapus akun yang sedang aktif digunakan.' };
    }

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('accounts').delete().eq('id', id);
      if (error) {
        return { ok: false, error: `Gagal menghapus akun di Supabase: ${error.message}` };
      }
    }

    setAccounts((prev) => prev.filter((a) => a.id !== id));
    return { ok: true };
  };

  const resetDemoAccounts = async () => {
    const defaults = buildDefaultAccounts();
    if (isSupabaseConfigured) {
      const { error } = await supabase
        .from('accounts')
        .upsert(defaults.map(mapAccountToRow), { onConflict: 'username' });
      if (error) {
        console.error('Gagal mereset akun demo ke Supabase:', error.message);
        return;
      }
      await fetchAccountsFromSupabase();
      return;
    }
    setAccounts(defaults);
  };

  const signOut = async () => {
    writeStoredSessionId(null);
    setAccount(null);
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
        supabaseConfigured: isSupabaseConfigured,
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
