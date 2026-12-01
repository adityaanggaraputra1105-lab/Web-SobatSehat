export type UserRole = 'admin' | 'petugas' | 'siswa';

export type UksStatus =
  | 'Menunggu Pemeriksaan'
  | 'Sedang Ditangani'
  | 'Selesai'
  | 'Sehat / Di Kelas'
  | 'Sedang Istirahat di UKS'
  | 'Sudah Ditangani'
  | 'Perlu Rujukan'
  | 'Kembali ke Kelas';

export interface AccountUser {
  id: string;
  fullName: string;
  username: string; // Also NIS for siswa
  nis?: string;
  email?: string;
  phone?: string;
  role: UserRole;
  passwordHash: string;
  piketDays?: string[];
  status: 'aktif' | 'nonaktif';
  createdAt: string;
}

export interface StudentRecord {
  id: string;
  nis: string;
  fullName: string;
  gender: 'L' | 'P';
  age: number;
  className: string;
  grade: 'VII' | 'VIII' | 'IX' | 'X' | 'XI' | 'XII';
  bloodType: 'A' | 'B' | 'AB' | 'O';
  guardianName: string;
  guardianPhone: string;
  allergies: string[];
  chronicConditions: string[];
  medicalSummary: string;
  uksStatus: UksStatus;
  lastVisitDate?: string;
}

export interface VisitRecord {
  id: string;
  source_report_id?: string;
  student_id: string;
  student_nis: string;
  student_username?: string;
  student_name: string;
  student_class: string;
  visit_date: string;
  complaint: string;
  temperature?: string;
  blood_pressure?: string;
  medication?: string;
  medicine_id?: string;
  medicine_qty?: number;
  action: string;
  severity: 'ringan' | 'sedang' | 'berat';
  status: UksStatus;
  staff_name: string;
  condition_notes: string;
}

export interface SelfReportRequest {
  id: string;
  linkedVisitId?: string;
  studentId: string;
  studentNis: string;
  studentUsername?: string;
  studentName: string;
  studentClass: string;
  complaintType: string;
  description: string;
  urgency: 'ringan' | 'sedang' | 'darurat';
  status: 'Menunggu' | 'Diproses' | 'Selesai';
  staffName?: string;
  action?: string;
  medication?: string;
  conditionNotes?: string;
  createdAt: string;
}

export type MedicineCategory =
  | 'Obat Oral'
  | 'Antiseptik & Luka'
  | 'Alat P3K'
  | 'Suplemen & Lainnya';

export type MedicineUnit = 'tablet' | 'botol' | 'box' | 'pcs' | 'tube' | 'sachet';

export interface MedicineItem {
  id: string;
  name: string;
  category: MedicineCategory;
  stock: number;
  unit: MedicineUnit;
  expiryDate: string; // YYYY-MM-DD
  minThreshold: number;
  notes?: string;
}
