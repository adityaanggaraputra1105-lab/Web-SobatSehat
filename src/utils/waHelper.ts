import { format, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { VisitRecord } from '../types/uks';

export function formatWhatsApp62(phone?: string): string {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  } else if (digits.startsWith('8')) {
    digits = '62' + digits;
  }
  return digits;
}

export function buildParentWhatsAppUrl(params: {
  guardianPhone?: string;
  studentName: string;
  studentClass: string;
  visitDate: string;
  complaint: string;
  action: string;
  medication?: string;
  status: string;
}): string {
  const formattedPhone = formatWhatsApp62(params.guardianPhone);
  let formattedTime = '-';
  try {
    const parsed = parseISO(params.visitDate);
    if (!isNaN(parsed.getTime())) {
      formattedTime = format(parsed, 'dd MMMM yyyy, HH:mm', { locale: idLocale }) + ' WIB';
    }
  } catch {
    formattedTime = params.visitDate;
  }

  const normalizedStatus =
    params.status === 'Perlu Rujukan'
      ? 'Perlu Dijemput / Dirujuk'
      : params.status === 'Sehat / Di Kelas' || params.status === 'Kembali ke Kelas'
      ? 'Sudah Kembali ke Kelas'
      : params.status;

  const message = [
    '*PEMBERITAHUAN RESMI UKS SANASCHOLA*',
    'Yth. Bapak/Ibu Wali Murid,',
    '',
    'Kami menginformasikan bahwa putra/putri Anda telah mendapatkan layanan kesehatan di Unit Kesehatan Sekolah (UKS):',
    `• *Nama Siswa:* ${params.studentName} (${params.studentClass})`,
    `• *Waktu Masuk UKS:* ${formattedTime}`,
    `• *Keluhan / Kondisi:* ${params.complaint}`,
    `• *Tindakan & Obat:* ${params.action}${params.medication ? ` (${params.medication})` : ''}`,
    `• *Status Terkini:* ${normalizedStatus}`,
    '',
    'Apabila memerlukan informasi lebih lanjut, silakan menghubungi petugas UKS sekolah. Terima kasih.',
  ].join('\n');

  const encoded = encodeURIComponent(message);
  return formattedPhone
    ? `https://wa.me/${formattedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function downloadVisitsCsv(visits: VisitRecord[], filenamePrefix = 'Laporan_Kunjungan_UKS') {
  const headers = [
    'Tanggal',
    'NIS',
    'Nama',
    'Kelas',
    'Keluhan',
    'Obat Diberikan',
    'Status',
  ];

  const rows = visits.map((v) => {
    let dateStr = v.visit_date;
    try {
      const parsed = parseISO(v.visit_date);
      if (!isNaN(parsed.getTime())) {
        dateStr = format(parsed, 'yyyy-MM-dd HH:mm');
      }
    } catch {}

    return [
      escapeCsvCell(dateStr),
      escapeCsvCell(v.student_nis || '-'),
      escapeCsvCell(v.student_name),
      escapeCsvCell(v.student_class),
      escapeCsvCell(v.complaint),
      escapeCsvCell(v.medication || '-'),
      escapeCsvCell(v.status),
    ].join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().split('T')[0];
  link.href = url;
  link.setAttribute('download', `${filenamePrefix}_${today}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
