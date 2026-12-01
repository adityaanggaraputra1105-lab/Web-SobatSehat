import React, { useState } from 'react';
import { Printer, X, HeartPulse, FileCheck2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { VisitRecord } from '../../types/uks';

interface MedicalLetterModalProps {
  visit: VisitRecord | null;
  onClose: () => void;
}

type LetterType = 'izin_pulang' | 'rujukan';

export default function MedicalLetterModal({ visit, onClose }: MedicalLetterModalProps) {
  const [letterType, setLetterType] = useState<LetterType>(() =>
    visit?.status === 'Perlu Rujukan' || visit?.severity === 'berat' ? 'rujukan' : 'izin_pulang'
  );
  const [referralTarget, setReferralTarget] = useState('Puskesmas Kecamatan / RSUD Terdekat');
  const [homeroomTeacher, setHomeroomTeacher] = useState('Wali Kelas / Guru Piket');

  if (!visit) return null;

  const parsedDate = (() => {
    try {
      const d = parseISO(visit.visit_date);
      return isNaN(d.getTime()) ? new Date() : d;
    } catch {
      return new Date();
    }
  })();

  const formattedDate = format(parsedDate, 'dd MMMM yyyy', { locale: idLocale });
  const formattedTime = format(parsedDate, 'HH:mm');
  const letterSeq = visit.id.replace(/\D/g, '').slice(-3).padStart(3, '0');
  const letterNumber = `${letterSeq}/UKS-SANASCHOLA/${format(parsedDate, 'MM/yyyy')}`;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm no-print"
          onClick={onClose}
        />

        <motion.div
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 16, opacity: 0 }}
          className="relative w-full max-w-3xl bg-white rounded-3xl border border-slate-200 shadow-2xl max-h-[90vh] overflow-y-auto print:max-h-none print:overflow-visible print:shadow-none print:border-0"
        >
          {/* Controls Header (Hidden on Print) */}
          <div className="no-print px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3">
              <FileCheck2 size={20} className="text-[#059669]" />
              <div>
                <h3 className="font-display font-black text-base text-[#0F172A]">
                  Generator Surat Resmi UKS
                </h3>
                <p className="text-xs text-slate-500">Siap cetak atau simpan sebagai PDF.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1 p-1 bg-slate-200/70 rounded-xl">
                <button
                  type="button"
                  onClick={() => setLetterType('izin_pulang')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    letterType === 'izin_pulang'
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Izin Pulang Istirahat
                </button>
                <button
                  type="button"
                  onClick={() => setLetterType('rujukan')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    letterType === 'rujukan'
                      ? 'bg-white text-rose-700 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Surat Rujukan Faskes
                </button>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#059669] hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition-colors"
              >
                <Printer size={15} /> Cetak / Simpan PDF
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-slate-200/70 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Optional quick edits before printing */}
          <div className="no-print px-4 sm:px-6 py-3 bg-white border-b border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-bold text-slate-500 block mb-1">Nama Wali Kelas / Penerima</label>
              <input
                type="text"
                value={homeroomTeacher}
                onChange={(e) => setHomeroomTeacher(e.target.value)}
                className="w-full px-3 py-1.5 bg-[#F8FAFC] border border-slate-200 rounded-lg font-semibold text-[#0F172A]"
              />
            </div>
            {letterType === 'rujukan' && (
              <div>
                <label className="font-bold text-slate-500 block mb-1">Fasilitas Kesehatan Tujuan</label>
                <input
                  type="text"
                  value={referralTarget}
                  onChange={(e) => setReferralTarget(e.target.value)}
                  className="w-full px-3 py-1.5 bg-[#F8FAFC] border border-slate-200 rounded-lg font-semibold text-[#0F172A]"
                />
              </div>
            )}
          </div>

          {/* Printable Letter Preview */}
          <div
            id="printable-medical-letter"
            className="p-5 sm:p-10 bg-white text-[#0F172A] space-y-6"
          >
            {/* Kop Surat */}
            <div className="flex flex-col sm:flex-row print:flex-row sm:items-center justify-between gap-3 border-b-2 border-[#0F172A] pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[#059669] text-white flex items-center justify-center shrink-0 print:border print:border-[#059669]">
                  <HeartPulse size={26} />
                </div>
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-widest text-[#059669]">
                    Unit Kesehatan Sekolah (UKS)
                  </p>
                  <h2 className="text-lg sm:text-xl font-display font-black text-[#0F172A]">
                    SanaSchola · Layanan Kesehatan Terpadu
                  </h2>
                  <p className="text-xs text-slate-500">
                    Dokumen Pemeriksaan Medis & Rekomendasi Tindak Lanjut Siswa
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right print:text-right text-xs">
                <p className="font-bold text-slate-500">Nomor Surat</p>
                <p className="font-mono font-bold text-[#0F172A]">{letterNumber}</p>
              </div>
            </div>

            {/* Title */}
            <div className="text-center py-2">
              <h3 className="text-lg font-display font-black uppercase tracking-wide underline underline-offset-4">
                {letterType === 'izin_pulang'
                  ? 'Surat Keterangan Izin Pulang Istirahat'
                  : 'Surat Rujukan Pemeriksaan Kesehatan'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Tanggal: {formattedDate} · Pukul {formattedTime} WIB
              </p>
            </div>

            {/* Body */}
            <div className="space-y-4 text-sm leading-relaxed">
              <p>
                Yang bertanda tangan di bawah ini, Petugas Unit Kesehatan Sekolah (UKS) SanaSchola,
                menerangkan bahwa siswa dengan identitas berikut telah menjalani pemeriksaan kesehatan:
              </p>

              <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-sm">
                <div>
                  <span className="text-xs text-slate-500 block">Nama Lengkap Siswa</span>
                  <span className="font-bold text-[#0F172A]">{visit.student_name}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">NIS / Kelas</span>
                  <span className="font-bold text-[#0F172A] font-mono">
                    {visit.student_nis || '-'} · {visit.student_class}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Keluhan / Diagnosis Awal</span>
                  <span className="font-bold text-[#0F172A]">{visit.complaint}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Tanda Vital (Suhu / Tensi)</span>
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {visit.temperature || '36.6 °C'} / {visit.blood_pressure || '110/75 mmHg'}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-xs text-slate-500 block">Tindakan & Obat Diberikan</span>
                  <span className="font-semibold text-[#0F172A]">
                    {visit.action}
                    {visit.medication ? ` (${visit.medication})` : ''}
                  </span>
                </div>
              </div>

              {letterType === 'izin_pulang' ? (
                <p>
                  Berdasarkan hasil observasi di ruang UKS, siswa tersebut memerlukan{' '}
                  <strong>Izin Pulang untuk Istirahat di Rumah</strong> guna pemulihan lebih lanjut
                  dan diharapkan dapat dijemput atau didampingi oleh wali murid.
                </p>
              ) : (
                <p>
                  Berdasarkan hasil pemeriksaan awal, kondisi siswa memerlukan penanganan medis lanjutan,
                  sehingga kami mengeluarkan <strong>Surat Rujukan ke {referralTarget}</strong> untuk
                  pemeriksaan dan tindakan dokter lebih lanjut.
                </p>
              )}

              {visit.condition_notes && (
                <p className="text-xs text-slate-600 italic">
                  Catatan Tambahan: {visit.condition_notes}
                </p>
              )}
            </div>

            {/* Signature Blocks */}
            <div className="pt-6 sm:pt-8 grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-6 sm:gap-8 text-center text-xs sm:text-sm">
              <div className="space-y-14">
                <div>
                  <p className="text-slate-500">Mengetahui,</p>
                  <p className="font-bold text-[#0F172A]">{homeroomTeacher}</p>
                </div>
                <div className="border-t border-slate-400 w-44 mx-auto pt-1 font-semibold text-slate-600">
                  Tanda Tangan & Nama Terang
                </div>
              </div>

              <div className="space-y-14">
                <div>
                  <p className="text-slate-500">{formattedDate}</p>
                  <p className="font-bold text-[#0F172A]">Petugas UKS SanaSchola</p>
                </div>
                <div className="border-t border-slate-400 w-44 mx-auto pt-1 font-bold text-[#0F172A]">
                  {visit.staff_name || 'Petugas UKS'}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
