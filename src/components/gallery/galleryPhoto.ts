import type { ViewerPhoto } from './PhotoViewer.vue'

export interface GalleryRow {
  id: string
  title: string
  category: string | null
  description?: string | null
  image_url: string
  created_at?: string
}

export interface GalleryPhoto extends ViewerPhoto {
  row: GalleryRow
}

const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

/** Satu bentuk data foto untuk kartu Galeri, cuplikan Beranda, dan penampil. */
export const toGalleryPhoto = (row: GalleryRow): GalleryPhoto => ({
  id: row.id,
  title: row.title,
  description: row.description?.trim() || '',
  // Spasi berlebih dirapikan agar satu kategori tidak pecah jadi dua filter.
  category: row.category?.trim().replace(/\s+/g, ' ') || 'Umum',
  dateLabel: row.created_at ? dateFormat.format(new Date(row.created_at)) : '',
  image: row.image_url,
  row,
})
