# Audit Schema Lengkap — e_pesantren

Tanggal audit: 2026-08-03  
Scope: backend schema Drizzle di `backend/src/db/schema/*.ts`  
Tujuan: menilai kesiapan struktur data `e_pesantren` sebagai sistem pendataan pesantren jangka panjang 5–10 tahun, terutama dukungan historikal, auditability, dan source-of-truth.

---

## 1. Ringkasan Eksekutif

`e_pesantren` sudah memiliki banyak modul operasional: santri, akademik, tahfidz, klinik, kamar/asrama, guru/pegawai, absensi, izin, tabungan, chat, notifikasi, reward/punishment, salary, dan RBAC.

Secara umum schema sudah cukup untuk aplikasi operasional harian, tetapi belum sepenuhnya siap menjadi sistem pendataan historikal jangka panjang 5–10 tahun.

Nilai kesiapan saat audit:

| Aspek | Nilai | Catatan |
|---|---:|---|
| Operasional harian | 7/10 | Banyak modul sudah punya tabel transaksi dan master data |
| Historikal akademik | 6.5/10 | Ada tahun ajaran/semester, tapi masih bercampur snapshot `students.classId` |
| Historikal tahfidz | 7.5/10 | Setoran dan ujian sudah transaksional; report card snapshot mulai ada |
| Historikal klinik | 7/10 | Pemeriksaan/rawat inap/obat cukup historikal, tapi legacy reference masih bercampur |
| Audit trail perubahan | 4.5/10 | Belum ada audit log global before/after |
| Source-of-truth 5–10 tahun | 5.5/10 | Perlu refactor current-vs-history, constraints, snapshot final, dan governance |

Kesimpulan utama:

> Aplikasi ini layak dikembangkan sebagai fondasi sistem jangka panjang, tetapi belum boleh dianggap matang sebagai source-of-truth historikal tanpa penambahan tabel periode, audit log global, unique constraint bisnis, dan strategi freeze/archive.

---

## 2. Inventory Schema

### 2.1 Core Identity & Master Data

| File | Tabel | Fungsi | Penilaian historikal |
|---|---|---|---|
| `users.ts` | `users` | Akun login dan profil umum | Snapshot current; belum ada histori role/status |
| `students.ts` | `students` | Master identitas santri | Campur identitas + current class/room/status |
| `students.ts` | `parents` | Master orang tua/wali | Snapshot current; belum ada histori perubahan wali/data |
| `student-parents.ts` | `student_parents` | Pivot santri-orang tua | Relasi current; belum ada effective date |
| `teachers.ts` | `teachers` | Master guru/pegawai | Campur identitas + current position/division/salary/status |
| `divisions.ts` | `divisions` | Master divisi | Snapshot lokasi/setting divisi |
| `divisions.ts` | `teacher_divisions` | Pivot guru-divisi | Relasi current; belum ada effective date/end date |

### 2.2 Akademik

| File | Tabel | Fungsi | Penilaian historikal |
|---|---|---|---|
| `academic.ts` | `classes` | Master kelas per tahun ajaran | Cukup baik karena ada `academicYear` |
| `academic.ts` | `class_homeroom_teachers` | Wali kelas multi-teacher | Belum punya academicYear/effectiveFrom/effectiveTo |
| `academic.ts` | `student_classes` | Histori kelas siswa | Embrio historikal bagus; perlu semester/effective date/isCurrent |
| `academic.ts` | `subjects` | Master mapel | Snapshot; belum ada versi kurikulum/tahun berlaku |
| `academic.ts` | `schedules` | Jadwal pelajaran | Ada academicYear/semester/isActive; cukup baik |
| `academic.ts` | `grades` | Nilai | Ada academicYear/semester; perlu unique constraint final |
| `academic.ts` | `reports` | Rapor | Ada status draft/published/archived; perlu snapshot immutable final |
| `academic.ts` | `homeroom_notes` | Catatan wali kelas | Ada academicYear/semester; perlu unique constraint |
| `academic.ts` | `report_card_dates` | Titi mangsa rapor | Ada academicYear/semester; cukup baik |
| `academic.ts` | `report_card_predicates` | Predikat nilai | Snapshot global; perlu versi berlaku bila aturan berubah |

### 2.3 Absensi & Izin

| File | Tabel | Fungsi | Penilaian historikal |
|---|---|---|---|
| `attendance.ts` | `student_attendances` | Absensi santri harian | Transaksional, tapi belum ada classId/session/academicYear/unique |
| `attendance.ts` | `teacher_attendances` | Absensi guru harian | Transaksional; `divisionId` string comma-separated melemahkan relasi |
| `permissions.ts` | `permission_requests` | Izin/sakit/cuti guru | Cukup historikal; ada approval audit parsial |
| `student-leaves.ts` | `student_leaves` | Izin/sakit santri batch | Cukup historikal; header + items bagus |
| `student-leaves.ts` | `student_leave_items` | Item izin per santri | Cukup baik; perlu status approval bila belum ada di logic |

### 2.4 Tahfidz & Quran

| File | Tabel | Fungsi | Penilaian historikal |
|---|---|---|---|
| `tahfidz.ts` | `tahfidz_deposits` | Setoran harian | Historikal kuat; ada tanggal dan guru |
| `tahfidz.ts` | `tahfidz_exams` | Ujian tahfidz | Historikal kuat; ada academicYear/semester |
| `tahfidz.ts` | `tahfidz_targets` | Target level | Snapshot; perlu versi periode bila target berubah |
| `tahfidz.ts` | `tahfidz_report_settings` | Setting laporan | Snapshot; perlu versioning bila kop/TTD berubah |
| `tahfidz.ts` | `tahfidz_report_cards` | Snapshot rapor tahfidz | Embrio snapshot bagus; perlu frozen JSON/detail final |
| `tahfidz.ts` | `tahfidz_exam_types` | Master jenis ujian | Snapshot; cukup untuk awal |
| `quran-memorization.ts` | `quran_memorizations` | Progress hafalan umum | Transaksional parsial; overlapping dengan tahfidz_deposits perlu diputuskan |
| `halaqah.ts` | `halaqah_groups` | Master halaqah | Snapshot current |
| `halaqah.ts` | `halaqah_members` | Anggota halaqah | Ada `joinedAt` dan status, tapi belum ada `leftAt`/effectiveTo |
| `halaqah.ts` | `halaqah_mentors` | Mentor halaqah | Ada `assignedAt`, status; perlu `endedAt` |

### 2.5 Klinik & Kesehatan

| File | Tabel | Fungsi | Penilaian historikal |
|---|---|---|---|
| `clinic.ts` | `clinic_patients` | Master pasien unified | Bagus sebagai canonical patient, tapi butuh sync policy dengan students/teachers |
| `clinic.ts` | `clinic_rooms` | Ruangan klinik | Snapshot |
| `clinic.ts` | `pharmacies` | Master apotik | Snapshot |
| `clinic.ts` | `pharmacy_pharmacists` | Pivot apoteker | Current; belum ada effective date |
| `clinic.ts` | `medicines` | Master obat + stok current | Campur master obat + stok current; butuh stock ledger |
| `clinic.ts` | `inpatients` | Rawat inap | Historikal cukup baik; ada admission/discharge |
| `clinic.ts` | `health_examinations` | Pemeriksaan kesehatan | Historikal kuat; banyak detail medis |
| `clinic.ts` | `medicine_usages` | Penggunaan obat | Transaksional bagus, tapi belum cukup jadi ledger stok lengkap |

Catatan penting: `inpatients` dan `health_examinations` masih menyimpan legacy reference `patientType/patientId` sekaligus `clinicPatientId`. Harus diputuskan jalur canonical.

### 2.6 Asrama/Kamar

| File | Tabel | Fungsi | Penilaian historikal |
|---|---|---|---|
| `rooms.ts` | `rooms` | Master kamar/asrama | Snapshot |
| `rooms.ts` | `room_supervisors` | Pembimbing kamar | Current; ada assignedAt, status, tapi belum endedAt |
| `students.ts` | `students.roomId` | Kamar current siswa | Snapshot; tidak cukup untuk histori pindah kamar |

Gap besar: belum ada `student_room_history`.

### 2.7 Reward, Punishment, SP

| File | Tabel | Fungsi | Penilaian historikal |
|---|---|---|---|
| `rewards-punishments.ts` | `point_rules` | Master aturan poin | Snapshot; perlu versioning bila aturan berubah |
| `rewards-punishments.ts` | `rewards_punishments` | Transaksi poin | Historikal cukup baik |
| `rewards-punishments.ts` | `point_images` | Bukti gambar | Baik sebagai lampiran |
| `rewards-punishments.ts` | `student_warnings` | Surat peringatan | Historikal cukup; ada validUntil/status |

### 2.8 Keuangan/Tabungan/Salary

| File | Tabel | Fungsi | Penilaian historikal |
|---|---|---|---|
| `savings.ts` | `savings` | Transaksi tabungan user | Historikal transaksi cukup baik |
| `savings.ts` | `savings_bank_accounts` | Rekening tujuan | Snapshot; ada isActive |
| `salary.ts` | `salary_settings` | Setting salary global | Snapshot; perlu period/version |
| `salary.ts` | `salary_grades` | Grade gaji | Snapshot; perlu effectiveFrom/effectiveTo |
| `salary.ts` | `position_allowances` | Tunjangan jabatan | Snapshot; perlu versioning |
| `salary.ts` | `tenure_allowances` | Tunjangan masa kerja | Snapshot; perlu versioning |
| `salary.ts` | `custom_allowances` | Tunjangan custom | Snapshot; perlu policy historikal |
| `teachers.ts` | `salaryGradeId/positionAllowanceId` | Current salary assignment | Snapshot; perlu `teacher_salary_history` |

### 2.9 RBAC, Notifikasi, Chat, Board

| File | Tabel | Fungsi | Penilaian historikal |
|---|---|---|---|
| `permissions.ts` | `role_permissions` | Permission per role | Current; unique role-route ada |
| `permissions.ts` | `user_permissions` | Override user | Current; unique user-route ada |
| `notifications.ts` | `notifications` | Notifikasi user | Event log ringan; cukup untuk inbox, bukan audit |
| `push-subscriptions.ts` | `push_subscriptions` | Endpoint web push | Current device/session |
| `chat.ts` | `conversations` | Chat conversation | Historikal cukup |
| `chat.ts` | `conversation_participants` | Participant chat | Ada joinedAt/leftAt/status; cukup baik |
| `chat.ts` | `messages` | Pesan | Historikal cukup; soft delete/edit flags ada |
| `chat.ts` | `message_attachments` | Lampiran pesan | Cukup |
| `chat.ts` | `message_reactions` | Reaksi pesan | Cukup |
| `chat.ts` | `message_read_status` | Read receipt | Cukup |
| `chat.ts` | `starred_messages` | Bookmark pesan | Cukup |
| `information-board.ts` | `information_board` | Mading/info board | Snapshot sederhana; belum ada start/end publish |
| `settings.ts` | `settings` | Key-value settings | Snapshot; perlu history untuk setting kritis |

---

## 3. Temuan Kritis

### 3.1 Current state bercampur dengan identity master

Tabel `students` dan `teachers` bukan hanya menyimpan identitas, tapi juga keadaan aktif saat ini:

- `students.classId`
- `students.roomId`
- `students.status`
- `teachers.divisionId`
- `teachers.department`
- `teachers.position`
- `teachers.status`
- `teachers.salaryGradeId`
- `teachers.positionAllowanceId`

Untuk jangka panjang, field tersebut sebaiknya diperlakukan sebagai cache/current pointer, bukan sumber histori. Sumber histori perlu berada di tabel periode.

### 3.2 Historikal belum konsisten memakai effective period

Beberapa tabel punya tanggal masuk atau tahun ajaran, tapi belum konsisten:

- `student_classes`: belum punya `semester`, `effectiveFrom`, `effectiveTo`, `isCurrent`
- `halaqah_members`: punya `joinedAt`, belum punya `leftAt`
- `room_supervisors`: punya `assignedAt`, belum punya `endedAt`
- `teacher_divisions`: belum punya effective period
- `student_parents`: belum punya relation type dan effective period

### 3.3 Audit trail global belum ada

Saat ini audit hanya parsial:

- `createdAt`
- `updatedAt`
- `createdBy` pada beberapa tabel
- `approvedBy/approvedAt` untuk izin guru

Belum ada tabel global yang bisa menjawab:

- siapa mengubah data
- entity apa yang berubah
- nilai sebelum/sesudah
- dari route/module mana
- kapan dan kenapa

### 3.4 Constraint bisnis belum cukup eksplisit

Beberapa data transaksional penting perlu unique constraint agar tidak dobel:

- `student_classes`: idealnya unik per student/class/academicYear/semester atau current-state policy
- `grades`: unik per student/subject/class/academicYear/semester/assessmentType bila ada
- `student_attendances`: unik per student/date/session/class jika ada sesi
- `reports`: unik per student/academicYear/semester/reportType
- `tahfidz_report_cards`: unik per student/academicYear/semester/reportType

### 3.5 JSON/text bebas terlalu banyak untuk data yang akan dianalisis

Beberapa field disimpan dalam text/JSON string:

- alamat wilayah di `users/students/parents/teachers/clinic_patients`
- `reports.attendanceSummary`
- `reports.quranProgress`
- `health_examinations.prescribedMedicines`
- `notifications.data`

Tidak semua salah. Tetapi untuk report besar 5–10 tahun, data yang sering difilter/agregasi harus dinormalisasi atau disnapshot dengan schema jelas.

### 3.6 Legacy reference dan canonical reference bercampur

Di klinik:

- `patientType/patientId` legacy
- `clinicPatientId` model baru

Selama dua jalur ini hidup bersamaan tanpa migration policy, laporan kesehatan rentan tidak konsisten.

---

## 4. Risiko Jika Langsung Dipakai 5–10 Tahun Tanpa Refactor

1. Riwayat kelas/kamar/halaqah tidak bisa direkonstruksi akurat pada tanggal tertentu.
2. Laporan lintas tahun bisa dobel atau ambigu karena constraint belum kuat.
3. Data rapor final bisa berubah bila sumber kalkulasi berubah.
4. Sulit audit siapa yang mengubah nilai/status/data penting.
5. Modul klinik bisa punya hasil beda tergantung query legacy atau canonical patient.
6. Perubahan aturan salary/predikat/target tahfidz tidak bisa dilihat per periode lama.
7. Database membesar tanpa strategi archive/freeze.

---

## 5. Rekomendasi Inti

### Wajib untuk source-of-truth jangka panjang

1. Pisahkan master identity dari histori periode.
2. Tambah audit log global.
3. Tambah tabel histori untuk kelas, kamar, status santri, halaqah, divisi guru, salary assignment, dan parent/guardian relation.
4. Tambah unique constraint bisnis pada transaksi penting.
5. Buat snapshot final immutable untuk rapor akademik dan tahfidz.
6. Tetapkan canonical reference klinik ke `clinicPatientId`, lalu migrasikan legacy.
7. Tambah lock/freeze per semester/tahun ajaran.

### Aman dilakukan bertahap

Refactor tidak harus mematikan aplikasi berjalan. Pendekatan aman:

1. Tambah tabel baru paralel.
2. Backfill dari data current.
3. Sync dual-write sementara.
4. Ubah query read ke histori baru.
5. Lock field lama sebagai cache.
6. Deprecate field lama setelah validasi.

---

## 6. Status Dokumen Terkait

- Matriks histori per modul: `00-foundation/matriks-histori-per-modul.md`
- Blueprint refactor jangka panjang: `00-foundation/blueprint-refactor-data-jangka-panjang.md`
