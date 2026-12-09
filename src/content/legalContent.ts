export interface LegalSection {
  heading: string
  paragraphs?: string[]
  items?: string[]
}

export interface LegalDoc {
  title: string
  updated: string
  intro: string
  sections: LegalSection[]
}

export const LEGAL_UPDATED = '2 Desember 2026'

export const PRIVACY: LegalDoc = {
  title: 'Kebijakan Privasi',
  updated: LEGAL_UPDATED,
  intro:
    'PoliLand Kairagi adalah aplikasi jual beli kaveling. Halaman ini menjelaskan data apa yang kami kumpulkan, untuk apa, dan hak Anda atas data itu.',
  sections: [
    {
      heading: 'Data yang kami kumpulkan',
      items: [
        'Akun: nama lengkap, alamat email, dan foto profil.',
        'Data diri pembeli: nomor telepon, alamat, dan data identitas yang Anda isi sendiri untuk keperluan pemesanan.',
        'Transaksi: kaveling yang dipesan, SPK, jadwal dan riwayat pembayaran, serta bukti pembayaran yang diunggah.',
        'Perangkat: token notifikasi agar pengingat dan pembaruan bisa dikirim ke ponsel Anda.',
        'Masuk dengan Google: nama, email, dan foto dari akun Google bila Anda memilih cara ini.',
      ],
    },
    {
      heading: 'Untuk apa data dipakai',
      items: [
        'Membuat dan mengamankan akun Anda.',
        'Memproses pemesanan, SPK, dan pembayaran kaveling.',
        'Mengirim pengingat jatuh tempo dan kabar terbaru proyek.',
        'Menghubungi Anda lewat tim pemasaran atau Admin terkait pesanan.',
        'Memperbaiki masalah teknis dan menjaga keamanan aplikasi.',
      ],
    },
    {
      heading: 'Siapa yang dapat melihat data',
      paragraphs: [
        'Data Anda dapat dilihat oleh tim PoliLand yang menangani pesanan Anda (Admin, pemasar, Kepala Pemasaran, dan Pemilik) sesuai kebutuhan tugasnya. Kami tidak menjual data pribadi Anda.',
        'Data disimpan pada penyedia layanan basis data dan penyimpanan terkelola (Supabase). Notifikasi dikirim lewat layanan pengiriman notifikasi dari sistem operasi ponsel.',
      ],
    },
    {
      heading: 'Penyimpanan dan keamanan',
      paragraphs: [
        'Sambungan antara aplikasi dan server memakai enkripsi. Akses data dibatasi menurut peran pengguna. Data disimpan selama akun aktif dan selama diperlukan untuk kewajiban transaksi dan pencatatan.',
      ],
    },
    {
      heading: 'Hak Anda',
      items: [
        'Melihat dan memperbarui data diri lewat halaman Akun.',
        'Meminta penghapusan akun dan data pribadi lewat Pengaturan > Hapus akun, atau lewat halaman kavlingpolilandkairagi.com/hapus-akun. Data transaksi yang wajib kami simpan menurut hukum dapat tetap disimpan.',
        'Menolak notifikasi lewat pengaturan perangkat Anda.',
      ],
    },
    {
      heading: 'Anak di bawah umur',
      paragraphs: ['Aplikasi ini ditujukan untuk pengguna dewasa dan tidak sengaja mengumpulkan data anak di bawah 18 tahun.'],
    },
    {
      heading: 'Perubahan kebijakan',
      paragraphs: ['Bila kebijakan ini berubah, tanggal pembaruan di atas ikut diperbarui. Perubahan penting kami sampaikan lewat aplikasi.'],
    },
    {
      heading: 'Hubungi kami',
      paragraphs: ['Pertanyaan soal privasi dapat dikirim lewat tombol Hubungi kami di halaman Pengaturan atau halaman Kontak.'],
    },
  ],
}

export const TERMS: LegalDoc = {
  title: 'Syarat dan Ketentuan',
  updated: LEGAL_UPDATED,
  intro: 'Dengan membuat akun atau memakai aplikasi PoliLand Kairagi, Anda menyetujui syarat berikut.',
  sections: [
    {
      heading: 'Akun',
      items: [
        'Isi data dengan benar dan perbarui bila berubah.',
        'Jaga kerahasiaan kata sandi. Aktivitas dari akun Anda menjadi tanggung jawab Anda.',
        'Satu orang memakai satu akun.',
      ],
    },
    {
      heading: 'Informasi kaveling',
      paragraphs: [
        'Denah, status, dan harga kaveling dapat berubah. Status Tersedia belum menjamin kaveling terkunci untuk Anda sampai pemesanan atau SPK dikonfirmasi tim PoliLand.',
      ],
    },
    {
      heading: 'Pemesanan dan pembayaran',
      items: [
        'Pemesanan sah setelah SPK disetujui dan pembayaran sesuai ketentuan diterima dan dicatat.',
        'Jadwal dan jumlah pembayaran mengikuti SPK yang Anda setujui.',
        'Pembayaran dilakukan ke rekening resmi PoliLand yang tertera di aplikasi.',
      ],
    },
    {
      heading: 'Penggunaan yang dilarang',
      items: [
        'Memakai data atau identitas orang lain.',
        'Mengunggah bukti pembayaran atau dokumen palsu.',
        'Mengganggu, menyalahgunakan, atau mencoba membobol sistem.',
      ],
    },
    {
      heading: 'Pembatasan tanggung jawab',
      paragraphs: [
        'Kami berusaha menjaga aplikasi tetap tersedia dan akurat, tetapi gangguan jaringan atau pemeliharaan dapat terjadi. Ketentuan jual beli kaveling yang mengikat tertuang dalam SPK dan dokumen perjanjian terkait.',
      ],
    },
    {
      heading: 'Penangguhan akun',
      paragraphs: ['Kami dapat menangguhkan akun yang melanggar syarat ini atau dipakai untuk penipuan.'],
    },
    {
      heading: 'Perubahan syarat',
      paragraphs: ['Syarat dapat diperbarui. Memakai aplikasi setelah pembaruan berarti Anda menyetujui versi terbaru.'],
    },
  ],
}

export const ACCOUNT_DELETION: LegalDoc = {
  title: 'Hapus Akun dan Data',
  updated: LEGAL_UPDATED,
  intro: 'Anda bisa menghapus akun PoliLand Kairagi beserta data pribadi Anda kapan saja, langsung dari aplikasi.',
  sections: [
    {
      heading: 'Cara menghapus akun',
      items: [
        'Buka aplikasi PoliLand Kairagi dan masuk ke akun Anda.',
        'Buka Pengaturan, lalu pilih Hapus akun saya.',
        'Setujui dua konfirmasi yang muncul. Akun langsung dihapus.',
      ],
    },
    {
      heading: 'Tidak bisa masuk aplikasi',
      paragraphs: [
        'Kirim permintaan dari email yang terdaftar ke alamat kontak pengembang yang tercantum di halaman aplikasi Google Play, dengan subjek Hapus Akun. Kami memproses permintaan dalam 14 hari kerja.',
      ],
    },
    {
      heading: 'Data yang dihapus',
      items: [
        'Nama, foto, nomor telepon, WhatsApp, alamat, dan email.',
        'Notifikasi, kavling favorit, riwayat lihat, dan token notifikasi perangkat.',
        'Ulasan, permintaan survei, dan data identitas pelanggan.',
      ],
    },
    {
      heading: 'Data yang tetap disimpan',
      paragraphs: [
        'Catatan transaksi, pembayaran, dan komisi wajib kami simpan sesuai kewajiban pencatatan keuangan. Dokumen SPK (Surat Pemesanan Kaveling) juga tetap disimpan, termasuk nama, kontak, dan alamat yang tercantum di dalamnya saat pemesanan, karena SPK adalah dokumen perjanjian. Catatan transaksi, pembayaran, dan komisi tetap ada tanpa nama dan kontak Anda di akun, sehingga tidak bisa dikaitkan kembali dengan akun Anda.',
      ],
    },
    {
      heading: 'Syarat penghapusan',
      paragraphs: [
        'Akun tidak bisa dihapus selama masih ada pembelian kavling yang berjalan atau, untuk Marketing, komisi yang belum dibayar. Selesaikan atau batalkan dulu, lalu ulangi penghapusan. Akun tim dinonaktifkan oleh Owner.',
      ],
    },
  ],
}
