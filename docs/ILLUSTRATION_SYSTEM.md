# Illustration System & Mascot Guidelines

Sumber tunggal gambar maskot: [`stateRegistry.ts`](../src/components/ui/state/stateRegistry.ts).

## 1. Cara pakai

- **Keadaan layar** (kosong, gagal, tidak ditemukan, sukses): `<StatusIllustration variant="..." />`. Isi `title` dan `description` sesuai konteks.
- **Gagal muat:** `:variant="resolveErrorVariant(error)"`, sertakan tombol coba lagi lewat `:on-action`.
- **Dialog dan placeholder foto:** ambil dari `MASCOT_ART`.
- Halaman dilarang mengimpor file dari `assets/mascot` secara langsung.
- `EmptyState` hanya untuk kode lama. `kind` memilih variannya.

Ukuran: `sm` di dalam kartu, panel, atau popup; `md` untuk daftar dan halaman; `lg` untuk layar penuh.

## 2. Kapan tidak memakai ilustrasi

- Keterangan satu baris di dalam kartu, grafik, sel tabel, atau dropdown.
- Pemilih di dalam formulir yang ruangnya sempit.
- Pesan validasi kolom, toast, dan memuat daftar (pakai skeleton).
- Satu layar cukup satu ilustrasi besar.
- Layar 404, perbaikan, dan panorama penuh memakai `PublicStateScreen` (adegan Welcome), tanpa maskot.

## 3. Varian

| Varian | Dipakai untuk | Gambar saat ini |
|---|---|---|
| `empty-data` | cadangan bila tidak ada varian khusus | `Mascot_No_Data_Scene` |
| `no-result` | pencarian, filter, data tertentu tidak ditemukan | `MascotInvestigatingSearch Filters` |
| `fetch-error` | gagal muat | `Worried_Bee_Mascot_Facing_Loading Error` |
| `offline-error` | koneksi putus | `WorriedMascotwithFailedDetails` |
| `creating-data` | ajakan membuat data pertama | `MascotWritingaNewNote` |
| `success` | selesai, tidak ada yang tertinggal | `Verified_Mascot` |
| `empty-transaction` | transaksi, pembayaran, komisi, kas, refund | `MascotwithEmptyReceiptandCoins` |
| `empty-history` | riwayat dan catatan | `Mascot Examining Transaction History` |
| `empty-schedule` | jadwal, survei | `No Survey Requests Mascot Sticker` |
| `empty-interest` | minat dan favorit | `Worried_BeeHouseMascotwithClipboard-Map` |
| `loading` (alias `processing`) | memproses | **pengganti** |
| `empty-document` | SPK, dokumen, berkas | **pengganti** |
| `empty-people` | klien, pembeli, tim | **pengganti** |
| `empty-notification` | notifikasi | **pengganti** |
| `empty-lot` | kaveling | **pengganti** |
| `empty-review` | ulasan | **pengganti** |
| `maintenance`, `not-found-404` | tersedia di registry; gambarnya masih bergaya biru lama | `assets/illustrations` |

`MASCOT_ART`: `actionBlocked`, `confirmDelete`, `scheduleUnavailable`, `lotSold`, `mediaUnavailable` (bertanda 360°), `history`, `success`.

Tidak dirujuk lagi: `3D Mascot Search_ No Results.png` (ganda dengan `no-result`) dan `SadBeeHouseMascotwithShoppingReceipt.webp` (ganda dengan `empty-transaction`).

## 4. Aset yang perlu ditambah

| Prioritas | Nama file | Adegan | Slot di registry |
|---|---|---|---|
| 1 | `mascot-loading.webp` | berjalan membawa tumpukan berkas, jam pasir kecil | `loadingArt` |
| 1 | `mascot-empty-document.webp` | memegang folder terbuka yang kosong | `documentArt` |
| 1 | `mascot-empty-people.webp` | melambai di samping kartu profil kosong | `peopleArt` |
| 2 | `mascot-empty-notification.webp` | bersantai di samping lonceng yang diam | `notificationArt` |
| 2 | `mascot-empty-lot.webp` | berdiri di petak tanah kosong dengan patok dan bendera | `lotArt` |
| 3 | `mascot-empty-review.webp` | memegang kartu dengan bintang kosong | `reviewArt` |

Cara memasang: simpan file di `src/assets/mascot/`, impor di registry, lalu ganti satu baris slotnya. Halaman tidak perlu diubah.

## 5. Panduan maskot

**Ciri wajib:** badan berbentuk rumah, atap kuning tebal, jendela empat petak, wajah gelap bermata besar mengilap, loreng lebah, lengan dan kaki hitam gemuk, tiga garis percikan.

**Gaya:** 3D lembut seperti gambar yang sudah ada, alas oval krem dengan semak dan batu kecil (acuan: `Verified_Mascot.webp`). Satu properti utama, maksimal dua properti kecil.

**Ekspresi:** netral atau penasaran untuk kosong, khawatir untuk gagal, gembira untuk sukses. Wajah panik hanya untuk hapus permanen.

**Hindari:** teks di dalam gambar, karakter pendamping, latar penuh, merek lain.

**Berkas:** WebP transparan, 1152×768 (3:2), maksimal sekitar 150 KB, nama kebab-case. Gambar lama `Sold_Lot_Mascot` dan `No Survey Requests Mascot Sticker` masih sekitar 1,5 MB lebih dan perlu dikompres.

### Prompt untuk generator gambar

Lampirkan `Verified_Mascot.webp` sebagai acuan karakter.

```text
Pakai karakter pada gambar terlampir tanpa mengubah desainnya: badan rumah,
atap kuning tebal, jendela empat petak, wajah gelap bermata besar, loreng
lebah, lengan dan kaki hitam gemuk. Gaya render 3D lembut dan alas oval krem
dengan semak kecil sama seperti acuan.
Adegan: [isi dari tabel bagian 4].
Tanpa teks, tanpa karakter lain, latar transparan, rasio 3:2.
```

## 6. Teks dan aksesibilitas

- Judul menyebut keadaannya; deskripsi menyebut sebab atau langkah berikutnya, tanpa mengulang judul.
- Gambar bersifat dekoratif (`alt=""`); maknanya harus terbaca dari teks.
- Tombol hanya tampil bila ada aksi nyata.

Ikon menu bukan bagian sistem ini; ikuti `MenuIllustration.vue`.
