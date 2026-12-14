# SafeZone Control

Prototipe sistem peringatan dini berbasis geospasial untuk memantau posisi pekerja terhadap zona berisiko di area pertambangan terbuka. Sistem memakai **geofencing poligon dinamis**: pengawas K3 dapat menggambar ulang batas zona kapan saja, dan posisi pekerja dievaluasi terhadap zona aktif untuk menghasilkan status **AMAN**, **WASPADA**, atau **BAHAYA**.

Proyek ini dikembangkan sebagai Final Project mata kuliah *Global Positioning System*, Program Studi Informatika, UPN "Veteran" Yogyakarta.

> **Penting.** Ini adalah prototipe akademik, bukan sistem keselamatan operasional. GPS ponsel tidak menjamin ketelitian di dekat batas zona dan tidak bekerja andal di bawah tanah. Sistem ini tidak menggantikan prosedur K3, komunikasi radio, rambu fisik, maupun sistem keselamatan tersertifikasi.

---

## Daftar Isi

1. [Fitur](#fitur)
2. [Arsitektur](#arsitektur)
3. [Teknologi](#teknologi)
4. [Struktur Proyek](#struktur-proyek)
5. [Memulai](#memulai)
6. [Menyiapkan Supabase](#menyiapkan-supabase)
7. [Panduan Penggunaan](#panduan-penggunaan)
8. [Skema Basis Data](#skema-basis-data)
9. [Fungsi RPC](#fungsi-rpc)
10. [Konvensi Spasial dan Antarmuka](#konvensi-spasial-dan-antarmuka)
11. [Deploy ke Vercel](#deploy-ke-vercel)
12. [Keamanan dan Privasi](#keamanan-dan-privasi)
13. [Keterbatasan](#keterbatasan)
14. [Rencana Pengembangan](#rencana-pengembangan)
15. [Tim dan Lisensi](#tim-dan-lisensi)

---

## Fitur

### Portal Admin (Control Room)

Masuk dengan surel dan kata sandi melalui Supabase Auth. Akses dibatasi oleh peran `ADMIN_K3` atau `SYSADMIN` pada tabel `profiles`.

| Halaman | Fungsi |
|---|---|
| **Overview** | Lima kartu KPI (personel dalam bahaya, personel waspada, personel aktif, perangkat aktif, zona aktif), daftar pekerja di zona bahaya atau waspada, event geofence terbaru, dan tautan cepat. Sengaja tanpa peta. |
| **Peta situasional** | Peta interaktif dengan pilihan cakupan waktu (`Semua terakhir` atau `≤ 15 menit`) dan tabel *Personel di dalam polygon* di bawahnya. Tabel dapat disaring per zona, dan tombol **Fokus** menerbangkan peta ke pekerja. |
| **Zona geofence** | Editor poligon (Leaflet-Geoman) untuk membuat, mengubah, mengarsipkan, dan menghapus zona. Tingkat risiko `AMAN` / `WASPADA` / `BAHAYA`, jarak penyangga `warn_buffer_m`, dan riwayat versi di `zone_history`. |
| **Personel** | CRUD pekerja, pencarian, penyaringan status (`SEMUA` / `AKTIF` / `NONAKTIF`), dan ekspor CSV dengan perlindungan *formula injection*. |
| **Perangkat** | Registrasi perangkat, penugasan shift, kolom *Lokasi terkini*, dan **Simulator Perangkat Virtual** (hanya aktif bila perangkat memiliki pekerja aktif). |
| **Pengaturan** | Tema `Light` / `Dark` / `System`. |

Bilah atas menampilkan ringkasan bahaya (`{N} personel dalam bahaya`) yang dapat diklik untuk menuju peta.

Halaman `clearance`, `muster`, `analytics`, dan `audit` sudah ada di `src/pages/` tetapi **disembunyikan dari sidebar** untuk fase berikutnya. Jangan diaktifkan tanpa kebutuhan yang jelas.

### Portal Pekerja

Diakses melalui tab **Portal Pekerja** di halaman login, atau langsung lewat `/?portal=worker` dan `/?device=DEV-002`. Identitas perangkat disimpan di `sessionStorage` (`safezone-worker-device`) sehingga satu peramban dapat membuka Portal Admin dan Portal Pekerja di tab berbeda.

- **Validasi akses:** perangkat harus memiliki shift aktif pada pekerja aktif (`get_worker_portal_state`).
- **Pembaruan berkala:** data zona, posisi, dan event diperiksa tiap 3 detik.
- **GPS HP:** `navigator.geolocation.watchPosition` dengan akurasi tinggi, `Screen Wake Lock` agar layar tetap menyala, dan pembacaan baterai bila tersedia. Evaluasi status dilakukan lokal tanpa menunggu server, dan unggahan ke server dibatasi tiap **4 detik** atau saat berpindah **≥ 5 meter** (`report_worker_gps`).
- **Banner status:** `BAHAYA` (merah), `WASPADA` (kuning), `AMAN` (hijau).
- **Alarm persisten:** bip ganda dari Web Audio API setiap 1,6 detik selama pekerja berada di zona bahaya. Berhenti bila pekerja menekan **Bisukan alarm** atau keluar dari zona.
- **Panduan keluar:** kompas berputar 8 arah mata angin berbahasa Indonesia, jarak dalam meter, serta garis putus-putus dan penanda hijau pada peta menuju titik terdekat di tepi poligon bahaya.

---

## Arsitektur

```text
┌────────────────────────────┐        ┌──────────────────────────────────┐
│ Peramban (Vercel, HTTPS)   │        │ Supabase                         │
│                            │        │                                  │
│  Portal Admin ──── Auth ───┼───────►│ Auth (email + password)          │
│  Portal Pekerja ── anon ───┼───────►│ RPC PL/pgSQL                     │
│  Leaflet + Geoman          │◄───────┤ PostgreSQL 17 + PostGIS (4326)   │
│  GPS HP / Simulator        │        │ Row Level Security               │
└────────────────────────────┘        └──────────────────────────────────┘
```

Alur data posisi:

1. Posisi berasal dari GPS ponsel (Portal Pekerja) atau Simulator Perangkat Virtual (Portal Admin).
2. Fungsi RPC memverifikasi bahwa perangkat memiliki shift aktif pada pekerja aktif.
3. Fungsi memperbarui `device`, mencatat titik ke `fix_log`, dan menguji zona aktif dengan `ST_Covers` dan `ST_DWithin` pada tipe `geography`.
4. Bila status berubah dari status terakhir, event `ENTER_*` atau `EXIT_*` ditulis ke `event` dengan referensi zona dan versinya.
5. Admin melihat hasilnya setelah muat ulang pascamutasi, dan Portal Pekerja melalui polling 3 detik.

---

## Teknologi

| Lapisan | Teknologi |
|---|---|
| Kerangka | React 19, TypeScript (~6.0), Vite 8, React Compiler (`babel-plugin-react-compiler`) |
| Gaya | Tailwind CSS v4 (`@tailwindcss/vite`), shadcn/ui (`@base-ui/react`), `tw-animate-css`, `lucide-react`, `sonner`, Inter Variable |
| Peta | Leaflet 1.9.4, `@geoman-io/leaflet-geoman-free` 2.20.8 |
| Backend | Supabase (`@supabase/supabase-js` 2.119.2), PostgreSQL 17, PostGIS (SRID 4326), Supabase Auth, PL/pgSQL, RLS |
| Hosting | Vercel (HTTPS, wajib untuk GPS peramban seluler) |

Peta dasar tidak memerlukan kunci API: **Jalan** (OpenStreetMap), **Satelit** (Esri World Imagery), dan **Kontur** (OpenTopoMap).

---

## Struktur Proyek

```text
src/
├── App.tsx                      # Router dua portal, state operasional, ringkasan bahaya
├── index.css                    # Token tema Tailwind v4, mode gelap dan terang
├── types.ts                     # Tipe bersama (PageKey, Zone, Worker, Device, ...)
├── components/
│   ├── AppSidebar.tsx           # Sidebar (5 menu aktif + Pengaturan)
│   ├── ConfirmDialog.tsx        # Dialog konfirmasi aksi destruktif
│   ├── LeafletGeofenceMap.tsx   # Peta, pengalih peta dasar, halo pekerja, rute keluar
│   ├── WorkerStatusBadge.tsx
│   ├── WorkerTable.tsx
│   ├── devices/
│   │   ├── DeviceAssignmentDialog.tsx
│   │   └── VirtualDeviceSimulator.tsx
│   └── ui/                      # Komponen shadcn/ui
├── data/
│   ├── operational.ts           # Zona, posisi, event, publish/archive/delete
│   ├── devices.ts               # CRUD perangkat, penugasan, simulasi telemetri
│   ├── workers.ts               # CRUD pekerja
│   └── workerPortal.ts          # Status portal pekerja dan pengiriman GPS
├── lib/
│   ├── supabaseClient.ts
│   ├── database.types.ts        # Tipe basis data dan RPC
│   ├── geofence.ts              # Ray casting, klasifikasi, Haversine, bearing, panduan keluar
│   └── theme.ts                 # useThemePreference()
└── pages/                       # Halaman aktif dan halaman yang disembunyikan
docs/                            # Laporan akademik
supabase/migrations/             # Migrasi SQL
```

---

## Memulai

**Prasyarat:** Node.js (disarankan LTS terbaru), npm, dan proyek Supabase.

```sh
git clone <URL-REPOSITORI>
cd geofencing-alert-system
npm install
cp .env.example .env.local
```

Isi `.env.local`:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-atau-anon-key>
```

> Jangan memakai *service-role key* di aplikasi frontend. Kunci tersebut melewati RLS dan tidak boleh berada di peramban.

Jalankan:

```sh
npm run dev
```

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan Vite |
| `npm run build` | `tsc -b && vite build` |
| `npm run lint` | `eslint .` |
| `npm run preview` | Pratinjau hasil build |

> `npm run lint` melaporkan satu galat bawaan shadcn pada `src/components/ui/button.tsx` (`react-refresh/only-export-components`). Galat ini sudah ada sebelumnya dan tidak memengaruhi build.

Pengguna Windows yang memasang Node.js lewat `fnm` perlu memastikan `node` dan `npm` ada di `PATH` pada sesi terminal.

---

## Menyiapkan Supabase

1. **Buat proyek** Supabase (PostgreSQL 17) dan aktifkan ekstensi **PostGIS**.
2. **Tinjau dan terapkan migrasi** `supabase/migrations/20261128221000_operational_data.sql` melalui alur migrasi Supabase yang berwenang. Migrasi disusun dari skema yang diberikan untuk proyek, sehingga periksa dulu constraint aktual (relasi `event` ke `zone_history`, tipe PostGIS, primary key, hak akses, dan lokasi skema ekstensi PostGIS).
3. **Siapkan kebijakan RLS dan grant** untuk tabel `worker`, `assignment`, `device`, `fix_log`, `event`, `zone`, `zone_history`, dan `audit_log` sesuai kebutuhan organisasi. Aplikasi tidak menonaktifkan RLS. Jika akses ditolak, antarmuka menampilkan kegagalan, bukan data contoh.
4. **Buat akun admin** di Supabase Auth, lalu tambahkan barisnya di `public.profiles` dengan peran `ADMIN_K3` atau `SYSADMIN`. Aplikasi tidak membuat akun atau profil secara otomatis.
5. **Berikan hak eksekusi** fungsi sesuai perannya:
   - Fungsi admin (`publish_zone`, `archive_zone`, `delete_zone`, `simulate_device_telemetry`, `get_current_positions`, `get_recent_safety_events`) untuk role `authenticated`.
   - `report_worker_gps` dan `get_worker_portal_state` untuk `anon` dan `authenticated`, karena dipanggil Portal Pekerja tanpa sesi admin.
6. **Realtime (opsional).** Aplikasi mendaftar ke kanal `safezone-operational-updates`, tetapi saat ini publikasi Realtime pada `public` masih kosong. Pembaruan admin bergantung pada muat ulang setelah mutasi, sedangkan Portal Pekerja memakai polling 3 detik. Tambahkan tabel ke publikasi `supabase_realtime` bila ingin pembaruan langsung.

---

## Panduan Penggunaan

### Alur uji cepat (dengan simulator)

1. Masuk sebagai admin dan buka **Zona geofence**. Gambar poligon, pilih tingkat risiko (misalnya `BAHAYA`), atur `warn_buffer_m`, lalu publikasikan.
2. Buka **Personel** dan tambahkan satu pekerja berstatus `AKTIF`.
3. Buka **Perangkat**, daftarkan perangkat (misalnya `DEV-002`), lalu tugaskan ke pekerja tersebut.
4. Buka **Simulator Perangkat Virtual**, pilih koordinat di dalam, di tepi (dalam jarak penyangga), dan di luar poligon, lalu kirim telemetri.
5. Periksa **Peta situasional** dan **Overview**: status dan event masuk atau keluar zona harus berubah sesuai posisi.

### Alur uji dengan GPS ponsel

1. Deploy ke Vercel agar tersedia lewat HTTPS.
2. Di ponsel, buka `https://<domain>/?device=DEV-002` (perangkat harus memiliki shift aktif).
3. Aktifkan **GPS HP**, izinkan akses lokasi, dan biarkan layar menyala.
4. Berjalan mendekati dan memasuki poligon uji. Banner status, alarm, dan kompas keluar akan menyesuaikan.

---

## Skema Basis Data

Skema `public` pada PostgreSQL 17 dengan PostGIS (SRID 4326).

| Tabel | Fungsi | Catatan |
|---|---|---|
| `profiles` | Akun admin (`id` → `auth.users`, `username`, `role`) | Peran: `ADMIN_K3`, `SUPERVISOR`, `ANALYST`, `SYSADMIN` |
| `worker` | Pekerja (`full_name`, `role_title`, `company`, `active`) | RLS untuk `ADMIN_K3` / `SYSADMIN` |
| `device` | Perangkat (`id`, `battery`, `last_seen`, `state`, `zones_version_synced`) | PK teks, misalnya `DEV-002` |
| `assignment` | Penugasan shift (`device_id`, `worker_id`, `shift_start`, `shift_end`, `verified_by`) | `EXCLUDE USING gist` mencegah shift tumpang tindih; `shift_end` harus lebih besar dari `shift_start` |
| `zone` | Zona aktif (`id`, `version`, `kind`, `severity`, `warn_buffer_m`, `geom`, `status`) | `geom` MultiPolygon SRID 4326, `CHECK (st_isvalid(geom))`, status `DRAFT` / `ACTIVE` / `ARCHIVED` |
| `zone_history` | Salinan versi zona | FK ke `zone` dengan `ON DELETE RESTRICT` |
| `fix_log` | Log posisi (`device_id`, `ts`, `geom` Point, `acc`) | Dapat dibaca sebagai GeoJSON |
| `event` | Event geofence (`ENTER_DANGER`, `EXIT_DANGER`, `ENTER_WARNING`, `EXIT_WARNING`, ...) | FK `event_zone_version_fk` ke `zone_history(zone_id, version)`; `zone_id` dan `zone_version` dapat bernilai null |
| `audit_log` | Log audit administratif | Tabel ada, pemicu otomatis belum ditambahkan |

---

## Fungsi RPC

| Fungsi | Mode | Fungsi |
|---|---|---|
| `get_current_positions()` | `SECURITY INVOKER` | Posisi terbaru tiap perangkat dalam 15 menit terakhir, digabung dengan penugasan dan pekerja aktif |
| `get_recent_safety_events()` | `SECURITY INVOKER` | Hingga 100 event dalam 24 jam terakhir |
| `publish_zone(p_id, p_kind, p_severity, p_warn_buffer_m, p_geometry)` | `SECURITY INVOKER` | Memvalidasi MultiPolygon SRID 4326, menaikkan versi, menyimpan versi lama ke `zone_history`, lalu menulis `zone` |
| `archive_zone(p_id)` | `SECURITY INVOKER` | Menutup `valid_to` pada riwayat dan mengubah status zona menjadi `ARCHIVED` |
| `delete_zone(p_id)` | `SECURITY INVOKER` | Memeriksa peran `ADMIN_K3` / `SYSADMIN`, mengosongkan `zone_id` dan `zone_version` pada event terkait, menghapus riwayat, lalu menghapus zona |
| `simulate_device_telemetry(p_device_id, p_battery, p_latitude, p_longitude, p_accuracy)` | `SECURITY INVOKER` | Wajib ada penugasan aktif. Memperbarui `device`, menulis `fix_log`, mengevaluasi zona aktif, dan mencatat transisi event |
| `report_worker_gps(p_device_id, p_latitude, p_longitude, p_accuracy, p_battery)` | `SECURITY DEFINER` | Validasi dan evaluasi sama dengan simulator, dipanggil dari Portal Pekerja tanpa sesi admin |
| `get_worker_portal_state(p_device_id)` | `SECURITY DEFINER` | Mengembalikan JSON terbatas (perangkat, penugasan, pekerja, posisi terakhir, zona aktif, 10 event terakhir), hanya bila perangkat memiliki shift aktif pada pekerja aktif |

Evaluasi zona memakai `ST_Covers` dan `ST_DWithin(geom::geography, titik::geography, warn_buffer_m)`. Zona `AMAN` (termasuk nilai lama `SAFE` dan `NORMAL`) dilewati dan tidak memicu peringatan. Transisi status dideduplikasi sehingga keadaan yang sama tidak dicatat berulang.

---

## Konvensi Spasial dan Antarmuka

- **Tingkat risiko:** `AMAN`, `WASPADA`, `BAHAYA`. Nilai lama dipetakan otomatis oleh `normalizeSeverityOption`: `NORMAL`/`SAFE` → `AMAN`, `WARNING`/`AWAS` → `WASPADA`, `DANGER`/`HIGH` → `BAHAYA`. Zona `AMAN` tidak boleh memicu peringatan.
- **Koordinat:** GeoJSON `[bujur, lintang]` pada WGS84 (SRID 4326). Proyeksi UTM tidak dipakai. Jarak dalam meter dihitung dengan PostGIS `geography` di server, dan di klien dengan Haversine serta proyeksi segmen lokal berfaktor `cos(lintang)`.
- **Tema:** semua modal memakai `bg-card text-card-foreground`. Aturan `button:not([data-slot="button"])` di `src/index.css` mencegah CSS tak berlapis menimpa utilitas Tailwind pada `<Button>`. Opsi `select` memakai `var(--popover)`. Penyesuaian mode terang untuk kelas lama berada di bawah `.control-room:not(.dark)`.
- **Peta dasar:** lapisan berwarna penuh memakai kelas `.leaflet-map-fullcolor` untuk mematikan filter abu-abu mode gelap.
- **Bahasa dan lokal:** antarmuka berbahasa Indonesia dengan format `id-ID`.

---

## Deploy ke Vercel

1. Impor repositori ke Vercel (preset Vite).
2. Atur variabel lingkungan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Deploy. HTTPS wajib karena peramban seluler hanya mengizinkan Geolocation API pada konteks aman.
4. Pada Supabase, tambahkan domain Vercel ke daftar URL yang diizinkan bila diperlukan.

---

## Keamanan dan Privasi

- Autentikasi admin memakai Supabase Auth. Otorisasi memakai kolom `profiles.role` dan RLS.
- Portal Pekerja tidak memakai akun, hanya identitas perangkat dengan shift aktif. Skema ini praktis untuk prototipe, tetapi lebih lemah daripada kredensial pribadi.
- `report_worker_gps` dan `get_worker_portal_state` memakai `SECURITY DEFINER` dan dapat dipanggil `anon`. Fungsi ini melewati RLS sehingga harus memeriksa masukannya sendiri. Jangan melonggarkan pemeriksaan tersebut.
- Data posisi pekerja adalah data pribadi. Pakai hanya untuk tujuan keselamatan, batasi aksesnya, dan tetapkan kebijakan retensi sebelum penggunaan nyata.
- Ekspor CSV personel melindungi dari *formula injection*.
- Peta memakai tile OpenStreetMap dan layanan peta gratis lain. Ikuti [kebijakan tile OSM](https://operations.osmfoundation.org/policies/tiles/) dan tampilkan atribusi yang tersedia pada peta.

---

## Keterbatasan

Fitur berikut **belum tersedia**. Jangan mendokumentasikannya sebagai fitur yang berjalan sebelum dikerjakan.

- Antrean event lokal saat jaringan terputus.
- Filter *hysteresis* atau N-sampel. Yang ada hanya deduplikasi transisi dan pembatasan unggah 4 detik atau 5 meter.
- Getar (`navigator.vibrate()`).
- Pelacakan GPS latar belakang saat layar terkunci (hanya Geolocation peramban dan Screen Wake Lock).
- Penghapusan otomatis log `fix_log` (`pg_cron`) dan pemicu audit otomatis ke `audit_log`.
- Publikasi Supabase Realtime belum diaktifkan pada proyek jarak jauh.
- Pengujian pada tambang aktif, perangkat GNSS khusus, dan jaringan operasional belum dilakukan.

---

## Rencana Pengembangan

1. Menambahkan *hysteresis* dan penyaringan pembacaan berakurasi buruk.
2. Antrean lokal dan sinkronisasi saat jaringan pulih.
3. Mengaktifkan Realtime dan notifikasi getar.
4. Aplikasi seluler asli untuk pelacakan latar belakang.
5. Kredensial per pekerja menggantikan identitas perangkat.
6. Pemicu audit otomatis dan retensi log terjadwal.
7. Mengaktifkan halaman izin masuk area, apel darurat, analitik, dan audit setelah diuji.
8. Pengujian lapangan dan pengukuran latensi serta akurasi.

---

## Tim dan Lisensi

**Penulis**

- Muhammad Arif Hermawan (NIM 123240063)
- Ikhsan Wahyu Endriarto (NIM 123240241)

**Dosen pengampu:** Andiko Putro Suryotomo, S.Kom., M.Cs.

Program Studi Informatika, Fakultas Teknik Industri, Universitas Pembangunan Nasional "Veteran" Yogyakarta.

**Lisensi:** [tentukan lisensi, misalnya MIT, atau tulis "Hak cipta dilindungi untuk keperluan akademik"].