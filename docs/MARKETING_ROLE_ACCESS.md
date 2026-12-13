# Hak Akses Role Marketing & Kepala Bagian Marketing

## Struktur role aktual

Database tidak memiliki kolom `department` maupun role `kepala_bagian`. Constraint
`profiles_role_check` hanya mengizinkan:

| `profiles.role` | Arti di aplikasi | Halaman awal |
|---|---|---|
| `owner` | Pemilik, hanya memantau (lihat `../owner.md`) | `/beranda-owner` |
| `admin` | Admin operasional & keuangan | `/beranda-admin` |
| `marketing_head` | **Kepala Bagian — Departemen Marketing** | `/beranda-kepala-marketing` |
| `marketing` | Marketing | `/beranda-marketing` |
| `client` | Pembeli | `/beranda-client` |

Sesuai instruksi "sesuaikan dengan struktur aktual", Kepala Bagian Marketing memakai role
`marketing_head` yang sudah ada. **Tidak ada role baru yang dibuat.** Bila nanti perusahaan
memerlukan Kepala Bagian untuk departemen lain, lihat *Keputusan bisnis* di bawah.

## Matriks akses

| Kemampuan | Marketing | Kepala Bagian Marketing | Admin | Owner |
|---|---|---|---|---|
| Lihat client | Hanya miliknya (`marketing_id = uid`) | Semua, baca saja | Semua | Data pembeli, baca saja |
| Tambah client | Ya, otomatis atas namanya | **Tidak** | Ya | **Tidak** |
| Ubah data client, minat kavling, identitas | Client sendiri | **Tidak** | Ya | **Tidak** |
| Ubah `marketing_id` (pindah kepemilikan) | **Tidak** | **Tidak** | Ya | **Tidak** |
| Status perkembangan (CRM) dan follow-up | Client sendiri | **Tidak** | Ya | **Tidak** |
| Catatan | Client sendiri | Arahan ke pemasar | Ya | **Tidak** |
| Ajukan SPK | Untuk client sendiri | **Tidak** | Mengurus SPK | **Tidak** |
| Lihat SPK, pembayaran, jadwal cicilan | Client sendiri | Semua, baca saja | Semua | Semua, baca saja |
| Konfirmasi/tolak SPK, verifikasi pembayaran, ubah nominal/jadwal, refund | **Tidak** | **Tidak** | Ya | **Tidak** |
| Komisi | Miliknya | Seluruh tim | Ya | Tidak ditampilkan |
| Akses tim (kelola akun) | Tidak | Tidak | Ya, terbatas | Ya |

Client juga dapat mengajukan SPK sendiri dari akunnya.

Akun `marketing_head` dibuat, dinonaktifkan, dan diaktifkan oleh Owner lewat Akses tim
(`manage-team-user`). Admin tidak mengelolanya.

Larangan menulis ditegakkan trigger: `block_marketing_head_writes` (migrasi `202611300029`) dan
`block_owner_writes` (migrasi `202611300026`).

## Lapisan pengamanan

1. **RLS Supabase** — sumber kebenaran. Semua policy baru memakai helper
   `marketing_scope_allows(owner uuid)` (SECURITY DEFINER, tanpa rekursi RLS).
2. **Trigger `guard_customer_ownership`** (SECURITY INVOKER) — memaksa `marketing_id = auth.uid()`
   saat Marketing menambah client, menolak perubahan `marketing_id`, `user_id`,
   `registration_source` oleh non-admin, dan menolak nomor kontak duplikat.
3. **RPC SECURITY DEFINER** memvalidasi role pemanggil sebelum membaca data
   (`marketing_report_members`) atau menulis (`update_customer_crm_status`).
4. **Route guard** frontend (`meta.role`) hanya kenyamanan navigasi, bukan pengaman.

## Kepemilikan data (atribusi)

- Client → `customers.marketing_id`.
- SPK → `customers.marketing_id` via `spk_requests.customer_id`; bila SPK diajukan Marketing
  tanpa `customer_id`, dipakai `spk_requests.marketing_id`. SPK yang diajukan **Client**
  menyimpan uid client di `marketing_id` (default `auth.uid()`), sehingga kolom itu **tidak**
  dipakai untuk SPK Client.
- Transaksi/pembayaran/jadwal → pemilik client transaksi, fallback SPK Marketing terkait.

## Keputusan bisnis yang masih terbuka

1. **Departemen lain.** Jika kelak ada Kepala Bagian non-Marketing, perlu kolom
   `profiles.department` (atau tabel departemen) dan migrasi `marketing_head` → `kepala_bagian` +
   `department='marketing'`. Tidak dilakukan sekarang karena belum ada kebutuhan dan akan mengubah
   role produksi.
2. **Pemindahan client antar-Marketing** saat ini hanya Admin. Apakah Kepala Bagian boleh?
3. **Client self-registered** (tanpa Marketing) terlihat oleh Kepala Bagian, tetapi penugasan ke
   pemasar hanya bisa dilakukan Admin. Apakah Kepala Bagian perlu bisa menugaskan?
