import { StudentRecord, VisitRecord, SelfReportRequest, UksStatus } from '../types/uks';

interface SeedProfileTemplate {
  fullName: string;
  gender: 'L' | 'P';
  guardianName: string;
}

const MALE_FIRST_NAMES = [
  'Raka', 'Dimas', 'Ahmad', 'Bagas', 'Fajar', 'Rizky', 'Ilham', 'Arif', 'Bayu',
  'Daffa', 'Galih', 'Hafiz', 'Kevin', 'Naufal', 'Rafi', 'Satria', 'Yoga', 'Zaki',
  'Aditya', 'Bima', 'Candra', 'Dani', 'Eko', 'Farhan', 'Gilang', 'Hendra', 'Iqbal',
  'Jihan', 'Kurnia', 'Luthfi', 'Maulana', 'Nando', 'Oki', 'Pandu', 'Qori', 'Reza',
  'Surya', 'Taufik', 'Umar', 'Vino', 'Wahyu', 'Yusuf', 'Zidan', 'Alvin', 'Bintang'
];

const FEMALE_FIRST_NAMES = [
  'Nadia', 'Siti', 'Dewi', 'Intan', 'Ayu', 'Putri', 'Citra', 'Dina', 'Fitri',
  'Gita', 'Hana', 'Indah', 'Kartika', 'Lestari', 'Maya', 'Nabila', 'Olivia', 'Puspita',
  'Rani', 'Salsa', 'Tari', 'Ulfa', 'Vina', 'Wulan', 'Yuni', 'Zahra', 'Amelia',
  'Bella', 'Clara', 'Desi', 'Elsa', 'Fani', 'Gisel', 'Helena', 'Ika', 'Jasmine',
  'Kirana', 'Laila', 'Melati', 'Nisa', 'Oktavia', 'Priska', 'Ratna', 'Shinta', 'Tiara'
];

const LAST_NAMES = [
  'Pratama', 'Putri', 'Wijaya', 'Nurhaliza', 'Fauzan', 'Lestari', 'Saputra', 'Permata',
  'Ramadhan', 'Kusuma', 'Santoso', 'Hidayat', 'Mahendra', 'Kurniawan', 'Sari', 'Nugroho',
  'Wibowo', 'Setiawan', 'Anggraini', 'Purnama', 'Hakim', 'Rahmawati', 'Utomo', 'Suryani',
  'Prasetyo', 'Oktaviani', 'Susanto', 'Mulyani', 'Firmansyah', 'Handayani', 'Gunawan',
  'Puspitasari', 'Hartono', 'Wahyuni', 'Sudirman', 'Astuti', 'Syahputra', 'Yuliana',
  'Haryanto', 'Novitasari', 'Budiman', 'Safitri', 'Hermawan', 'Marlina', 'Irawan'
];

const GUARDIAN_PREFIX_MALE = ['Bpk. Hendro', 'Bpk. Agus', 'Bpk. Bambang', 'Bpk. Slamet', 'Bpk. Joko', 'Bpk. Dedi', 'Bpk. Rudi', 'Bpk. Supri', 'Bpk. Tono', 'Bpk. Yanto'];
const GUARDIAN_PREFIX_FEMALE = ['Ibu Ratih', 'Ibu Sri', 'Ibu Yanti', 'Ibu Endang', 'Ibu Lilis', 'Ibu Ningsih', 'Ibu Rina', 'Ibu Tuti', 'Ibu Wati', 'Ibu Yeti'];

const GRADE_CONFIG: Array<{
  grade: 'VII' | 'VIII' | 'IX' | 'X' | 'XI' | 'XII';
  classes: string[];
  ages: number[];
}> = [
  { grade: 'VII', classes: ['VII A', 'VII B', 'VII C'], ages: [12, 13] },
  { grade: 'VIII', classes: ['VIII A', 'VIII B', 'VIII C'], ages: [13, 14] },
  { grade: 'IX', classes: ['IX A', 'IX B', 'IX C'], ages: [14, 15] },
  { grade: 'X', classes: ['X IPA 1', 'X IPA 2', 'X IPS 1'], ages: [15, 16] },
  { grade: 'XI', classes: ['XI IPA 1', 'XI IPA 2', 'XI IPS 1'], ages: [16, 17] },
  { grade: 'XII', classes: ['XII IPA 1', 'XII IPA 2', 'XII IPS 1'], ages: [17, 18] },
];

const BLOOD_TYPES: Array<'A' | 'B' | 'AB' | 'O'> = ['O', 'A', 'B', 'AB'];

interface MedicalProfileSpec {
  allergies: string[];
  chronicConditions: string[];
  medicalSummary: string;
  uksStatus: UksStatus;
}

const MEDICAL_PROFILES_GENERAL: MedicalProfileSpec[] = [
  {
    allergies: ['Alergi Udang & Seafood'],
    chronicConditions: ['Maag / Gastritis ringan'],
    medicalSummary: 'Riwayat maag bila telat sarapan; alergi seafood.',
    uksStatus: 'Sehat / Di Kelas',
  },
  {
    allergies: [],
    chronicConditions: [],
    medicalSummary: 'Sehat (tidak ada riwayat penyakit kronis).',
    uksStatus: 'Sehat / Di Kelas',
  },
  {
    allergies: ['Amoxicillin'],
    chronicConditions: ['Asma ringan'],
    medicalSummary: 'Asma ringan dipicu debu/kelelahan; alergi antibiotik Amoxicillin.',
    uksStatus: 'Sudah Ditangani',
  },
  {
    allergies: [],
    chronicConditions: ['Rhinitis alergi'],
    medicalSummary: 'Sensitif perubahan cuaca / flu & batuk musiman.',
    uksStatus: 'Sehat / Di Kelas',
  },
  {
    allergies: ['Alergi Kacang'],
    chronicConditions: [],
    medicalSummary: 'Alergi kacang tanah (hindari makanan berbahan kacang).',
    uksStatus: 'Sehat / Di Kelas',
  },
  {
    allergies: [],
    chronicConditions: ['Migrain ringan'],
    medicalSummary: 'Migrain ringan terutama saat kurang tidur atau dehidrasi.',
    uksStatus: 'Sedang Istirahat di UKS',
  },
  {
    allergies: ['Paracetamol'],
    chronicConditions: [],
    medicalSummary: 'Alergi obat Paracetamol (gunakan alternatif sesuai anjuran dokter).',
    uksStatus: 'Sehat / Di Kelas',
  },
  {
    allergies: [],
    chronicConditions: ['Anemia ringan'],
    medicalSummary: 'Mudah pusing saat upacara atau berdiri lama; dianjurkan tablet tambah darah.',
    uksStatus: 'Sudah Ditangani',
  },
  {
    allergies: ['Alergi Telur'],
    chronicConditions: [],
    medicalSummary: 'Alergi protein telur (reaksi gatal ringan pada kulit).',
    uksStatus: 'Sehat / Di Kelas',
  },
  {
    allergies: ['Asam Mefenamat'],
    chronicConditions: ['Maag / Gastritis akut'],
    medicalSummary: 'Maag akut bila telat makan; alergi Asam Mefenamat.',
    uksStatus: 'Sedang Istirahat di UKS',
  },
  {
    allergies: [],
    chronicConditions: [],
    medicalSummary: 'Riwayat keseleo engkel ringan saat pelajaran olahraga.',
    uksStatus: 'Sudah Ditangani',
  },
  {
    allergies: [],
    chronicConditions: [],
    medicalSummary: 'Sehat (tidak ada riwayat penyakit kronis).',
    uksStatus: 'Sehat / Di Kelas',
  },
];

const FEMALE_SPECIFIC_PROFILE: MedicalProfileSpec = {
  allergies: [],
  chronicConditions: ['Dismenore / Nyeri haid'],
  medicalSummary: 'Sering mengalami nyeri haid ringan-sedang di hari pertama menstruasi.',
  uksStatus: 'Sudah Ditangani',
};

const PRIORITY_STUDENTS: SeedProfileTemplate[] = [
  { fullName: 'Raka Pratama', gender: 'L', guardianName: 'Bpk. Hendro Pratama' },
  { fullName: 'Nadia Putri', gender: 'P', guardianName: 'Ibu Ratih Kusuma' },
  { fullName: 'Dimas Wijaya', gender: 'L', guardianName: 'Bpk. Agus Wijaya' },
  { fullName: 'Siti Nurhaliza', gender: 'P', guardianName: 'Ibu Sri Rahayu' },
  { fullName: 'Ahmad Fauzan', gender: 'L', guardianName: 'Bpk. Slamet Fauzan' },
  { fullName: 'Dewi Lestari', gender: 'P', guardianName: 'Ibu Yanti Lestari' },
];

function buildMockStudents(): StudentRecord[] {
  const students: StudentRecord[] = [];
  let maleIdx = 1;
  let femaleIdx = 1;

  for (let i = 0; i < 90; i++) {
    const num = i + 1;
    const nis = `2026${String(num).padStart(3, '0')}`;
    const gradeGroup = GRADE_CONFIG[Math.floor(i / 15)]; // 15 siswa per jenjang VII..XII
    const className = gradeGroup.classes[i % gradeGroup.classes.length];
    const age = gradeGroup.ages[i % gradeGroup.ages.length];

    let fullName: string;
    let gender: 'L' | 'P';
    let guardianName: string;

    if (i < PRIORITY_STUDENTS.length) {
      fullName = PRIORITY_STUDENTS[i].fullName;
      gender = PRIORITY_STUDENTS[i].gender;
      guardianName = PRIORITY_STUDENTS[i].guardianName;
    } else {
      gender = i % 2 === 0 ? 'L' : 'P';
      const firstPool = gender === 'L' ? MALE_FIRST_NAMES : FEMALE_FIRST_NAMES;
      const firstIdx = gender === 'L' ? maleIdx++ : femaleIdx++;
      const first = firstPool[firstIdx % firstPool.length];
      const last = LAST_NAMES[(i * 7 + 3) % LAST_NAMES.length];
      fullName = `${first} ${last}`;
      const gPrefix =
        i % 3 === 0
          ? GUARDIAN_PREFIX_MALE[i % GUARDIAN_PREFIX_MALE.length]
          : GUARDIAN_PREFIX_FEMALE[i % GUARDIAN_PREFIX_FEMALE.length];
      guardianName = `${gPrefix} ${last}`;
    }

    const bloodType = BLOOD_TYPES[(i * 3 + 1) % BLOOD_TYPES.length];
    const phoneSuffix = String(11002200 + i * 137).padStart(8, '0').slice(0, 8);
    const guardianPhone = `08${(i % 4) + 1}2${phoneSuffix}`;

    let profile: MedicalProfileSpec;
    if (i === 0) {
      // Raka Pratama (Demo Siswa utama)
      profile = {
        allergies: ['Alergi Udang & Seafood'],
        chronicConditions: ['Maag / Gastritis ringan'],
        medicalSummary: 'Riwayat maag ringan bila telat sarapan dan alergi seafood.',
        uksStatus: 'Sudah Ditangani',
      };
    } else if (i === 1) {
      // Nadia Putri (Demo Siswa dengan peringatan alergi mencolok)
      profile = {
        allergies: ['Alergi Kacang', 'Amoxicillin'],
        chronicConditions: ['Asma ringan'],
        medicalSummary: 'Alergi kacang & Amoxicillin; asma ringan terkontrol.',
        uksStatus: 'Sedang Istirahat di UKS',
      };
    } else if (gender === 'P' && i % 7 === 3) {
      profile = FEMALE_SPECIFIC_PROFILE;
    } else if (i === 14 || i === 58) {
      profile = {
        allergies: ['Paracetamol'],
        chronicConditions: ['Asma ringan'],
        medicalSummary: 'Sesak napas pasca olahraga; perlu pemantauan lanjut / rujukan puskesmas.',
        uksStatus: 'Perlu Rujukan',
      };
    } else {
      profile = MEDICAL_PROFILES_GENERAL[i % MEDICAL_PROFILES_GENERAL.length];
    }

    // Override class for top 3 priority students to match realistic SMA preview on landing/demos
    let finalClassName = className;
    let finalGrade = gradeGroup.grade;
    let finalAge = age;
    if (i === 0) {
      finalClassName = 'XI IPA 2';
      finalGrade = 'XI';
      finalAge = 16;
    } else if (i === 1) {
      finalClassName = 'X IPS 1';
      finalGrade = 'X';
      finalAge = 15;
    } else if (i === 2) {
      finalClassName = 'XII IPA 1';
      finalGrade = 'XII';
      finalAge = 17;
    }

    const daysAgo = (i * 2) % 21;
    const visitDate = new Date(Date.now() - daysAgo * 86400000).toISOString();

    students.push({
      id: `stu-${nis}`,
      nis,
      fullName,
      gender,
      age: finalAge,
      className: finalClassName,
      grade: finalGrade,
      bloodType,
      guardianName,
      guardianPhone,
      allergies: profile.allergies,
      chronicConditions: profile.chronicConditions,
      medicalSummary: profile.medicalSummary,
      uksStatus: profile.uksStatus,
      lastVisitDate: profile.uksStatus !== 'Sehat / Di Kelas' || i < 18 ? visitDate : undefined,
    });
  }

  return students;
}

export const MOCK_STUDENTS: StudentRecord[] = buildMockStudents();

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600000).toISOString();
const daysAgoDate = (d: number) => new Date(now - d * 86400000).toISOString();

export const INITIAL_VISITS: VisitRecord[] = [
  {
    id: 'vis-001',
    student_id: 'stu-2026001',
    student_nis: '2026001',
    student_name: 'Raka Pratama',
    student_class: 'XI IPA 2',
    visit_date: hoursAgo(2),
    complaint: 'Maag / Nyeri ulu hati (telat sarapan)',
    temperature: '36.7 °C',
    blood_pressure: '110/75 mmHg',
    medication: 'Antasida Doen 1 tablet kunyah',
    action: 'Pemberian obat maag & istirahat 30 menit',
    severity: 'ringan',
    status: 'Sudah Ditangani',
    staff_name: 'Siti Aminah, S.Kep',
    condition_notes: 'Kondisi membaik setelah minum teh hangat dan obat maag. Orang tua sudah diinformasikan.',
  },
  {
    id: 'vis-002',
    student_id: 'stu-2026002',
    student_nis: '2026002',
    student_name: 'Nadia Putri',
    student_class: 'X IPS 1',
    visit_date: hoursAgo(3),
    complaint: 'Sesak napas ringan pasca senam pagi',
    temperature: '36.9 °C',
    blood_pressure: '115/75 mmHg',
    medication: 'Inhaler Salbutamol pribadi (2 semprot)',
    action: 'Observasi napas di ruang UKS',
    severity: 'sedang',
    status: 'Sedang Istirahat di UKS',
    staff_name: 'Siti Aminah, S.Kep',
    condition_notes: 'Catatan alergi kacang & Amoxicillin terdeteksi. Tidak diberikan obat antibiotik.',
  },
  {
    id: 'vis-003',
    student_id: 'stu-2026003',
    student_nis: '2026003',
    student_name: 'Dimas Wijaya',
    student_class: 'XII IPA 1',
    visit_date: hoursAgo(4),
    complaint: 'Cedera engkel / keseleo ringan saat basket',
    temperature: '36.6 °C',
    blood_pressure: '120/80 mmHg',
    medication: 'Kompres es & perban elastis',
    action: 'Penanganan RICE & istirahat',
    severity: 'ringan',
    status: 'Sudah Ditangani',
    staff_name: 'Budi Santoso, S.Pd',
    condition_notes: 'Bengkak berkurang, disarankan tidak mengikuti olahraga berat selama 3 hari.',
  },
  {
    id: 'vis-004',
    student_id: 'stu-2026015',
    student_nis: '2026015',
    student_name: MOCK_STUDENTS[14]?.fullName || 'Siswa Kelas VII',
    student_class: MOCK_STUDENTS[14]?.className || 'VII C',
    visit_date: hoursAgo(5),
    complaint: 'Asma ringan & pusing berkepanjangan',
    temperature: '37.8 °C',
    blood_pressure: '100/70 mmHg',
    medication: 'Oksigen nasal kanul & observasi',
    action: 'Rujukan ke Puskesmas terdekat',
    severity: 'berat',
    status: 'Perlu Rujukan',
    staff_name: 'Dr. Hendra Wijaya',
    condition_notes: 'Orang tua telah menjemput dan mendampingi rujukan ke Puskesmas.',
  },
  {
    id: 'vis-005',
    student_id: 'stu-2026004',
    student_nis: '2026004',
    student_name: 'Siti Nurhaliza',
    student_class: 'VII A',
    visit_date: hoursAgo(6),
    complaint: 'Dismenore / Nyeri haid hari pertama',
    temperature: '36.8 °C',
    blood_pressure: '105/70 mmHg',
    medication: 'Kompres hangat & teh manis',
    action: 'Istirahat 45 menit di UKS',
    severity: 'ringan',
    status: 'Kembali ke Kelas',
    staff_name: 'Siti Aminah, S.Kep',
    condition_notes: 'Nyeri berkurang, siswa kembali mengikuti jam pelajaran ke-5.',
  },
  {
    id: 'vis-006',
    student_id: 'stu-2026001',
    student_nis: '2026001',
    student_name: 'Raka Pratama',
    student_class: 'XI IPA 2',
    visit_date: daysAgoDate(6),
    complaint: 'Pusing & kelelahan saat upacara bendera',
    temperature: '36.8 °C',
    blood_pressure: '100/68 mmHg',
    medication: 'Air mineral & larutan elektrolit',
    action: 'Istirahat 30 menit di tempat teduh UKS',
    severity: 'ringan',
    status: 'Kembali ke Kelas',
    staff_name: 'Siti Aminah, S.Kep',
    condition_notes: 'Siswa belum sarapan sebelum upacara; diberikan edukasi sarapan pagi.',
  },
  {
    id: 'vis-007',
    student_id: 'stu-2026001',
    student_nis: '2026001',
    student_name: 'Raka Pratama',
    student_class: 'XI IPA 2',
    visit_date: daysAgoDate(14),
    complaint: 'Flu & batuk ringan (Rhinitis alergi)',
    temperature: '37.2 °C',
    blood_pressure: '110/70 mmHg',
    medication: 'Vitamin C & masker medis',
    action: 'Edukasi istirahat & minum air hangat',
    severity: 'ringan',
    status: 'Sudah Ditangani',
    staff_name: 'Dr. Hendra Wijaya',
    condition_notes: 'Tidak diberikan obat golongan seafood/suplemen minyak ikan karena riwayat alergi.',
  },
  {
    id: 'vis-008',
    student_id: 'stu-2026006',
    student_nis: '2026006',
    student_name: 'Dewi Lestari',
    student_class: 'VII C',
    visit_date: daysAgoDate(2),
    complaint: 'Anemia ringan / lemas di jam olahraga',
    temperature: '36.5 °C',
    blood_pressure: '95/65 mmHg',
    medication: 'Tablet tambah darah & teh manis',
    action: 'Istirahat di UKS & monitoring tensi',
    severity: 'sedang',
    status: 'Sudah Ditangani',
    staff_name: 'Siti Aminah, S.Kep',
    condition_notes: 'Tekanan darah kembali normal setelah 40 menit istirahat.',
  },
  {
    id: 'vis-009',
    student_id: 'stu-2026059',
    student_nis: '2026059',
    student_name: MOCK_STUDENTS[58]?.fullName || 'Siswa Kelas X',
    student_class: MOCK_STUDENTS[58]?.className || 'X IPA 2',
    visit_date: daysAgoDate(3),
    complaint: 'Demam tinggi & sakit kepala hebat',
    temperature: '38.7 °C',
    blood_pressure: '110/70 mmHg',
    medication: 'Kompres hangat (alergi Paracetamol)',
    action: 'Rujukan ke klinik & penjemputan orang tua',
    severity: 'berat',
    status: 'Perlu Rujukan',
    staff_name: 'Dr. Hendra Wijaya',
    condition_notes: 'Tidak diberikan Paracetamol karena alergi obat tercatat di profil.',
  },
  {
    id: 'vis-010',
    student_id: 'stu-2026022',
    student_nis: '2026022',
    student_name: MOCK_STUDENTS[21]?.fullName || 'Siswa Kelas VIII',
    student_class: MOCK_STUDENTS[21]?.className || 'VIII B',
    visit_date: daysAgoDate(4),
    complaint: 'Maag / Gastritis akut (telat sarapan)',
    temperature: '36.6 °C',
    blood_pressure: '105/70 mmHg',
    medication: 'Antasida sirup 10 ml',
    action: 'Pemberian obat maag & istirahat',
    severity: 'ringan',
    status: 'Sudah Ditangani',
    staff_name: 'Siti Aminah, S.Kep',
    condition_notes: 'Keluhan nyeri perut hilang setelah istirahat.',
  },
  {
    id: 'vis-011',
    student_id: 'stu-2026035',
    student_nis: '2026035',
    student_name: MOCK_STUDENTS[34]?.fullName || 'Siswa Kelas IX',
    student_class: MOCK_STUDENTS[34]?.className || 'IX B',
    visit_date: daysAgoDate(5),
    complaint: 'Migrain ringan saat ulangan harian',
    temperature: '36.7 °C',
    blood_pressure: '112/74 mmHg',
    medication: 'Paracetamol 500mg & istirahat ruangan tenang',
    action: 'Istirahat 30 menit',
    severity: 'ringan',
    status: 'Sudah Ditangani',
    staff_name: 'Budi Santoso, S.Pd',
    condition_notes: 'Sudah kembali ke kelas.',
  },
  {
    id: 'vis-012',
    student_id: 'stu-2026072',
    student_nis: '2026072',
    student_name: MOCK_STUDENTS[71]?.fullName || 'Siswa Kelas XI',
    student_class: MOCK_STUDENTS[71]?.className || 'XI IPS 1',
    visit_date: daysAgoDate(8),
    complaint: 'Cedera engkel / keseleo ringan saat futsal',
    temperature: '36.5 °C',
    blood_pressure: '118/78 mmHg',
    medication: 'Salep pereda nyeri & kompres dingin',
    action: 'Imobilisasi ringan',
    severity: 'sedang',
    status: 'Sudah Ditangani',
    staff_name: 'Budi Santoso, S.Pd',
    condition_notes: 'Wali murid diberitahu untuk pengawasan di rumah.',
  },
  {
    id: 'vis-sr-001',
    source_report_id: 'sr-001',
    student_id: 'stu-2026007',
    student_nis: '2026007',
    student_username: '2026007',
    student_name: MOCK_STUDENTS[6]?.fullName || 'Siswa',
    student_class: MOCK_STUDENTS[6]?.className || 'VII A',
    visit_date: hoursAgo(1),
    complaint: 'Pusing / Lelah — Merasa kunang-kunang sejak jam pelajaran kedua karena belum sempat sarapan.',
    temperature: '-',
    blood_pressure: '-',
    medication: 'Belum diperiksa petugas',
    action: 'Belum diperiksa petugas',
    severity: 'ringan',
    status: 'Menunggu Pemeriksaan',
    staff_name: 'Menunggu Petugas UKS',
    condition_notes: '',
  },
  {
    id: 'vis-sr-002',
    source_report_id: 'sr-002',
    student_id: 'stu-2026018',
    student_nis: '2026018',
    student_username: '2026018',
    student_name: MOCK_STUDENTS[17]?.fullName || 'Siswa',
    student_class: MOCK_STUDENTS[17]?.className || 'VIII C',
    visit_date: hoursAgo(2),
    complaint: 'Nyeri Haid — Perut terasa kram dan butuh izin istirahat sebentar di UKS.',
    temperature: '36.7 °C',
    blood_pressure: '105/70 mmHg',
    medication: 'Kompres hangat & teh manis',
    action: 'Sedang ditangani oleh petugas UKS',
    severity: 'sedang',
    status: 'Sedang Ditangani',
    staff_name: 'Siti Aminah, S.Kep',
    condition_notes: 'Siswa sedang beristirahat di ruang UKS.',
  },
];

export const INITIAL_SELF_REPORTS: SelfReportRequest[] = [
  {
    id: 'sr-001',
    linkedVisitId: 'vis-sr-001',
    studentId: 'stu-2026007',
    studentNis: '2026007',
    studentUsername: '2026007',
    studentName: MOCK_STUDENTS[6]?.fullName || 'Siswa',
    studentClass: MOCK_STUDENTS[6]?.className || 'VII A',
    complaintType: 'Pusing / Lelah',
    description: 'Merasa kunang-kunang sejak jam pelajaran kedua karena belum sempat sarapan.',
    urgency: 'ringan',
    status: 'Menunggu',
    createdAt: hoursAgo(1),
  },
  {
    id: 'sr-002',
    linkedVisitId: 'vis-sr-002',
    studentId: 'stu-2026018',
    studentNis: '2026018',
    studentUsername: '2026018',
    studentName: MOCK_STUDENTS[17]?.fullName || 'Siswa',
    studentClass: MOCK_STUDENTS[17]?.className || 'VIII C',
    complaintType: 'Nyeri Haid',
    description: 'Perut terasa kram dan butuh izin istirahat sebentar di UKS.',
    urgency: 'sedang',
    status: 'Diproses',
    staffName: 'Siti Aminah, S.Kep',
    action: 'Sedang ditangani oleh petugas UKS',
    medication: 'Kompres hangat & teh manis',
    conditionNotes: 'Siswa sedang beristirahat di ruang UKS.',
    createdAt: hoursAgo(2),
  },
];
