// Hapus akun milik sendiri (syarat Google Play: hapus akun dan data dari dalam aplikasi).
//
// Alur:
// 1. Verifikasi token; hanya akun Client dan Marketing yang boleh menghapus dirinya sendiri.
//    Akun tim (Owner, Admin, Kepala Marketing) dikelola Owner lewat manage-team-user.
// 2. Tolak bila masih ada kewajiban aktif (pembelian berjalan atau komisi belum dibayar).
// 3. Foto profil dan foto ulasan dihapus dari Storage. Data pribadi dibersihkan dari tabel yang
//    tidak wajib disimpan, dan salinan identitas di SPK dianonimkan.
// 4. Coba hapus permanen. Bila catatan keuangan wajib simpan masih mengacu ke profil
//    (foreign key), akun dianonimkan dan ditutup permanen; hanya identitas yang dihapus.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
if (!supabaseUrl || !serviceRoleKey) throw new Error('Supabase server configuration is incomplete.')

const admin = createClient(supabaseUrl, serviceRoleKey)

const origins = (Deno.env.get('CORS_ORIGINS') || '*').split(',').map((v) => v.trim()).filter(Boolean)

function corsHeaders(request: Request) {
  const requestOrigin = request.headers.get('Origin') || ''
  const origin = origins.includes('*') ? '*' : origins.includes(requestOrigin) ? requestOrigin : origins[0] || '*'
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function reply(request: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(request), 'Content-Type': 'application/json; charset=utf-8' },
  })
}

const SELF_DELETE_ROLES = ['client', 'marketing']

async function wipe(table: string, column: string, id: string) {
  const { error } = await admin.from(table).delete().eq(column, id)
  if (error) console.error(`delete-account: gagal bersihkan ${table}:`, error.message)
}

// File pribadi di Storage tersimpan di folder bernama id pengguna. Bukti bayar dan dokumen
// SPK sengaja tidak disentuh (catatan transaksi wajib simpan). Folder bersarang ikut dihapus.
const PERSONAL_BUCKETS = ['client-avatars', 'review-photos']

async function collectFiles(bucket: string, folder: string, depth = 0): Promise<string[]> {
  const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 1000 })
  if (error) throw error
  const paths: string[] = []
  for (const item of data || []) {
    // Berkas punya id; subfolder tidak.
    if (item.id) paths.push(`${folder}/${item.name}`)
    else if (depth < 3) paths.push(...await collectFiles(bucket, `${folder}/${item.name}`, depth + 1))
  }
  return paths
}

async function wipeStorage(userId: string) {
  for (const bucket of PERSONAL_BUCKETS) {
    const paths = await collectFiles(bucket, userId)
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100))
      if (error) throw error
    }
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) })
  if (request.method !== 'POST') return reply(request, { error: 'Method Not Allowed' }, 405)

  try {
    const token = request.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
    if (!token) return reply(request, { error: 'Sesi login tidak valid.' }, 401)

    const { data: auth, error: authError } = await admin.auth.getUser(token)
    if (authError || !auth.user) return reply(request, { error: 'Sesi login tidak valid.' }, 401)
    const userId = auth.user.id

    let body: Record<string, unknown> = {}
    try { body = await request.json() } catch { /* body kosong ditolak di bawah */ }
    if (body.confirm !== true) return reply(request, { error: 'Konfirmasi penghapusan wajib.' }, 400)

    const { data: profile, error: profileError } = await admin
      .from('profiles').select('role').eq('id', userId).maybeSingle()
    if (profileError) throw profileError
    if (!profile) return reply(request, { error: 'Akun tidak ditemukan.' }, 404)

    if (!SELF_DELETE_ROLES.includes(profile.role)) {
      return reply(request, { error: 'Akun tim tidak bisa dihapus sendiri. Minta Owner menonaktifkan akun Anda.' }, 403)
    }

    // Kewajiban aktif yang harus selesai dulu.
    const { data: customers } = await admin.from('customers').select('id').eq('user_id', userId)
    const customerIds = (customers || []).map((c: { id: number }) => c.id)

    if (customerIds.length) {
      // Booking berjalan, atau pembelian (Sold) yang masih punya sisa tagihan/cicilan.
      const { data: open, error: openError } = await admin
        .from('v_transaction_payment_summary')
        .select('transaction_id, transaction_status, remaining_balance')
        .in('customer_id', customerIds)
        .neq('transaction_status', 'Cancelled')
      if (openError) throw openError
      const hasOpen = (open || []).some((t: { transaction_status: string; remaining_balance: number }) =>
        t.transaction_status === 'Booking' || Number(t.remaining_balance) > 0)
      if (hasOpen) {
        return reply(request, { error: 'Anda masih punya pembelian kavling yang belum lunas atau belum selesai. Selesaikan atau batalkan dulu sebelum menghapus akun.' }, 409)
      }

      const { count: spkOpen, error: spkError } = await admin
        .from('spk_requests').select('id', { count: 'exact', head: true })
        .in('customer_id', customerIds).in('status', ['Submitted', 'Under Review'])
      if (spkError) throw spkError
      if (spkOpen) {
        return reply(request, { error: 'Pengajuan SPK Anda masih diproses. Tunggu selesai atau batalkan dulu sebelum menghapus akun.' }, 409)
      }
    }

    if (profile.role === 'marketing') {
      const { count } = await admin
        .from('marketing_commissions').select('id', { count: 'exact', head: true })
        .eq('marketing_id', userId).in('status', ['Pending', 'Eligible', 'Processing'])
      if (count) {
        return reply(request, { error: 'Masih ada komisi yang belum dibayar. Hubungi admin untuk menyelesaikannya sebelum menghapus akun.' }, 409)
      }
    }

    // Foto profil dan foto ulasan. Gagal di sini menghentikan proses sebelum ada yang terhapus
    // permanen, jadi pengguna cukup mencoba lagi.
    await wipeStorage(userId)

    // Data pribadi yang tidak wajib disimpan.
    await Promise.all([
      wipe('device_tokens', 'user_id', userId),
      wipe('notifications', 'recipient_id', userId),
      wipe('notification_preferences', 'user_id', userId),
      wipe('client_favorite_lots', 'user_id', userId),
      wipe('client_lot_views', 'user_id', userId),
      wipe('verified_phones', 'user_id', userId),
      wipe('phone_otp_challenges', 'user_id', userId),
      wipe('survey_requests', 'client_id', userId),
      wipe('customer_reviews', 'client_id', userId),
    ])

    // Data pelanggan yang tersisa (dipakai catatan transaksi) dianonimkan.
    if (customerIds.length) {
      for (const id of customerIds) await wipe('customer_identities', 'customer_id', String(id))

      // SPK menyimpan salinan nama, telepon, email, dan alamat saat pengajuan. Salinan itu juga
      // data pribadi, jadi dianonimkan. Kolom nama, telepon, dan alamat tidak boleh kosong,
      // maka diisi penanda. Nomor SPK, kavling, dan nilai transaksi tidak berubah.
      const { error: spkSnapshotError } = await admin.from('spk_requests').update({
        customer_full_name: 'Akun Dihapus',
        customer_phone: '-',
        customer_email: null,
        customer_address: '-',
      }).in('customer_id', customerIds)
      if (spkSnapshotError) throw spkSnapshotError

      // Trigger prevent_customer_email_removal melarang email dikosongkan, jadi diganti
      // penanda unik. Baris pelanggan tetap ada agar transaksi dan SPK tetap valid.
      for (const id of customerIds) {
        const { error } = await admin.from('customers').update({
          full_name: 'Akun Dihapus', phone: null, whatsapp_phone: null,
          email: `deleted-customer-${id}@deleted.invalid`, address: null,
          notes: null, street_address: null, village_name: null, district_name: null, city_name: null,
          province_name: null, village_code: null, district_code: null, city_code: null, province_code: null,
          user_id: null,
        }).eq('id', id)
        // Hentikan sebelum akun dihapus agar tidak ada data pribadi yang tertinggal tanpa pemilik.
        if (error) throw error
      }
    }

    // Percobaan 1: hapus permanen.
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId)
    if (!deleteError) return reply(request, { mode: 'deleted' })

    // Percobaan 2: catatan keuangan masih mengacu ke profil. Anonimkan dan tutup akun.
    console.warn('delete-account: hapus permanen ditolak, memakai anonimisasi:', deleteError.message)
    await admin.from('marketing_profiles').update({
      phone: null, whatsapp_phone: null, address: null, photo_url: null, notes: null, is_active: false,
    }).eq('user_id', userId)
    await admin.from('profiles').update({ full_name: 'Akun Dihapus', avatar_url: null }).eq('id', userId)

    const { error: closeError } = await admin.auth.admin.updateUserById(userId, {
      email: `deleted-${userId}@deleted.invalid`,
      phone: '',
      user_metadata: {},
      ban_duration: '876000h',
    })
    if (closeError) throw closeError

    return reply(request, { mode: 'anonymized' })
  } catch (error) {
    console.error('delete-account:', error instanceof Error ? error.message : error)
    return reply(request, { error: 'Terjadi kesalahan pada server.' }, 500)
  }
})
