# Blueprint Refactor Data Jangka Panjang — e_pesantren

Tanggal: 2026-08-03  
Scope: refactor data model agar `e_pesantren` siap menjadi source-of-truth pendataan pesantren 5–10 tahun.  
Status: blueprint awal untuk review dan eksekusi bertahap.

---

## 1. Tujuan Utama

Blueprint ini dibuat agar `e_pesantren` tidak hanya bisa dipakai untuk operasional harian, tapi juga kuat untuk:

1. menyimpan riwayat santri/guru selama bertahun-tahun;
2. mencetak ulang rapor/rekap lama dengan hasil konsisten;
3. melacak perubahan kelas, kamar, halaqah, status, jabatan, divisi, dan salary;
4. mengetahui siapa mengubah data penting, kapan, dan dari nilai apa ke nilai apa;
5. menghindari data dobel/ambigu lewat constraint bisnis;
6. menjaga data final semester/tahun ajaran agar tidak berubah diam-diam.

Prinsip besarnya:

> Master data menyimpan identitas. Histori/periode menyimpan keadaan yang berubah. Snapshot final menyimpan dokumen resmi. Audit log menyimpan jejak perubahan.

---

## 2. Prinsip Arsitektur Data Target

### 2.1 Identity vs Assignment vs Transaction vs Snapshot

Pisahkan data menjadi 4 jenis:

| Jenis data | Fungsi | Contoh |
|---|---|---|
| Identity/master | Identitas relatif permanen | `students`, `teachers`, `parents`, `users` |
| Assignment/history | Keadaan yang berubah dari waktu ke waktu | kelas siswa, kamar siswa, halaqah, divisi guru, jabatan |
| Transaction/event | Kejadian harian/per tanggal | absensi, setoran tahfidz, pemeriksaan klinik, izin, point |
| Snapshot final | Hasil resmi yang dibekukan | rapor semester, payroll bulanan, rekap tahfidz final |

### 2.2 Jangan overwrite histori

Untuk data yang berubah secara periodik:

1. tutup record lama dengan `effectiveTo`;
2. buat record baru dengan `effectiveFrom`;
3. set record baru sebagai `isCurrent = true`;
4. simpan audit log perubahan.

### 2.3 Field current di master hanya cache

Field seperti ini boleh tetap ada untuk kompatibilitas UI lama:

- `students.classId`
- `students.roomId`
- `students.status`
- `teachers.divisionId`
- `teachers.department`
- `teachers.position`
- `teachers.salaryGradeId`

Tapi setelah refactor, field tersebut harus dianggap cache/display pointer. Source-of-truth berada di tabel histori.

### 2.4 Data final harus immutable

Rapor, payroll, dan rekap resmi tidak boleh bergantung penuh pada kalkulasi live dari data yang masih bisa berubah.

Gunakan snapshot final:

- `finalPayload` atau detail rows;
- `publishedBy`;
- `publishedAt`;
- `lockedAt`;
- `revisionOf` bila ada revisi.

---

## 3. Target Schema Baru Prioritas

### 3.1 Global audit log

Tabel: `audit_logs`

Tujuan: mencatat semua perubahan data penting.

Field minimal:

```ts
auditLogs
- id
- actorUserId
- entityType
- entityId
- action // create, update, delete, approve, reject, publish, lock, unlock, archive
- beforeJson
- afterJson
- reason
- requestId
- ipAddress
- userAgent
- createdAt
```

Prioritas entity yang wajib diaudit:

- `students`
- `teachers`
- `parents`
- `student_classes`
- `student_room_history`
- `grades`
- `reports`
- `tahfidz_report_cards`
- `health_examinations`
- `student_leaves`
- `permission_requests`
- `salary_*`
- `settings`
- `role_permissions`
- `user_permissions`

---

## 4. Refactor Core Santri

### 4.1 `students` sebagai master identitas

Pertahankan `students` untuk identitas utama:

- NIS/NISN/NIS santri
- nama
- tempat/tanggal lahir
- gender
- kontak
- alamat
- tanggal masuk
- foto

Field current seperti `classId`, `roomId`, `status` tetap sementara untuk kompatibilitas, tapi bukan histori utama.

### 4.2 Status santri historikal

Tabel baru: `student_status_history`

```ts
studentStatusHistory
- id
- studentId
- status // active, inactive, graduated, transferred, dropped, alumni, leave
- effectiveFrom
- effectiveTo
- isCurrent
- reason
- documentPath
- createdBy
- createdAt
- updatedAt
```

Kegunaan:

- tahu kapan santri aktif/nonaktif/lulus/pindah;
- rekap santri aktif pada tahun tertentu;
- histori keluar/masuk ulang.

### 4.3 Histori kelas/rombel

Opsi aman: perkuat tabel existing `student_classes`.

Tambahan field yang disarankan:

```ts
studentClasses
+ semester
+ effectiveFrom
+ effectiveTo
+ isCurrent
+ promotionStatus
+ reason
+ createdBy
```

Constraint target:

- satu santri hanya boleh punya satu kelas current per academicYear/semester;
- kelas per tahun ajaran tetap immutable setelah semester dikunci.

### 4.4 Histori kamar/asrama

Tabel baru: `student_room_history`

```ts
studentRoomHistory
- id
- studentId
- roomId
- bedLabel
- academicYear
- effectiveFrom
- effectiveTo
- isCurrent
- reason
- createdBy
- createdAt
- updatedAt
```

Kegunaan:

- tracking pindah kamar;
- rekap penghuni kamar per tanggal;
- histori asrama saat santri sudah alumni.

### 4.5 Histori wali/orang tua/guardian

Tabel baru atau refactor `student_parents` menjadi historikal:

```ts
studentGuardianHistory
- id
- studentId
- parentId
- relationship // father, mother, guardian, other
- isPrimary
- effectiveFrom
- effectiveTo
- isCurrent
- notes
- createdBy
- createdAt
- updatedAt
```

Kegunaan:

- jika wali berubah;
- jika kontak utama berubah;
- validasi akses parent dashboard sesuai periode aktif.

---

## 5. Refactor Akademik & Rapor

### 5.1 Academic periods

Tabel baru: `academic_periods`

```ts
academicPeriods
- id
- academicYear // 2026/2027
- semester // 1/2 or ganjil/genap, pilih satu standar
- startDate
- endDate
- status // draft, active, locked, archived
- lockedAt
- lockedBy
- createdAt
- updatedAt
```

Tujuan:

- semua nilai/jadwal/rapor mengacu ke periode resmi;
- semester bisa dikunci setelah final.

### 5.2 Kurikulum dan mapel versioned

Tabel target:

```ts
curriculums
- id
- name
- academicYear
- status
- createdAt
- updatedAt

curriculumSubjects
- id
- curriculumId
- subjectId
- grade
- creditHours
- kkm
- sortOrder
```

Alasan:

- aturan mapel dan KKM bisa berubah antar tahun;
- rapor lama tetap pakai aturan lama.

### 5.3 Nilai dengan constraint bisnis

Perkuat `grades` dengan unique constraint:

```text
studentId + subjectId + classId + academicYear + semester
```

Jika nanti nilai punya banyak komponen, tambah:

```ts
gradeComponents
- id
- gradeId
- componentType // daily, homework, midterm, final, practice, project
- score
- weight
- notes
- createdAt
- updatedAt
```

### 5.4 Snapshot rapor final

Tabel baru: `report_snapshots`

```ts
reportSnapshots
- id
- studentId
- classId
- academicYear
- semester
- reportType // academic, tahfidz, combined
- status // draft, published, revised, archived
- finalPayloadJson
- pdfPath
- publishedBy
- publishedAt
- lockedAt
- revisionOf
- revisionReason
- createdAt
- updatedAt
```

Aturan:

1. Setelah published/locked, data tidak diedit langsung.
2. Revisi membuat snapshot baru dengan `revisionOf`.
3. Cetak ulang rapor mengambil snapshot, bukan kalkulasi live.

---

## 6. Refactor Tahfidz & Halaqah

### 6.1 Standarisasi tahfidz ledger

Tetapkan canonical source:

- `tahfidz_deposits` = ledger setoran/progress harian;
- `tahfidz_exams` = ledger ujian;
- `quran_memorizations` = summary/cache atau deprecated setelah migrasi.

Rekomendasi:

- jangan punya dua sumber progress hafalan yang sama-sama dianggap resmi;
- buat materialized summary bila butuh dashboard cepat.

### 6.2 Versioned targets

Perkuat `tahfidz_targets`:

```ts
tahfidzTargetVersions
- id
- targetId
- academicYear
- semester
- targetPages
- targetJuz
- effectiveFrom
- effectiveTo
- isActive
```

### 6.3 Halaqah historikal

Perkuat `halaqah_members`:

```ts
halaqahMembers
+ academicYear
+ joinedAt
+ leftAt
+ isCurrent
+ reason
```

Perkuat `halaqah_mentors`:

```ts
halaqahMentors
+ assignedAt
+ endedAt
+ isCurrent
+ reason
```

---

## 7. Refactor Guru, Divisi, dan Salary

### 7.1 Histori status guru

Tabel baru: `teacher_status_history`

```ts
teacherStatusHistory
- id
- teacherId
- status // active, inactive, retired, resigned
- effectiveFrom
- effectiveTo
- isCurrent
- reason
- createdBy
- createdAt
- updatedAt
```

### 7.2 Histori divisi dan jabatan

Tabel baru:

```ts
teacherDivisionHistory
- id
- teacherId
- divisionId
- role
- effectiveFrom
- effectiveTo
- isCurrent
- createdBy
- createdAt
- updatedAt

teacherPositionHistory
- id
- teacherId
- position
- effectiveFrom
- effectiveTo
- isCurrent
- createdBy
- createdAt
- updatedAt
```

### 7.3 Salary versioning dan payroll snapshot

Tabel target:

```ts
salarySettingVersions
- id
- name
- effectiveFrom
- effectiveTo
- settingsJson
- createdBy
- createdAt

teacherSalaryHistory
- id
- teacherId
- salaryGradeId
- positionAllowanceId
- effectiveFrom
- effectiveTo
- isCurrent
- createdBy
- createdAt

payrollSnapshots
- id
- teacherId
- periodMonth
- periodYear
- finalPayloadJson
- totalAmount
- status
- publishedBy
- publishedAt
- revisionOf
- createdAt
```

---

## 8. Refactor Klinik & Obat

### 8.1 Canonical patient

Putuskan `clinic_patients.id` sebagai canonical patient reference.

Langkah migrasi:

1. semua siswa/guru yang pernah punya data klinik dibuatkan/ditautkan ke `clinic_patients`;
2. backfill `clinicPatientId` pada `health_examinations` dan `inpatients`;
3. query baru hanya memakai `clinicPatientId`;
4. `patientType/patientId` tetap sementara sebagai legacy read-only;
5. setelah valid, field legacy bisa deprecated.

### 8.2 Stock ledger obat

Tabel baru: `medicine_stock_movements`

```ts
medicineStockMovements
- id
- medicineId
- pharmacyId
- type // initial, purchase, usage, adjustment, return, expired, transfer
- quantityIn
- quantityOut
- balanceAfter
- referenceType
- referenceId
- batchNumber
- expiryDate
- notes
- createdBy
- createdAt
```

Aturan:

- `medicines.stock` menjadi cache dari ledger;
- semua perubahan stok wajib lewat movement.

---

## 9. Refactor Absensi dan Izin

### 9.1 Absensi santri

Tambahkan field ke `student_attendances`:

```ts
+ classId
+ academicYear
+ semester
+ session // morning, class, halaqah, night, etc. optional
+ source // manual, import, device
+ updatedAt
```

Constraint target:

```text
studentId + date + session
```

atau jika absensi hanya harian:

```text
studentId + date
```

### 9.2 Absensi guru

Masalah saat ini: `divisionId` disimpan sebagai string comma-separated.

Opsi refactor:

1. normalisasi ke tabel `teacher_attendance_divisions`; atau
2. simpan snapshot division JSON terstruktur untuk histori.

Rekomendasi: gunakan tabel relasi bila laporan divisi penting.

### 9.3 Izin guru/santri status history

Tambahkan status history untuk approval:

```ts
approvalStatusHistory
- id
- entityType // permission_request, student_leave
- entityId
- fromStatus
- toStatus
- actorUserId
- reason
- createdAt
```

---

## 10. Refactor RBAC, Settings, dan Governance

### 10.1 Permission audit

Tambahkan pada `role_permissions` dan `user_permissions`:

- `createdBy`
- `updatedBy`
- audit log before/after

Jika butuh histori aktif periode:

- `effectiveFrom`
- `effectiveTo`
- `isCurrent`

### 10.2 Settings history

Tabel baru: `settings_history`

```ts
settingsHistory
- id
- key
- oldValue
- newValue
- changedBy
- reason
- createdAt
```

Untuk setting kritis, perubahan harus tersimpan di audit log.

### 10.3 Locking policy

Tabel baru: `period_locks`

```ts
periodLocks
- id
- module // academic, tahfidz, attendance, salary
- academicYear
- semester
- periodMonth
- periodYear
- status // open, locked, archived
- lockedBy
- lockedAt
- reason
```

Aturan:

- data periode locked tidak bisa diedit biasa;
- koreksi harus lewat flow revisi/correction.

---

## 11. Roadmap Eksekusi Bertahap

### Fase 0 — Persiapan

- Simpan dokumen audit dan blueprint.
- Review bersama Master Ibnu.
- Tentukan modul pertama yang dieksekusi.
- Pastikan backup database sebelum migrasi.

Output:

- audit schema lengkap;
- matriks histori;
- blueprint refactor;
- daftar prioritas migration.

### Fase 1 — Non-breaking foundation

Tambahkan tabel tanpa menghapus field lama:

1. `audit_logs`
2. `academic_periods`
3. `student_status_history`
4. `student_room_history`
5. perluasan `student_classes`
6. `report_snapshots`

Output:

- migrasi additive;
- tidak merusak UI lama;
- field lama masih berjalan.

### Fase 2 — Backfill data existing

Script backfill:

1. dari `students.status` ke `student_status_history`;
2. dari `students.roomId` ke `student_room_history`;
3. dari `students.classId` ke `student_classes` jika belum ada;
4. dari reports/tahfidz ke snapshot awal jika perlu.

Output:

- data lama punya histori awal;
- quality report before/after.

### Fase 3 — Dual-write sementara

Saat user mengubah:

- kelas siswa;
- kamar siswa;
- status siswa;
- halaqah;
- guru/divisi;

maka backend menulis ke:

1. field lama sebagai cache;
2. tabel histori sebagai source-of-truth.

Output:

- aplikasi tetap kompatibel;
- histori mulai hidup.

### Fase 4 — Switch read path

Ubah query laporan/detail agar membaca dari tabel histori:

- detail santri current class dari `student_classes isCurrent`;
- current room dari `student_room_history isCurrent`;
- status dari `student_status_history isCurrent`;
- rekap tahun lalu pakai `effectiveFrom/effectiveTo`.

Output:

- source-of-truth baru aktif;
- field lama menjadi cache.

### Fase 5 — Snapshot dan locking

Implementasi:

- lock semester/tahun ajaran;
- publish rapor ke `report_snapshots`;
- revisi lewat snapshot baru;
- audit log wajib untuk publish/revisi.

Output:

- rapor lama stabil;
- riwayat resmi tidak berubah diam-diam.

### Fase 6 — Modul lanjutan

Setelah core santri-akademik stabil:

1. halaqah/tahfidz versioning;
2. teacher division/salary history;
3. clinic patient canonical migration;
4. medicine stock ledger;
5. settings/RBAC audit.

---

## 12. Prioritas Implementasi yang Disarankan

Urutan paling aman:

1. `audit_logs`
2. `academic_periods`
3. `student_status_history`
4. upgrade `student_classes`
5. `student_room_history`
6. `student_guardian_history`
7. `report_snapshots`
8. `period_locks`
9. halaqah history improvements
10. teacher/division/salary history
11. clinic canonical patient migration
12. medicine stock ledger

Alasan urutan ini:

- dimulai dari pondasi umum;
- fokus ke santri sebagai pusat data;
- tidak langsung mengganggu modul klinik/salary yang lebih sensitif;
- memberi manfaat cepat untuk histori akademik dan rapor.

---

## 13. Acceptance Criteria

Refactor dianggap berhasil jika:

1. Bisa menjawab: “santri ini kelas/kamar/status apa pada tanggal X?”
2. Bisa mencetak ulang rapor semester lama dengan data yang sama seperti saat dipublish.
3. Bisa melihat siapa mengubah data nilai/status/kamar/kelas.
4. Tidak ada duplikasi nilai/absensi/rapor final untuk periode yang sama.
5. Perubahan kelas/kamar/status tidak menghapus histori lama.
6. Data aktif dan data arsip bisa dibedakan jelas.
7. Field legacy current bisa dibandingkan dengan histori baru dan konsisten.

---

## 14. Risiko Eksekusi dan Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Migrasi merusak data existing | Tinggi | backup DB, additive migration, dry-run script |
| UI lama masih baca field current | Sedang | dual-write dan field current sebagai cache |
| Histori backfill tidak akurat | Sedang | tandai `source = backfill`, pakai effectiveFrom default dari enrollment/createdAt |
| Query laporan berubah hasil | Tinggi | buat report diff sebelum switch read path |
| Audit log membesar | Sedang | index, retention policy, archive tahunan |
| Snapshot final terlalu besar | Sedang | simpan JSON + PDF path; kompres/arsip bila perlu |

---

## 15. Catatan Implementasi Teknis

- Gunakan migration additive dulu, jangan hapus kolom lama.
- Tambah index pada semua foreign key dan field tanggal/periode.
- Gunakan transaction saat menutup record lama dan membuat histori baru.
- Untuk MySQL, enforce “satu current record” bisa lewat logic aplikasi + unique composite yang disesuaikan.
- Semua route update data penting harus memanggil audit helper.
- Jangan langsung melakukan cleanup legacy sebelum ada data quality report.

---

## 16. Dokumen Pendukung

- Audit schema lengkap: `00-foundation/audit-schema-lengkap-e_pesantren.md`
- Matriks histori per modul: `00-foundation/matriks-histori-per-modul.md`
- Roadmap kerja audit/fitur: `00-foundation/todo-e_pesantren-priority-roadmap.md`

---

## 17. Kesimpulan

Refactor jangka panjang `e_pesantren` harus dimulai dari pemisahan identity, histori, transaksi, dan snapshot final.

Fokus pertama bukan menambah fitur baru sebanyak-banyaknya, tapi memastikan data inti tidak hilang konteksnya setelah bertahun-tahun.

Jika blueprint ini dieksekusi bertahap, `e_pesantren` bisa berkembang dari aplikasi operasional menjadi sistem data pesantren yang kuat, bisa diaudit, dan layak dipakai sebagai arsip resmi 5–10 tahun ke depan.
