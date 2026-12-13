# Peran Owner

Owner adalah pemilik PoliLand. Di aplikasi, Owner **hanya memantau** perkembangan kaveling,
penjualan, dan uang masuk (keputusan 27 November 2026). Owner tidak terlibat dalam proses jual
beli dan tidak setara Admin.

Role database: `owner`. Halaman awal: `/beranda-owner`.

Menu bawah: **Beranda · Kaveling · Penjualan · Lainnya**.

## Halaman

| Halaman | Route | Isi |
|---|---|---|
| Beranda | `/beranda-owner` | Jumlah kaveling per status, SPK menunggu keputusan Admin, uang masuk, nilai kontrak, sisa tagihan, penjualan per bulan, penjualan terbaru. |
| Kaveling | `/owner/kavling` | Stok per blok, daftar kaveling beserta nama pembeli, pencarian, saringan status, unduh PDF. |
| Penjualan | `/owner/penjualan` | Penjualan dan pembayaran per tahun atau bulan, grafik, asal daerah pembeli, unduh PDF. |
| Data pembeli | `/owner/data/pembeli` | Daftar dan detail pembeli: profil, SPK, pembayaran berjalan. |
| Siteplan | `/owner/siteplan` | Denah kaveling. |
| Akses tim | `/admin/akses-tim` | Membuat akun Pemilik, Admin, dan Kepala Pemasaran; menonaktifkan akun Admin dan Kepala Pemasaran. |
| Lainnya | `/owner/lainnya` | Data pembeli, Akses tim, pengaturan, keluar. |

Akses tim adalah satu-satunya halaman Admin yang boleh dibuka Owner
(`src/router/access.ts`). Akun pemilik yang sudah ada tidak bisa diubah dari halaman itu.

## Batasan

- Data tenaga pemasaran, calon pembeli, tindak lanjut, dan komisi tidak ditampilkan. Itu urusan
  Kepala Bagian (lihat `docs/HEAD_OF_DEPARTMENT_MARKETING.md`).
- Database menolak Owner mengubah data usaha, termasuk lewat RPC (migrasi `202611300026`).
  Yang bisa diubah hanya data miliknya sendiri (profil, notifikasi, preferensi) dan akun tim.
- Tabel bisnis baru harus ditambahkan ke daftar `block_owner_writes` lewat migrasi.

Tampilan mengikuti `DESIGN.md`.
