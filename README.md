# SafeZone Control — Prototipe geofencing

Dashboard PoC untuk keselamatan dan akuntabilitas personel di area kerja permukaan.
Frontend membaca roster, assignment shift, perangkat, fix GPS, event, zona, dan audit log
dari Supabase. Aplikasi tidak membuat pekerja, perangkat, event, posisi, atau zona sintetis.
Data yang sudah ada di database akan ditampilkan sesuai kebijakan Row Level Security (RLS).

Ini bukan sistem keselamatan operasional. GPS biasa tidak menjamin penentuan posisi bawah
tanah atau akurasi batas bahaya. Dashboard tidak menggantikan prosedur K3, radio, atau sistem
keselamatan tersertifikasi.

## Menjalankan dashboard

Persyaratan: Node.js dan npm.

Siapkan `.env.local` dari `.env.example`, lalu isi `VITE_SUPABASE_URL` dan
`VITE_SUPABASE_PUBLISHABLE_KEY`. Jangan gunakan service-role key di aplikasi frontend.

```sh
npm install
npm run dev
```

Perintah pemeriksaan yang tersedia:

```sh
npm run lint
npm run build
```

## Menyiapkan Supabase

Sebelum menjalankan dashboard dengan data operasional, tinjau dan terapkan
[`supabase/migrations/20261128221000_operational_data.sql`](./supabase/migrations/20261128221000_operational_data.sql)
melalui alur migrasi Supabase yang berwenang. Migrasi menyediakan:

- Fungsi `SECURITY INVOKER` untuk mengambil fix terbaru dan event 24 jam terakhir; fungsi
  tetap tunduk pada hak akses dan RLS tabel dasarnya.
- Zona dibaca langsung dari `public.zone` dengan representasi PostgREST
  `application/geo+json`, lalu FeatureCollection divalidasi sebelum polygon dirender.
- Fungsi `publish_zone` untuk menyimpan geometri MultiPolygon dan versi publikasi ke
  `zone_history` secara transaksional.
- Fungsi `archive_zone` untuk mengarsipkan zona tanpa menghapus riwayat.
- Penambahan tabel operasional ke publikasi Supabase Realtime bila publikasi tersedia.

Fungsi hanya dapat dipanggil oleh role `authenticated`. Kebijakan RLS dan grant untuk
`worker`, `assignment`, `device`, `fix_log`, `event`, `zone`, `zone_history`, dan
`audit_log` harus disiapkan sesuai kebutuhan organisasi. Aplikasi tidak menonaktifkan RLS
atau memakai service-role key. Jika akses ditolak, UI menampilkan kegagalan data alih-alih
menggantinya dengan data contoh.

Migrasi ini disusun dari skema yang diberikan untuk proyek; constraint database live belum
dapat diverifikasi dari workspace. Tinjau constraint aktual—terutama relasi event ke
`zone_history`, tipe PostGIS, primary key, hak akses, dan lokasi schema ekstensi PostGIS—
sebelum menerapkannya.

## Sumber data dan perilaku

- Roster membaca `public.worker`; assignment perangkat dan rentang shift diambil dari
  `public.assignment`; status baterai, komunikasi, dan state berasal dari `public.device`.
- Halaman perangkat menampilkan semua record `public.device`, status komunikasi 15 menit
  terakhir, serta worker dan shift dari assignment aktif.
- Posisi peta memakai fix terbaru berumur maksimal 15 menit hanya untuk worker aktif dengan
  assignment yang sedang berlaku. Koordinat Point memakai urutan longitude, latitude.
- Geofence membaca `public.zone`, termasuk zona `SITE` sebagai batas area. Publikasi zona
  menyimpan versi ke `public.zone_history`; pengarsipan tidak menghapus record.
- Buat dan ubah zona menggunakan `publish_zone`; aksi hapus berupa arsip (`archive_zone`)
  agar versi dan referensi event lama tetap terjaga. Operasi tulis memerlukan migration dan
  kebijakan `INSERT`/`UPDATE` yang sesuai di Supabase.
- Clearance dan roll-call merangkum event terbaru dari `public.event`. Roster tanpa event
  tidak dianggap sebagai bukti aman atau hadir.
- Dashboard berlangganan perubahan `event`, `fix_log`, `assignment`, `device`, `zone`, dan
  `worker` lewat Supabase Realtime; status langganan ditampilkan pada indikator koneksi.
  Realtime memerlukan tabel dalam publikasi dan akses RLS.
- Analitik hanya mengagregasi hingga 100 event terbaru dalam 24 jam. Tidak ada heatmap
  sintetis atau klaim Getis-Ord Gi*, KDE, FDR, atau signifikansi statistik.
- Audit membaca maksimal 100 baris terbaru dari `public.audit_log`; aplikasi belum menulis
  audit log karena default/sequence aktual kolom `id` belum diverifikasi.
- Audit menampilkan actor sebagai UUID dan tidak mengarang username atau identitas.
- Tidak ada proses otomatis untuk membuat akun/profile. Profil Supabase Auth tetap dikelola
  oleh administrator dan kebijakan yang sudah ada.

## Peta

Peta menggunakan Leaflet dan tile OpenStreetMap. Atribusi ditampilkan pada peta dan
penggunaan tile mengikuti [kebijakan tile OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/)
serta [atribusi hak cipta](https://www.openstreetmap.org/copyright). Koneksi internet
diperlukan untuk memuat tile.
