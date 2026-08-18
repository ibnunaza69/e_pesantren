# Blueprint Penerapan Model Jangka Panjang >2 Tahun Ajaran — e_pesantren

Tanggal: 2026-08-10  
Scope: akademik, tahfidz, klinik, dan histori santri untuk pemakaian lebih dari 2 tahun ajaran.  
Status: pegangan implementasi bertahap setelah dummy data batch 3.

---

## 1. Tujuan

Aplikasi `e_pesantren` harus bisa dipakai bukan hanya untuk data tahun berjalan, tetapi juga untuk:

1. menyimpan histori santri lintas tahun ajaran;
2. melihat santri pernah berada di kelas/kamar/halaqah mana pada periode tertentu;
3. menyimpan nilai, rapor, setoran tahfidz, ujian, dan pemeriksaan klinik sebagai data historikal;
4. mencetak ulang dokumen lama tanpa hasil berubah karena data current berubah;
5. mengunci/freeze semester yang sudah final;
6. menjaga data tetap bisa diaudit selama 5–10 tahun.

Prinsip utama:

> Master menyimpan identitas. Tabel histori menyimpan keadaan yang berubah. Tabel transaksi menyimpan kejadian harian. Snapshot final menyimpan dokumen resmi.

---

## 2. Model Data 4 Lapisan

### 2.1 Master / Identity

Data yang relatif permanen.

Contoh:
- `students`
- `teachers`
- `parents`
- `users`
- `subjects`
- `rooms`
- `clinic_patients`

Aturan:
- jangan jadikan field current sebagai satu-satunya sumber kebenaran historikal;
- `students.classId`, `students.roomId`, dan `students.status` boleh dipakai sebagai cache tampilan cepat, tapi histori resminya harus di tabel periode/history.

### 2.2 Assignment / History

Data yang berubah per waktu/periode.

Contoh existing dan target:
- `student_classes` → histori kelas/rombel santri;
- `student_room_history` → histori kamar/asrama;
- `student_status_history` → histori status aktif/lulus/pindah/drop;
- nanti: `halaqah_members` diperkuat dengan `leftAt/effectiveTo`;
- nanti: `teacher_division_history` untuk divisi/jabatan guru.

Aturan:
- record lama ditutup dengan `effectiveTo`;
- record baru dibuat dengan `effectiveFrom`;
- hanya satu record current aktif untuk satu konteks yang sama;
- setiap perubahan penting masuk `audit_logs`.

### 2.3 Transaction / Event

Kejadian harian atau per tanggal.

Contoh:
- `student_attendances`
- `teacher_attendances`
- `tahfidz_deposits`
- `tahfidz_exams`
- `health_examinations`
- `medicine_usages`
- `rewards_punishments`
- `student_leaves`

Aturan:
- transaksi tidak boleh di-overwrite tanpa audit;
- koreksi data penting dibuat sebagai revision/adjustment bila sudah masuk periode locked;
- transaksi wajib punya periode atau tanggal yang jelas agar bisa direkap lintas tahun.

### 2.4 Snapshot Final

Dokumen resmi yang harus stabil.

Contoh:
- `reports`
- `tahfidz_report_cards`
- target: `report_snapshots`

Aturan:
- setelah publish/lock, data tidak bergantung penuh pada query live;
- simpan payload final (`finalPayloadJson`) atau detail rows yang dipakai saat generate;
- jika ada revisi, buat revisi baru dan isi `revisionOf` + `revisionReason`.

---

## 3. Struktur Periode Akademik

Gunakan `academic_periods` sebagai registry resmi tahun ajaran + semester.

Contoh periode:

| academicYear | semester | status | startDate | endDate |
|---|---:|---|---|---|
| 2024/2025 | 2 | archived | 2025-01-01 | 2025-06-30 |
| 2025/2026 | 1 | locked | 2025-07-01 | 2025-12-31 |
| 2025/2026 | 2 | locked | 2026-01-01 | 2026-06-30 |
| 2026/2027 | 1 | active | 2026-07-01 | 2026-12-31 |
| 2026/2027 | 2 | draft | 2027-01-01 | 2027-06-30 |

Status periode:

- `draft`: disiapkan, belum dipakai aktif;
- `active`: input harian berjalan;
- `locked`: data final semester sudah dikunci;
- `archived`: periode lama, read-only kecuali admin melakukan revisi resmi.

Aturan operasional:
1. semua input nilai, absensi, jadwal, rapor, dan tahfidz harus mengacu ke tahun ajaran/semester;
2. ketika semester dikunci, route write untuk data final harus menolak perubahan biasa;
3. perubahan setelah lock harus lewat flow revisi + audit log.

---

## 4. Penerapan Akademik >2 Tahun Ajaran

### 4.1 Kelas dan riwayat kelas

Existing:
- `classes` sudah punya `academicYear`;
- `student_classes` sudah punya `academicYear`, `semester`, `effectiveFrom`, `effectiveTo`, `isCurrent`.

Target penggunaan:

- tahun berjalan:
  - `students.classId` boleh menunjuk kelas current;
  - `student_classes.isCurrent = true` untuk kelas saat ini.

- tahun lama:
  - data tetap berada di `student_classes`;
  - `isCurrent = false` atau status `promoted/graduated/transferred`;
  - jangan dihapus saat naik kelas.

Contoh query konsep:

```sql
SELECT * FROM student_classes
WHERE student_id = ?
  AND academic_year = '2025/2026'
  AND semester = 2;
```

### 4.2 Nilai dan rapor

Aturan:
- `grades` harus selalu punya `academicYear` dan `semester`;
- `reports` harus menjadi ringkasan final per semester;
- saat rapor dipublish, buat snapshot di `report_snapshots`.

Target constraint bisnis:
- satu nilai final per `studentId + subjectId + academicYear + semester`;
- satu rapor per `studentId + academicYear + semester + reportType`.

### 4.3 Jadwal

`schedules` sudah punya `academicYear`, `semester`, dan `isActive`.

Aturan:
- jadwal semester lama tidak dihapus;
- untuk semester baru buat schedule baru;
- jika perlu clone jadwal lama, clone sebagai record baru dengan periode baru.

---

## 5. Penerapan Tahfidz Jangka Panjang

### 5.1 Setoran harian

`tahfidz_deposits` adalah transaksi historikal.

Aturan:
- jangan overwrite setoran lama tanpa audit;
- `depositDate` menjadi anchor periode;
- target dan rekap dihitung berdasarkan rentang periode.

### 5.2 Ujian tahfidz

`tahfidz_exams` sudah punya:
- `academicYear`
- `semester`
- `examCategory`
- `finalScore`
- `verdict`

Aturan:
- hasil ujian semester lama tetap disimpan;
- jika ujian direvisi, gunakan audit log dan catatan revisi;
- exam type boleh dinamis melalui `tahfidz_exam_types`.

### 5.3 Rapor tahfidz

`tahfidz_report_cards` saat ini adalah snapshot awal.

Target:
- perkuat dengan `report_snapshots` bertipe `tahfidz`;
- simpan payload final: target, capaian, absensi, daftar ujian, catatan, dan result.

---

## 6. Penerapan Klinik Jangka Panjang

### 6.1 Canonical patient

Gunakan `clinic_patients` sebagai canonical patient.

Aturan:
- santri: `type = student`, `refId = students.id`;
- guru: `type = teacher`, `refId = teachers.id`;
- tamu/eksternal: `type = external`, `refId = null`;
- `patientType/patientId` legacy boleh tetap ada sementara, tapi query baru sebaiknya pakai `clinicPatientId`.

### 6.2 Pemeriksaan kesehatan

`health_examinations` adalah transaksi historikal.

Aturan:
- simpan tanggal, gejala, diagnosa, tindakan, vital sign, obat, dan follow-up;
- jangan hapus pemeriksaan lama kecuali benar-benar salah input dan diaudit;
- untuk laporan tahunan gunakan `examinationDate`.

### 6.3 Rawat inap dan obat

- `inpatients` menyimpan episode rawat inap;
- `medicine_usages` menyimpan penggunaan obat;
- stok obat di `medicines.stock` adalah current stock, tetapi untuk jangka panjang perlu stock ledger.

Rekomendasi lanjutan:
- tambah `medicine_stock_movements` untuk audit stok obat:
  - `medicineId`
  - `movementType` (`in`, `out`, `adjustment`, `return`)
  - `quantity`
  - `sourceType`
  - `sourceId`
  - `createdBy`
  - `createdAt`

---

## 7. Batch Dummy Data 3 sebagai Simulasi

Batch 3 sengaja mengisi simulasi multi-tahun:

- `2024/2025`
- `2025/2026`
- `2026/2027`

Tujuan:
1. UI bisa dites dengan data yang lebih hidup;
2. query histori kelas/nilai bisa diuji lintas tahun;
3. tahfidz punya setoran, ujian, dan report card;
4. klinik punya pasien, obat, pemeriksaan, rawat inap, dan penggunaan obat.

File seed:
- `backend/scripts/seed_dummy_data_batch3.ts`

---

## 8. Roadmap Implementasi Bertahap

### Tahap 1 — sudah mulai
- Tambah dummy data multi-tahun.
- Validasi bahwa model existing bisa memuat data lintas tahun.
- Dokumentasikan pola periode.

### Tahap 2 — fondasi periode
- Aktifkan/isi `academic_periods`.
- Buat helper `getActiveAcademicPeriod()`.
- Tambah guard: write data final menolak periode `locked/archived`.

### Tahap 3 — histori santri
- Pastikan semua naik kelas menulis ke `student_classes`, bukan hanya update `students.classId`.
- Mulai isi `student_status_history`.
- Mulai isi `student_room_history`.

### Tahap 4 — snapshot final
- Saat rapor akademik publish, tulis `report_snapshots`.
- Saat rapor tahfidz publish, tulis `report_snapshots` dengan `reportType = tahfidz`.
- Cetak ulang dokumen lama dari snapshot, bukan dari query live.

### Tahap 5 — audit log
- Tambah helper `writeAuditLog()`.
- Terapkan ke modul prioritas:
  - students
  - grades
  - reports
  - tahfidz report cards
  - health examinations
  - settings
  - permissions

### Tahap 6 — hardening constraint
- Tambah unique constraint bisnis.
- Tambah migration/backfill.
- Tambah test untuk kasus lintas tahun ajaran.

---

## 9. Rekomendasi Urutan Kerja Berikutnya

1. Buat endpoint/helper `academic-periods`.
2. Tambah seed/backfill periode 2024/2025 sampai 2026/2027.
3. Buat guard periode locked.
4. Buat snapshot rapor akademik dan tahfidz.
5. Buat audit log helper.
6. Refactor modul akademik pertama, karena ini pusat data jangka panjang.

---

## 10. Kesimpulan

Untuk penggunaan lebih dari 2 tahun ajaran, `e_pesantren` harus bergerak dari pola current-data ke pola periodized-data.

Model yang dipakai:

- master = identitas;
- history = kelas/kamar/status/halaqah/divisi;
- transaction = absensi/setoran/klinik/poin;
- snapshot = rapor/dokumen final;
- audit log = jejak perubahan resmi.

Dengan pola ini, data 2024/2025, 2025/2026, 2026/2027, dan tahun-tahun berikutnya bisa hidup berdampingan tanpa saling menimpa.
