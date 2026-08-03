# Matriks Histori Per Modul — e_pesantren

Tanggal: 2026-08-03  
Scope: schema backend `backend/src/db/schema/*.ts`  
Tujuan: memetakan modul mana yang sudah historikal, mana yang masih snapshot/current-only, dan apa refactor minimal agar siap pendataan 5–10 tahun.

---

## Skala Penilaian

| Level | Makna |
|---|---|
| Kuat | Sudah transaksional/periode, punya tanggal/tahun ajaran, relatif aman untuk histori |
| Sedang | Ada sebagian field historikal, tapi belum lengkap/masih ambigu |
| Lemah | Masih snapshot/current-only, histori sulit direkonstruksi |
| Kritis | Berpotensi merusak source-of-truth jangka panjang bila tidak dibenahi |

---

## Matriks Ringkas

| Modul | Tabel utama | Status histori | Risiko utama | Refactor prioritas |
|---|---|---|---|---|
| Akun & User | `users` | Lemah | role/status/profile berubah tanpa histori | `user_status_history`, `user_role_history`, audit log |
| Santri | `students`, `student_parents` | Kritis | identitas bercampur `classId`, `roomId`, `status` current | `student_status_history`, `student_guardian_history`; jadikan `classId/roomId/status` cache |
| Orang tua/wali | `parents`, `student_parents` | Lemah | relasi wali berubah tidak terlacak periodenya | tambah `relationship`, `effectiveFrom`, `effectiveTo`, `isPrimary` historikal |
| Guru/Pegawai | `teachers` | Kritis | divisi, jabatan, salary, status current-only | `teacher_status_history`, `teacher_position_history`, `teacher_salary_history` |
| Divisi | `divisions`, `teacher_divisions` | Lemah | rotasi divisi guru tidak punya periode | `teacher_division_history` dengan effective period |
| Akademik kelas | `classes`, `student_classes` | Sedang | `student_classes` belum semester/effective date; `students.classId` masih snapshot | perkuat `student_classes` jadi enrollment history resmi |
| Wali kelas | `class_homeroom_teachers` | Lemah | assignment wali kelas tidak jelas periode | tambah `academicYear`, `semester`, `effectiveFrom`, `effectiveTo` |
| Mapel/kurikulum | `subjects`, `report_card_predicates` | Lemah | perubahan kurikulum/predikat tidak ter-versioning | `curriculums`, `curriculum_subjects`, versioned predicates |
| Jadwal | `schedules` | Sedang | sudah ada tahun/semester, tapi belum valid period dan conflict constraint | tambah `effectiveFrom/To`, unique slot, lock semester |
| Nilai | `grades` | Sedang | rawan duplikasi nilai; belum ada assessment component table | unique constraint + `grade_components` bila butuh detail |
| Rapor akademik | `reports`, `homeroom_notes` | Sedang | snapshot final belum immutable/komplet | `report_snapshots`, `publishedBy`, `lockedAt`, `finalPayload` |
| Absensi santri | `student_attendances` | Sedang | tidak ada class/session/year; rawan duplikasi harian | tambah `classId`, `academicYear`, `semester`, `session`, unique |
| Absensi guru | `teacher_attendances` | Sedang | `divisionId` comma-separated; snapshot divisi tidak valid historis | relasi attendance-division normal / simpan division snapshot JSON terstruktur |
| Izin guru | `permission_requests` | Sedang-Kuat | ada approval parsial; histori status approval belum detail | `permission_status_history`, audit log |
| Izin santri | `student_leaves`, `student_leave_items` | Sedang-Kuat | batch bagus, approval/status perlu dipastikan | tambah status approval, approver, status history |
| Tahfidz setoran | `tahfidz_deposits` | Kuat | perlu constraint dan indexing untuk reporting besar | index student/date/type, teacher/date |
| Tahfidz ujian | `tahfidz_exams` | Kuat | semester enum campur `1/2/ganjil/genap` | standardisasi semester dan unique attempt policy |
| Tahfidz target | `tahfidz_targets` | Lemah | target berubah tidak punya periode | `tahfidz_target_versions` atau effective period |
| Rapor tahfidz | `tahfidz_report_cards` | Sedang | snapshot masih minim | simpan final snapshot/detail JSON + lock/publisher |
| Quran memorization | `quran_memorizations` | Sedang | overlap dengan tahfidz deposits | putuskan canonical: deposit sebagai ledger, quran_memorizations sebagai summary/cache |
| Halaqah | `halaqah_groups`, `halaqah_members`, `halaqah_mentors` | Sedang | ada joined/assigned, belum `leftAt/endedAt` | tambah `leftAt`, `endedAt`, effective period, histori mentor |
| Kamar/asrama | `rooms`, `room_supervisors`, `students.roomId` | Kritis | histori pindah kamar santri tidak ada | `student_room_history`, perkuat supervisor history |
| Klinik pasien | `clinic_patients` | Sedang | sinkron dengan students/teachers belum tegas | canonical `clinicPatientId`, mapping source entity |
| Klinik pemeriksaan | `health_examinations` | Kuat | legacy `patientType/patientId` vs `clinicPatientId` | migrasi ke canonical patient; deprecate legacy |
| Rawat inap | `inpatients` | Kuat | legacy reference juga masih ada | canonical patient + bed/room history bila detail perlu |
| Obat/apotik | `medicines`, `medicine_usages` | Sedang | stok current tanpa ledger stok lengkap | `medicine_stock_movements`, batch/expiry ledger |
| Reward/punishment | `rewards_punishments`, `student_warnings` | Kuat | rules tidak versioned | snapshot rule name/points atau versioned point rules |
| Tabungan | `savings` | Kuat | user-based, bukan student-based eksplisit; balance harus kalkulasi | ledger immutable, link student/guardian bila perlu |
| Salary | `salary_*`, `teachers.salary*` | Kritis | setting/golongan berubah tanpa periode | versioned salary settings + teacher salary history + payroll snapshots |
| RBAC | `role_permissions`, `user_permissions` | Lemah | permission berubah tanpa histori | permission audit, `grantedBy`, effective period |
| Chat | `chat.ts` tables | Kuat | cukup historikal; soft delete/edit ada | policy retensi/backup/lampiran |
| Notifikasi | `notifications`, `push_subscriptions` | Sedang | notifikasi bukan audit; subscription current-only | tidak kritis; tambah retention policy |
| Mading/info board | `information_board` | Lemah | tidak ada periode publish | tambah `title`, `startsAt`, `endsAt`, `status`, `createdBy` |
| Settings | `settings` | Lemah | setting kritis overwrite tanpa histori | `settings_history` atau audit log wajib |

---

## Modul Prioritas Refactor

### Prioritas 1 — Source-of-truth santri

Harus dibenahi dulu karena santri menjadi pusat hampir semua modul.

Tabel target:

- `student_status_history`
- `student_class_enrollments` atau perkuat `student_classes`
- `student_room_history`
- `student_guardian_history`
- `student_halaqah_history` atau perkuat `halaqah_members`

Field minimal standar:

- `studentId`
- `effectiveFrom`
- `effectiveTo`
- `isCurrent`
- `reason`
- `createdBy`
- `createdAt`
- `updatedAt`

### Prioritas 2 — Akademik & rapor final

Targetnya rapor semester/tahun lama tetap bisa dicetak sama persis walau data sumber berubah.

Perlu:

- unique constraint nilai
- lock semester/tahun ajaran
- immutable `report_snapshots`
- `publishedBy`, `publishedAt`, `lockedAt`
- policy revisi rapor: correction entry, bukan overwrite diam-diam

### Prioritas 3 — Audit log global

Audit log wajib untuk semua perubahan data penting.

Tabel target:

- `audit_logs`

Field minimal:

- `id`
- `actorUserId`
- `entityType`
- `entityId`
- `action`
- `beforeJson`
- `afterJson`
- `reason`
- `requestId`
- `ipAddress`
- `userAgent`
- `createdAt`

### Prioritas 4 — Kamar/asrama, halaqah, guru/divisi/salary

Ini penting untuk pesantren karena perubahan asrama, pembimbing, halaqah, dan jabatan biasanya sering terjadi selama bertahun-tahun.

Perlu:

- `student_room_history`
- `room_supervisor_history`
- `teacher_division_history`
- `teacher_position_history`
- `teacher_salary_history`
- versioned salary settings

### Prioritas 5 — Klinik dan stok obat

Klinik sudah cukup baik, tapi perlu finalisasi canonical model.

Perlu:

- migrasi penuh ke `clinicPatientId`
- `medicine_stock_movements`
- batch/expiry tracking jika stok obat mau serius

---

## Pola Standar Tabel Histori

Gunakan pola ini untuk semua assignment yang berubah dari waktu ke waktu:

```sql
id
entity_id
related_entity_id
academic_year nullable
semester nullable
effective_from not null
effective_to nullable
is_current boolean default true
status/reason nullable
created_by nullable
created_at
updated_at
```

Aturan:

1. Satu entity hanya boleh punya satu record `is_current = true` untuk kategori yang sama.
2. Perubahan tidak overwrite record lama; tutup record lama dengan `effective_to`, lalu buat record baru.
3. Kalau ada koreksi data historis, wajib ada audit log dan reason.
4. Untuk laporan resmi, pakai snapshot final, bukan kalkulasi live dari data berubah.

---

## Rekomendasi Implementasi Bertahap

### Fase 1 — Dokumentasi dan migrasi non-breaking

- Tambah tabel histori baru tanpa menghapus field lama.
- Backfill dari field current.
- Tambah query pembanding: current lama vs histori baru.

### Fase 2 — Dual read/write sementara

- Saat update kelas/kamar/status, tulis ke field lama dan tabel histori.
- Mulai ubah report/query penting membaca histori baru.

### Fase 3 — Canonical switch

- Histori baru jadi sumber resmi.
- Field lama menjadi cache/display only.
- Tambah data quality check rutin.

### Fase 4 — Lock dan governance

- Lock semester/tahun ajaran.
- Rapor final immutable.
- Audit log wajib.
- Archive/backup tahunan.

---

## Kesimpulan

Modul yang paling siap historikal saat ini: tahfidz setoran/ujian, klinik pemeriksaan/rawat inap, chat, reward/punishment, tabungan.

Modul yang paling perlu refactor: santri master, kamar/asrama, guru/pegawai/divisi/salary, RBAC/settings, dan snapshot rapor final.
