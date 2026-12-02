import React, { useState, useMemo } from 'react';
import {
  Pill,
  Plus,
  Minus,
  Search,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Edit2,
  Trash2,
  X,
  Check,
  Package,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useUksData } from '../../contexts/UksDataContext';
import { MedicineCategory, MedicineItem, MedicineUnit } from '../../types/uks';
import Toast, { ToastType } from '../Toast';

const CATEGORIES: Array<'Semua' | MedicineCategory> = [
  'Semua',
  'Obat Oral',
  'Antiseptik & Luka',
  'Alat P3K',
  'Suplemen & Lainnya',
];

const UNITS: MedicineUnit[] = ['tablet', 'botol', 'box', 'pcs', 'tube', 'sachet'];

function daysUntilExpiry(expiryDate: string): number {
  const target = new Date(expiryDate).getTime();
  if (isNaN(target)) return 999;
  return Math.ceil((target - Date.now()) / 86400000);
}

export default function MedicineInventoryPanel() {
  const { medicines, addMedicine, updateMedicine, adjustMedicineStock, deleteMedicine } =
    useUksData();

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | MedicineCategory>('Semua');
  const [alertFilter, setAlertFilter] = useState<'all' | 'low' | 'danger'>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<MedicineItem | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    category: 'Obat Oral' as MedicineCategory,
    stock: 20,
    unit: 'tablet' as MedicineUnit,
    expiryDate: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
    notes: '',
  });

  const [toast, setToast] = useState<{ message: string; type: ToastType; visible: boolean }>({
    message: '',
    type: 'success',
    visible: false,
  });

  const showToast = (message: string, type: ToastType = 'success') => {
    setToast({ message, type, visible: true });
  };

  const summary = useMemo(() => {
    const lowStock = medicines.filter((m) => m.stock > 0 && m.stock < 10).length;
    const dangerCount = medicines.filter(
      (m) => m.stock === 0 || daysUntilExpiry(m.expiryDate) <= 60
    ).length;
    return {
      totalItems: medicines.length,
      lowStock,
      dangerCount,
    };
  }, [medicines]);

  const filteredMedicines = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return medicines.filter((m) => {
      if (categoryFilter !== 'Semua' && m.category !== categoryFilter) return false;
      const daysLeft = daysUntilExpiry(m.expiryDate);
      if (alertFilter === 'low' && !(m.stock > 0 && m.stock < 10)) return false;
      if (alertFilter === 'danger' && !(m.stock === 0 || daysLeft <= 60)) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        (m.notes || '').toLowerCase().includes(q)
      );
    });
  }, [medicines, searchTerm, categoryFilter, alertFilter]);

  const openAddModal = () => {
    setEditingMed(null);
    setFormData({
      name: '',
      category: 'Obat Oral',
      stock: 20,
      unit: 'tablet',
      expiryDate: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
      notes: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: MedicineItem) => {
    setEditingMed(item);
    setFormData({
      name: item.name,
      category: item.category,
      stock: item.stock,
      unit: item.unit,
      expiryDate: item.expiryDate,
      notes: item.notes || '',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingMed) {
      const res = await updateMedicine(editingMed.id, {
        name: formData.name.trim(),
        category: formData.category,
        stock: Number(formData.stock),
        unit: formData.unit,
        expiryDate: formData.expiryDate,
        notes: formData.notes.trim(),
      });
      if (!res.ok) {
        showToast(res.error || 'Gagal memperbarui inventaris obat', 'error');
        return;
      }
      showToast(`Inventaris "${formData.name}" berhasil diperbarui.`);
      setIsModalOpen(false);
    } else {
      const res = await addMedicine({
        name: formData.name,
        category: formData.category,
        stock: Number(formData.stock),
        unit: formData.unit,
        expiryDate: formData.expiryDate,
        minThreshold: 10,
        notes: formData.notes.trim(),
      });
      if (!res.ok) {
        showToast(res.error || 'Gagal menambahkan obat baru', 'error');
        return;
      }
      showToast(`Item "${formData.name}" ditambahkan ke stok UKS.`);
      setIsModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-display font-black text-[#0F172A]">
            Inventaris & Stok Obat UKS
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Pantau ketersediaan obat, perlengkapan P3K, tanggal kedaluwarsa, dan pemotongan otomatis saat kunjungan.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#059669] hover:bg-brand-700 text-white rounded-xl font-bold text-sm transition-colors shadow-sm whitespace-nowrap shrink-0"
        >
          <Plus size={18} /> Tambah Obat / P3K
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
              Total Item UKS
            </p>
            <p className="text-2xl font-display font-black text-[#0F172A] mt-1 tabular-nums">
              {summary.totalItems} Jenis
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-brand-50 text-[#059669] flex items-center justify-center">
            <Package size={20} />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAlertFilter(alertFilter === 'low' ? 'all' : 'low')}
          className={`text-left rounded-2xl border p-5 flex items-center justify-between transition-colors ${
            alertFilter === 'low'
              ? 'bg-amber-50 border-amber-300'
              : 'bg-white border-slate-200 hover:border-amber-200'
          }`}
        >
          <div>
            <p className="text-xs font-extrabold text-amber-700 uppercase tracking-wider">
              Stok Menipis (&lt; 10)
            </p>
            <p className="text-2xl font-display font-black text-amber-800 mt-1 tabular-nums">
              {summary.lowStock} Item
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <AlertTriangle size={20} />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setAlertFilter(alertFilter === 'danger' ? 'all' : 'danger')}
          className={`text-left rounded-2xl border p-5 flex items-center justify-between transition-colors ${
            alertFilter === 'danger'
              ? 'bg-rose-50 border-rose-300'
              : 'bg-white border-slate-200 hover:border-rose-200'
          }`}
        >
          <div>
            <p className="text-xs font-extrabold text-rose-700 uppercase tracking-wider">
              Hampir Kedaluwarsa / Habis
            </p>
            <p className="text-2xl font-display font-black text-rose-700 mt-1 tabular-nums">
              {summary.dangerCount} Item
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
            <AlertCircle size={20} />
          </div>
        </button>
      </div>

      {/* Filters & Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl self-start">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 w-full lg:w-auto">
            {alertFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setAlertFilter('all')}
                className="text-xs font-bold text-[#059669] hover:underline whitespace-nowrap"
              >
                Reset Filter
              </button>
            )}
            <div className="relative flex-1 lg:w-72">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nama obat atau P3K..."
                className="w-full pl-10 pr-4 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] focus:bg-white outline-none text-sm font-medium"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full w-full text-left">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                <th className="px-5 py-3.5 whitespace-nowrap">Nama Obat / P3K</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Kategori</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Stok Tersedia</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Kedaluwarsa</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Status Peringatan</th>
                <th className="px-5 py-3.5 text-right whitespace-nowrap">Kelola Stok & Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredMedicines.map((item) => {
                const daysLeft = daysUntilExpiry(item.expiryDate);
                const isExpiredOrSoon = daysLeft <= 60;
                const isEmpty = item.stock === 0;
                const isLow = item.stock > 0 && item.stock < 10;

                return (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-brand-50 text-[#059669] flex items-center justify-center shrink-0">
                          <Pill size={17} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#0F172A]">{item.name}</p>
                          {item.notes && (
                            <p className="text-xs text-slate-500 truncate max-w-[230px]">{item.notes}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs font-semibold text-slate-600 whitespace-nowrap">
                      {item.category}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap tabular-nums">
                      <span
                        className={`text-base font-black ${
                          isEmpty ? 'text-rose-600' : isLow ? 'text-amber-700' : 'text-[#0F172A]'
                        }`}
                      >
                        {item.stock}
                      </span>{' '}
                      <span className="text-xs font-semibold text-slate-500">{item.unit}</span>
                    </td>
                    <td className="px-5 py-4 text-xs font-mono text-slate-600 whitespace-nowrap tabular-nums">
                      {item.expiryDate}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      {isEmpty ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertCircle size={13} /> Stok Habis
                        </span>
                      ) : isExpiredOrSoon ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertCircle size={13} /> Hampir Kedaluwarsa ({Math.max(0, daysLeft)}h)
                        </span>
                      ) : isLow ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                          <AlertTriangle size={13} /> Stok Menipis
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-brand-50 text-[#059669] border border-brand-200">
                          <CheckCircle2 size={13} /> Aman
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Kurangi 1"
                          disabled={item.stock <= 0}
                          onClick={() => void adjustMedicineStock(item.id, -1)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        >
                          <Minus size={14} />
                        </button>
                        <button
                          type="button"
                          title="Tambah 5"
                          onClick={async () => {
                            const res = await adjustMedicineStock(item.id, 5);
                            if (res.ok) {
                              showToast(`Stok ${item.name} ditambah +5 ${item.unit}.`);
                            } else {
                              showToast(res.error || 'Gagal menambah stok', 'error');
                            }
                          }}
                          className="px-2 py-1 rounded-lg bg-brand-50 text-[#059669] border border-brand-200 text-xs font-bold hover:bg-brand-100"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          title="Edit Item"
                          onClick={() => openEditModal(item)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F172A] hover:bg-slate-100"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          type="button"
                          title="Hapus Item"
                          onClick={async () => {
                            const res = await deleteMedicine(item.id);
                            if (res.ok) {
                              showToast(`Item "${item.name}" dihapus dari inventaris.`);
                            } else {
                              showToast(res.error || 'Gagal menghapus item', 'error');
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredMedicines.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-14 text-center text-slate-400 text-sm font-semibold">
                    Tidak ada item obat atau P3K yang cocok dengan filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Add / Edit Medicine */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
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
                  {editingMed ? 'Edit Item Obat / P3K' : 'Tambah Obat / Perlengkapan P3K'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Nama Obat / Alat P3K *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Contoh: Ibuprofen 400mg"
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl focus:border-[#059669] outline-none text-sm font-semibold"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Kategori</label>
                    <select
                      value={formData.category}
                      onChange={(e) =>
                        setFormData({ ...formData, category: e.target.value as MedicineCategory })
                      }
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                    >
                      {CATEGORIES.filter((c) => c !== 'Semua').map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Tanggal Kedaluwarsa *
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.expiryDate}
                      onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-mono font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Jumlah Stok *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={formData.stock}
                      onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-mono font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Satuan</label>
                    <select
                      value={formData.unit}
                      onChange={(e) =>
                        setFormData({ ...formData, unit: e.target.value as MedicineUnit })
                      }
                      className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Catatan Kegunaan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Contoh: Diberikan untuk demam > 38°C"
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm font-semibold"
                  />
                </div>

                <div className="flex gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 rounded-xl bg-[#059669] text-white font-bold text-sm hover:bg-brand-700 inline-flex items-center justify-center gap-2"
                  >
                    <Check size={17} /> Simpan Obat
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
