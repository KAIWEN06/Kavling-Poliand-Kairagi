import { supabase } from '@/services/config/supabase'

export interface MarketingContact {
  id: string
  full_name: string | null
  email: string | null
  employee_code: string | null
  phone: string | null
  whatsapp_phone: string | null
  photo_url: string | null
  join_date: string | null
  is_active: boolean
  address: string | null
  country_code: string | null
  country_name: string | null
  province_name: string | null
  city_name: string | null
  district_name: string | null
  village_name: string | null
  street_address: string | null
}

/** Data diri dan kontak pemasar. Server hanya mengisi untuk Kepala Pemasaran, Admin, dan Pemilik. */
export async function getMarketingDirectory(id?: string): Promise<MarketingContact[]> {
  const { data, error } = await supabase.rpc('get_marketing_directory', id ? { p_id: id } : {})
  if (error) throw new Error(error.message || 'Data pemasar gagal dimuat.')
  return (data ?? []) as MarketingContact[]
}
