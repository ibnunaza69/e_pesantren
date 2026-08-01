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
