# SafeZone Control — Prototipe geofencing

Antarmuka demonstrasi untuk sistem keselamatan dan akuntabilitas personel berbasis
geofencing dinamis. Nama, perangkat, status, dan event personel pada dashboard adalah
**data sintetis**. Peta dasarnya memakai tile OpenStreetMap; polygon yang dibuat pengguna
disimpan di localStorage pada browser ini saja. Aplikasi tidak terhubung ke perangkat GNSS
atau lingkungan operasional, dan tidak boleh digunakan untuk keputusan keselamatan nyata.

## Menjalankan dashboard

Persyaratan: Node.js dan npm.

Siapkan konfigurasi Supabase di `.env.local` dengan menyalin `.env.example`, lalu isi
`VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`. Jangan gunakan service-role key
di aplikasi frontend.

```sh
npm install
npm run dev
```

Perintah pemeriksaan yang tersedia:

```sh
npm run lint
npm run build
```

## Cakupan prototipe saat ini

- Setiap halaman dashboard berada di file terpisah pada `src/pages/`.
- Navigasi dashboard: ikhtisar, peta situasional, zona, personel, clearance, roll-call,
  analitik, serta audit dan privasi.
- Data contoh dan interaksi antarmuka berjalan lokal di browser.
- Login email/kata sandi menggunakan Supabase Auth. Akun harus dibuat dan diaktifkan melalui
  Supabase; halaman ini tidak menyediakan pendaftaran akun.
- Peta Leaflet menampilkan tile OpenStreetMap dengan atribusi yang sesuai. Editor zona
  mendukung gambar polygon, edit vertex, hapus, serta simpan perubahan secara lokal.
- Polygon tersimpan dalam format GeoJSON dan tetap tersedia setelah halaman dimuat ulang
  pada browser/perangkat yang sama. Data tidak disinkronkan atau dicadangkan.
- Jangan simpan koordinat atau batas area operasional sensitif di prototipe ini.
- Clearance dan roll-call adalah latihan berbasis roster sintetis, bukan konfirmasi
  lapangan.
- Tampilan heatmap adalah ilustrasi; belum menghitung Gi*, FDR, KDE, atau MAUP.

## Belum tersedia

Backend operasional FastAPI, PostgreSQL/PostGIS, otorisasi berbasis role/RLS untuk dashboard,
geofence core, simulator, device emulator PWA, API/WebSocket, ingest offline-first, audit
persisten, serta analitik spasial belum diimplementasikan. Login hanya memverifikasi sesi
Supabase Auth; ia belum menerapkan role dari tabel `profiles`. Antarmuka perlu diintegrasikan
bertahap dengan fase proyek sebelum fitur tersebut dapat dianggap bekerja.

Peta memerlukan koneksi internet untuk memuat tile OpenStreetMap. Penggunaan layanan tile
OpenStreetMap mengikuti [kebijakan tile](https://operations.osmfoundation.org/policies/tiles/)
dan [atribusi hak cipta](https://www.openstreetmap.org/copyright).

Sistem yang kelak dibangun hanya meningkatkan visibilitas keselamatan dan akuntabilitas;
ia tidak menggantikan prosedur K3, komunikasi radio, atau sistem keselamatan
bersertifikasi. Pengujian lapangan memerlukan validasi terpisah dan izin yang sesuai.
