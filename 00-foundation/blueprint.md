# Blueprint Kerja Jangka Panjang — e_pesantren

## Tujuan
Menjadikan `e_pesantren` sebagai project yang dikerjakan **lokal dulu**, aman untuk eksperimen, review internal, debugging, dan penambahan fitur **tanpa langsung menyentuh GitHub** sampai ada persetujuan dari Master Ibnu.

## Lokasi Project
- Repo lokal utama: `/home/abu-abdurrohman/.openclaw/workspace/e_pesantren`
- Folder fondasi workflow: `/home/abu-abdurrohman/.openclaw/workspace/e_pesantren/00-foundation`
- Remote GitHub saat ini: `origin = https://github.com/ibnunaza69/e_pesantren.git`

## Prinsip Kerja Utama
1. **Local-first** — semua perubahan dikerjakan dan diuji di lokal terlebih dulu.
2. **Branch terpisah** — jangan kerja di `main`; gunakan branch kerja/review.
3. **Commit lokal bertahap** — simpan progres dengan commit kecil/masuk akal agar mudah direview.
4. **Review sebelum push** — hasil fitur, bugfix, atau refactor harus bisa dilihat Master Ibnu dulu.
5. **No GitHub push tanpa persetujuan** — `git push`, publish branch, dan merge hanya dilakukan setelah ada instruksi eksplisit.
6. **Audit dulu sebelum perubahan besar** — cek status git, dependency, run state, dan error dasar sebelum mengerjakan task besar.

## Status Workflow Saat Ini
- Branch kerja aktif yang sudah dipakai untuk menyelamatkan perubahan lokal: `fitur-review-1`
- Commit backup lokal yang sudah ada: `de40d84` — `backup perubahan lokal awal`
- Kondisi ini berarti perubahan sudah aman di branch terpisah, namun belum boleh dianggap final sampai lolos review.

## SOP Kerja Harian untuk e_pesantren
### 1) Sebelum mulai kerja
- Masuk ke folder repo `e_pesantren`
- Cek branch aktif dan status perubahan
- Pastikan tidak ada rencana push ke GitHub tanpa persetujuan

### 2) Saat mengerjakan task
- Kerjakan fitur/bugfix/debug di branch kerja
- Simpan progres dengan commit lokal yang jelas
- Jika perlu eksperimen besar, buat branch baru dari branch review yang relevan

### 3) Saat selesai satu batch kerja
- Jalankan verifikasi minimal yang masuk akal:
  - app jalan atau tidak
  - build lolos atau tidak
  - error utama berkurang atau tidak
- Ringkas perubahan untuk review Master Ibnu:
  - file yang diubah
  - fitur yang ditambah
  - bug yang dibetulkan
  - hal yang masih pending

### 4) Setelah Master Ibnu setuju
- Baru boleh menyiapkan push branch ke GitHub
- Merge ke `main` tetap dilakukan belakangan, setelah review final

## Format Review yang Diinginkan
Setelah setiap batch kerja, laporkan:
- ringkasan singkat perubahan
- file/folder yang disentuh
- status test/build/run
- blocker jika ada
- apakah sudah siap direview atau masih draft

## Aturan Git untuk Project Ini
- Aman dilakukan tanpa izin tambahan:
  - `git status`
  - `git diff`
  - `git log`
  - `git checkout -b <branch>`
  - `git add`
  - `git commit`
- Tahan dulu sampai ada izin eksplisit:
  - `git push`
  - publish branch ke remote
  - merge ke `main`
  - rewrite history yang berisiko membingungkan review

## Target Operasional
- Conan/Ubay boleh mengerjakan coding, debugging, refactor, dan audit lokal di repo ini
- Hasil kerja harus selalu bisa direview Master Ibnu sebelum terhubung ke GitHub
- Repo lokal menjadi ruang eksperimen aman; GitHub menjadi ruang publish setelah approval

## SOP Rebuild VPS Setelah PR Sudah Merge ke `main`
Workflow ini dipakai kalau perubahan e_pesantren sudah di-merge ke `main` oleh Irfdigiprod lalu aplikasi live di VPS perlu diperbarui.

### Prinsip
1. **Asumsi default deploy via Docker Compose** sampai terbukti memakai mekanisme lain.
2. **Jangan rebuild buta** — cek dulu path repo live, branch aktif, status container, dan metode deploy di VPS.
3. **Jangan ubah secret/config** saat rebuild rutin kecuali memang ada kebutuhan perubahan environment.
4. **Verifikasi sesudah rebuild wajib ada** — minimal status container dan log singkat.
5. **Kalau akses SSH belum valid, stop di tahap persiapan** dan minta kredensial/path yang benar.

### Checklist Sebelum Rebuild
- Pastikan PR/branch target memang sudah merge ke `main`
- Pastikan ada info berikut:
  - host/IP VPS
  - user SSH
  - metode auth (password / SSH key)
  - path project live e_pesantren di VPS
- Pastikan deploy live memang mengacu ke repo yang sama
- Cek apakah service live memakai `docker compose`, `docker-compose`, atau mekanisme panel lain

### Urutan Eksekusi Aman di VPS
```bash
cd /path/ke/e_pesantren
git status
git branch --show-current
git pull origin main
docker compose ps
docker compose up -d --build
docker compose ps
docker compose logs --tail=100
```

### Jika Hanya Perlu Rebuild Service Tertentu
```bash
docker compose up -d --build backend
```
atau
```bash
docker compose up -d --build frontend
```

### Verifikasi Minimal Setelah Rebuild
- `git branch --show-current` menunjukkan branch live yang benar
- `git log -1 --oneline` sesuai commit merge terbaru
- `docker compose ps` menunjukkan container up
- `docker compose logs --tail=100` tidak menunjukkan error fatal berulang
- Jika perlu, cek endpoint backend/frontend yang hidup

### Kapan Harus Stop dan Tanya Dulu
- Path project live belum jelas
- Login SSH gagal / auth ditolak
- VPS ternyata tidak memakai Docker Compose
- `git pull` memunculkan conflict atau perubahan lokal tak terduga
- Container gagal start atau log menunjukkan error migrasi/config

### Output Laporan Setelah Rebuild
Laporkan minimal:
- host/path yang dikerjakan
- commit live terbaru
- service yang direbuild
- hasil `docker compose ps`
- error/log penting kalau ada
