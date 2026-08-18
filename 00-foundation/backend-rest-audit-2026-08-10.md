# Audit Backend RESTful MVP — e_pesantren

Tanggal: 2026-08-10
Scope: `backend/src/*`

## Ringkasan singkat

Backend `e_pesantren` sudah cukup besar dan operasional, tetapi pola RESTful-nya masih belum konsisten di level fondasi. Secara umum modul-route sudah tersedia, auth berjalan, dan health check ada. Gap terbesar sekarang bukan kekurangan route, melainkan:

1. dokumentasi endpoint belum tersedia dari backend sendiri,
2. standar respons/error belum sepenuhnya seragam,
3. route besar masih bercampur query, business logic, dan transform response dalam satu file,
4. belum ada service layer / route registry terstruktur untuk memudahkan scaling.

## Temuan utama

### 1) Fondasi entrypoint
- Entry runtime utama berada di `backend/src/index.ts`.
- File `backend/index.ts` di root masih placeholder (`console.log("Hello via Bun!")`) dan bukan sumber runtime utama.
- Server aktif memakai `Bun.serve` + Hono + WebSocket pada port default `3000`.

### 2) Struktur route
- Modularisasi per domain sudah ada: `students`, `teachers`, `clinic`, `academic`, `halaqah`, `salary`, `chat`, dll.
- Pendaftaran route di `src/index.ts` sudah cukup jelas.
- Beberapa base path sudah bagus (`/api/students`, `/api/teachers`, `/api/rooms`).
- Sebagian route masih lebih mirip RPC/aksi daripada resource REST murni, misalnya pola `/read-all`, `/respond`, `/check-admin-exists`.

### 3) Dokumentasi API
- Sebelum perubahan ini, backend belum menyediakan halaman docs dan dokumen OpenAPI dari runtime sendiri.
- Hanya ada `postman_collection.json`, yang bagus untuk testing, tapi kurang ideal sebagai kontrak API hidup.

### 4) Konsistensi respons
Pola mayoritas saat ini:
```json
{ "success": true, "message": "...", "data": ... }
```
Tetapi belum ada helper pusat untuk:
- success response,
- paginated response,
- validation error response,
- domain error mapping,
- request id / correlation id.

### 5) Error handling
- Sudah ada `app.onError(...)` global.
- Namun banyak route masih melakukan `try/catch` sendiri dengan string error manual.
- Mapping status code domain belum seragam.

### 6) Security/CORS
- JWT middleware ada dan cukup jelas.
- Permission middleware juga ada.
- CORS saat ini sangat permisif dan meng-echo origin apa pun. Cocok untuk development, tetapi berisiko jika dibawa apa adanya ke production.

### 7) Skalabilitas kode
- Sejumlah route file sangat besar dan berisi banyak query langsung.
- Belum ada pemisahan yang konsisten antara:
  - router/controller,
  - service/use-case,
  - repository/query,
  - serializer/response mapper.

## Perubahan yang diterapkan pada batch ini

### A. Tambah dokumentasi runtime
Backend sekarang punya:
- `GET /api/docs` → dokumentasi HTML sederhana
- `GET /api/openapi.json` → dokumen OpenAPI 3.1 minimal

### B. Tambah registry metadata endpoint
File baru:
- `backend/src/config/api-docs.ts`

Fungsi file ini:
- menyimpan metadata modul utama,
- membangun katalog endpoint dasar,
- menjadi fondasi awal untuk Swagger/OpenAPI yang lebih rapi nanti.

### C. Perbaiki root metadata response
Endpoint `/` sekarang menampilkan:
- nama service,
- versi,
- link docs,
- katalog base path modul.

### D. Perkaya error envelope global
`app.onError(...)` sekarang menyertakan `errorName` agar debugging sedikit lebih jelas.

## Rekomendasi tahap berikutnya

### Prioritas 1 — aman dan berdampak besar
1. Buat helper response pusat (`ok`, `created`, `badRequest`, `notFound`, `forbidden`).
2. Buat helper pagination pusat.
3. Kunci CORS production dengan allowlist nyata dari `.env`.
4. Tambahkan `/api/docs` yang nanti bisa di-upgrade ke Swagger UI/ReDoc penuh.

### Prioritas 2 — refactor arsitektur
5. Pecah route besar seperti `chat`, `clinic`, `salary`, `academic` ke service layer.
6. Pisahkan query repository dari controller.
7. Tambahkan validator/query schema konsisten untuk `query`, `params`, dan `json`.

### Prioritas 3 — kualitas kontrak API
8. Bentuk naming REST lebih konsisten untuk endpoint aksi.
9. Tambahkan dokumentasi request/response per resource.
10. Tambahkan test smoke untuk endpoint inti: auth, health, students, teachers.

## Status verifikasi
- Runtime backend berhasil start sampai tahap bind server.
- Verifikasi lokal menunjukkan konflik port `3000` (`EADDRINUSE`), artinya ada proses lain yang sudah memakai port itu.
- Ini bukan crash kode startup awal; server gagal bind karena port sedang dipakai.

## Kesimpulan
Batch ini belum mengubah business logic besar. Fokusnya memang fondasi RESTful yang aman:
- dokumentasi API hidup,
- registry endpoint awal,
- root metadata lebih rapi,
- error envelope global sedikit lebih baik.

Ini langkah yang aman sebelum masuk refactor lebih dalam ke service layer dan konsistensi resource REST.
