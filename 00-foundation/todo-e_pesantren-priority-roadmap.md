# TODO e_pesantren — Priority Roadmap

Dokumen ini jadi checklist kerja resmi untuk audit, perbaikan, dan penyelesaian project `e_pesantren`.

Prinsip pakai:
- Kerjakan dari prioritas paling atas dulu.
- Centang item yang sudah selesai.
- Tambah catatan singkat di bawah modul jika ada temuan penting.
- Tetap kerja lokal dulu, review dulu, baru push kalau sudah ada izin Master Ibnu.

---

## PRIORITAS 1 — STABILISASI OPERASIONAL
Target: aplikasi stabil dijalankan, mudah dipelihara, dan tidak gagal di level dasar.

### 1.1 Backend runtime & service
- [ ] Dokumentasikan SOP backend
  - [ ] cara start manual
  - [ ] cara stop
  - [ ] cara restart
  - [ ] cara cek log
  - [ ] cara cek health endpoint
- [ ] Verifikasi service backend setelah reboot / relogin / WSL restart
  - [ ] reboot Windows
  - [ ] login Windows ulang
  - [ ] `wsl --shutdown` lalu start lagi
- [ ] Rapikan lokasi/format env backend
- [ ] Pastikan dependency Bun terdokumentasi jelas di README
- [ ] Cek apakah ada potensi port conflict selain 3000

### 1.2 Frontend API connection
- [ ] Audit semua referensi `localhost:3000`
- [ ] Tetapkan pola final `VITE_API_BASE_URL`
- [ ] Rapikan fallback dev vs LAN/mobile
- [ ] Test login PC + HP setelah cleanup config
- [ ] Siapkan contoh env frontend bila perlu

### 1.3 Push notification / VAPID
- [ ] Generate VAPID public/private key
- [ ] Isi env backend
- [ ] Verifikasi endpoint public key
- [ ] Test subscribe dari browser
- [ ] Test kirim notifikasi sederhana
- [ ] Audit fallback bila VAPID belum aktif

---

## PRIORITAS 2 — FITUR YANG JELAS BELUM SIAP
Target: menutup gap yang eksplisit terlihat belum selesai dari kode/UI.

### 2.1 Akademik — ReportCardPrint
- [ ] Audit `frontend/src/views/apps/academic/ReportCardPrint.vue`
- [ ] Cek sumber data rapor
  - [ ] nilai
  - [ ] absensi
  - [ ] catatan wali kelas
  - [ ] identitas siswa
- [ ] Selesaikan TODO attendance otomatis
- [ ] Hapus/ubah alert “halaman rapor belum siap”
- [ ] Test cetak/export PDF rapor
- [ ] Test role admin/guru/wali kelas bila relevan

### 2.2 Tahfidz — Reports
- [ ] Audit `frontend/src/views/apps/tahfidz/TahfidzReports.vue`
- [ ] Petakan data laporan tahfidz yang wajib tampil
  - [ ] progress hafalan
  - [ ] ujian
  - [ ] target
  - [ ] rekap per santri
- [ ] Sambungkan endpoint backend bila ada gap
- [ ] Hapus alert “halaman rapor belum siap”
- [ ] Test laporan per siswa / per halaqah

### 2.3 Tahfidz — Mading Halaqah
- [ ] Audit `frontend/src/views/apps/tahfidz/MadingHalaqah.vue`
- [ ] Tetapkan scope modul
  - [ ] view saja
  - [ ] CRUD konten
  - [ ] per halaqah
- [ ] Cek kecukupan route backend
- [ ] Hapus alert “halaman mading belum siap”
- [ ] Test create/edit/view bila memang interaktif

### 2.4 Salary grades safety
- [ ] Audit `backend/src/routes/salary-grades.ts`
- [ ] Tambahkan validasi agar grade yang masih dipakai tidak bisa dihapus
- [ ] Tambahkan pesan error yang jelas
- [ ] Test hapus grade kosong vs grade terpakai

---

## PRIORITAS 3 — AUDIT MODUL INTI BISNIS
Target: memastikan modul inti benar-benar usable, bukan hanya tersedia di UI/API.

### 3.1 Auth & User Session
- [ ] Audit login/logout flow
- [ ] Audit token storage
  - [ ] localStorage/sessionStorage
  - [ ] expiry behavior
- [ ] Audit redirect setelah login
  - [ ] desktop
  - [ ] mobile
  - [ ] parent/student
- [ ] Audit route guard
- [ ] Test unauthorized access
- [ ] Test expired token behavior

### 3.2 Role & Permission
- [ ] Audit `rolesApi.getMyPermissions()`
- [ ] Audit mapping mobile route ↔ desktop permission path
- [ ] Cek mismatch izin antar route
- [ ] Test role minimal
  - [ ] admin
  - [ ] teacher
  - [ ] staff
  - [ ] parent
  - [ ] student
  - [ ] clinic
- [ ] Buat matrix role vs menu

### 3.3 Data Santri
- [ ] Audit list santri
- [ ] Audit detail profil santri
- [ ] Audit create/update/delete
- [ ] Audit relasi data
  - [ ] orang tua
  - [ ] akademik
  - [ ] tahfidz
  - [ ] absensi
  - [ ] izin pulang
- [ ] Test search/filter/pagination
- [ ] Cek validasi form dan error message

### 3.4 Data Guru / Pegawai
- [ ] Audit list guru
- [ ] Audit detail/profil
- [ ] Audit integrasi ke absensi, jadwal, salary, dan divisi
- [ ] Test CRUD dan filter
- [ ] Cek data orphan/tidak sinkron

### 3.5 Orang Tua / Parent Dashboard
- [ ] Audit parent login flow
- [ ] Audit `ParentDashboard.vue`
- [ ] Cek data yang tampil
  - [ ] identitas anak
  - [ ] rapor
  - [ ] tahfidz report
  - [ ] notifikasi
- [ ] Test pembatasan akses parent ke anak yang benar saja
- [ ] Test route parent dashboard vs user biasa

### 3.6 Absensi Santri
- [ ] Audit halaman absensi santri
- [ ] Audit route backend attendance
- [ ] Cek input manual vs rekap
- [ ] Test create/update/delete absensi
- [ ] Audit laporan/rekap absensi
- [ ] Cek integrasi ke rapor

### 3.7 Absensi Guru
- [ ] Audit `TeacherAttendance.vue`
- [ ] Audit permission lokasi/browser
- [ ] Audit setting radius/lokasi
- [ ] Audit pesan error lokasi belum dikonfigurasi
- [ ] Test clock in / clock out
- [ ] Test role selain guru
- [ ] Cek fallback bila GPS/browser bermasalah

### 3.8 Perizinan / Approval
- [ ] Audit `PermissionList.vue`
- [ ] Audit `PermissionApproval.vue`
- [ ] Test flow pengajuan → approval → status update → notifikasi
- [ ] Audit lampiran/file bila ada
- [ ] Audit histori approval

### 3.9 Student Leaves / Izin Pulang
- [ ] Audit form input izin pulang
- [ ] Audit list & status
- [ ] Cek relasi dengan data siswa
- [ ] Test approval bila ada
- [ ] Test export/rekap bila tersedia

### 3.10 Rewards & Punishments
- [ ] Audit rules settings
- [ ] Audit point entry
- [ ] Audit report
- [ ] Audit warning letters
- [ ] Test full flow end-to-end

---

## PRIORITAS 4 — AUDIT MODUL OPERASIONAL PENDUKUNG

### 4.1 Klinik
- [ ] Audit Dashboard
- [ ] Audit Patients
- [ ] Audit Examinations
- [ ] Audit Medicines
- [ ] Audit Inpatients
- [ ] Audit Rooms
- [ ] Audit Pharmacies
- [ ] Audit Reports

### 4.2 Akademik inti
- [ ] Audit Classes
- [ ] Audit Subjects
- [ ] Audit Schedules
- [ ] Audit Grades
- [ ] Audit Reports
- [ ] Audit Homeroom Notes
- [ ] Audit Report Card Print
- [ ] Audit Academic Settings

### 4.3 Tahfidz
- [ ] Audit Dashboard
- [ ] Audit Halaqah
- [ ] Audit Tahfidz Input
- [ ] Audit Tahfidz Exams
- [ ] Audit Tahfidz Reports
- [ ] Audit Tahfidz Settings
- [ ] Audit Mading Halaqah

### 4.4 Rooms / Asrama
- [ ] Audit data kamar
- [ ] Audit penempatan santri
- [ ] Audit kapasitas kamar
- [ ] Audit relasi ke santri / rawat inap / klinik
- [ ] Test CRUD

### 4.5 Divisions
- [ ] Audit data divisi
- [ ] Audit relasi ke guru/staff
- [ ] Test CRUD
- [ ] Cek pagination/filter

### 4.6 Salary / Payroll
- [ ] Audit salary settings
- [ ] Audit salary grading
- [ ] Audit salary report
- [ ] Audit komponen gaji
- [ ] Audit relasi guru ↔ grade ↔ report
- [ ] Test hitung/report dasar

### 4.7 Savings / Tabungan
- [ ] Audit rekening
- [ ] Audit input setoran
- [ ] Audit histori transaksi
- [ ] Audit status rekening aktif/nonaktif
- [ ] Audit laporan tabungan
- [ ] Test alur admin + user

### 4.8 Notifications
- [ ] Audit halaman notifications
- [ ] Audit unread count
- [ ] Audit sumber notifikasi
  - [ ] system
  - [ ] chat
  - [ ] approval
- [ ] Test mark read
- [ ] Test integrasi push notification setelah VAPID aktif

### 4.9 Chat / WebSocket
- [ ] Audit koneksi websocket
- [ ] Audit auth websocket
- [ ] Audit list conversation
- [ ] Audit send/receive message
- [ ] Audit attachment upload
- [ ] Audit read receipt/notifikasi
- [ ] Test multi-user minimal 2 akun
- [ ] Cek fallback saat websocket putus

### 4.10 Analytics
- [ ] Audit data source analytics
- [ ] Audit Overview
- [ ] Audit Reports
- [ ] Cek apakah real atau placeholder
- [ ] Test filter dan akurasi data

### 4.11 Information Board
- [ ] Audit settings papan informasi
- [ ] Audit upload media
- [ ] Audit publish/update/hapus konten
- [ ] Test tampilan hasil di frontend yang relevan

### 4.12 PDF / Export / Uploads
- [ ] Audit endpoint PDF
- [ ] Audit Puppeteer/Chromium dependency
- [ ] Audit upload file/image
- [ ] Test export rapor/laporan/surat
- [ ] Pastikan path file aman dan tidak rusak

---

## PRIORITAS 5 — KUALITAS KODE & PERFORMA

### 5.1 Frontend bundle optimization
- [ ] Audit chunk besar > 500kB
- [ ] Pisahkan module berat
  - [ ] Chat
  - [ ] SalaryReport
  - [ ] export libs
  - [ ] analytics/report pages
- [ ] Tambahkan manual chunk bila perlu
- [ ] Rapikan import dinamis vs statis
- [ ] Build ulang dan bandingkan hasil

### 5.2 Code quality cleanup
- [ ] Scan TODO/FIXME seluruh repo lagi setelah audit
- [ ] Hapus placeholder/template yang tidak dipakai
- [ ] Rapikan naming file yang membingungkan
- [ ] Cek duplicate logic mobile vs desktop routes
- [ ] Audit error handling frontend
- [ ] Audit response shape backend

### 5.3 Browser support & dependency hygiene
- [ ] Update browserslist db
- [ ] Update baseline-browser-mapping
- [ ] Audit dependency berat/tidak terpakai
- [ ] Cek package-lock / bun.lock consistency
- [ ] Cek sinkronisasi Dockerfile/README dengan runtime nyata

---

## PRIORITAS 6 — DOKUMENTASI PROJECT

### 6.1 README utama
- [ ] Update README root sesuai kondisi nyata project
- [ ] Tambahkan requirement Bun + MySQL
- [ ] Tambahkan cara run backend + frontend
- [ ] Tambahkan env penting
- [ ] Tambahkan info autostart
- [ ] Tambahkan known issues

### 6.2 README frontend
- [ ] Ganti README template Vite
- [ ] Isi dokumentasi frontend e_pesantren yang benar

### 6.3 README backend
- [ ] Tambahkan health check
- [ ] Tambahkan auth flow
- [ ] Tambahkan websocket notes
- [ ] Tambahkan VAPID/push setup
- [ ] Tambahkan export/PDF dependency notes

### 6.4 Modul status board
- [ ] Buat/update status modul untuk audit berjalan
- [ ] Tandai status per modul
  - [ ] belum diaudit
  - [ ] sedang diaudit
  - [ ] usable
  - [ ] bug found
  - [ ] ready for review

---

## PRIORITAS 7 — GIT & BATCH REVIEW

### 7.1 Perubahan lokal yang belum dibereskan
- [ ] Review perubahan lokal aktif
  - [ ] `frontend/src/Login.vue`
  - [ ] `frontend/src/router/index.js`
  - [ ] `frontend/src/services/api.js`
- [ ] Test ulang login setelah cleanup
- [ ] Commit lokal dengan pesan yang jelas

### 7.2 Review batch terstruktur
- [ ] Batch A — stabilisasi operasional
- [ ] Batch B — audit auth/permission
- [ ] Batch C — audit akademik
- [ ] Batch D — audit tahfidz
- [ ] Batch E — audit klinik
- [ ] Batch F — performa & dokumentasi
- [ ] Untuk tiap batch, siapkan:
  - [ ] ringkasan perubahan
  - [ ] file terdampak
  - [ ] test evidence
  - [ ] blocker
  - [ ] status siap review / belum

---

## URUTAN EKSEKUSI YANG DIREKOMENDASIKAN

### Fase 1 — batch terdekat
- [ ] Rapikan README + runbook operasional
- [ ] Bereskan VAPID/push setup
- [ ] Audit & selesaikan ReportCardPrint
- [ ] Audit & selesaikan TahfidzReports
- [ ] Audit & selesaikan MadingHalaqah
- [ ] Tambahkan guard delete di salary-grades
- [ ] Review + commit perubahan lokal yang menggantung

### Fase 2 — audit core system
- [ ] Audit auth + route guard + permission matrix
- [ ] Audit parent dashboard
- [ ] Audit attendance santri + guru
- [ ] Audit permission approval + student leaves
- [ ] Audit chat + notifications

### Fase 3 — audit domain besar
- [ ] Audit akademik penuh
- [ ] Audit tahfidz penuh
- [ ] Audit klinik penuh
- [ ] Audit salary/savings/divisions/rooms
- [ ] Audit analytics + information board + export/pdf

### Fase 4 — polishing
- [ ] Optimasi bundle frontend
- [ ] Rapikan TODO/FIXME
- [ ] Perbarui dokumentasi final
- [ ] Siapkan review report untuk Master Ibnu

---

## CATATAN
- Status progress terakhir yang dipakai sebagai dasar roadmap ini: sekitar 70% pengembangan fitur umum, dan sekitar 50–60% kematangan operasional/production-readiness.
- Problem backend/login/autostart pada 2026-08-03 sudah selesai dan diverifikasi.
- Referensi catatan kerja harian: `memory/2026-08-03.md`
