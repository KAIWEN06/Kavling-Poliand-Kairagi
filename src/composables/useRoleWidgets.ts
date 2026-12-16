import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useCurrentUser } from '@/composables/useCurrentUser'
import { resolveWidgetRole, widgetsForRole, type DashboardId } from '@/config/dashboardWidgets'

/**
 * Widget Beranda untuk pengguna yang sedang login. `roleLoading` true selama profil belum terbaca,
 * dipakai halaman untuk menampilkan skeleton agar tidak ada widget yang salah sempat muncul.
 */
export function useRoleWidgets(dashboard: DashboardId) {
  const { profile, loading } = useCurrentUser()
  const route = useRoute()

  const roleLoading = computed(() => !profile.value && loading.value)
  const role = computed(() => resolveWidgetRole(profile.value, loading.value, route.meta.role))
  const widgets = computed(() => widgetsForRole(role.value, dashboard))
  const hasWidgets = computed(() => widgets.value.length > 0)

  /** Widget pada satu area grid, sesuai field `area` di registri. */
  function widgetsIn(area: string) {
    return computed(() => widgets.value.filter((widget) => widget.area === area))
  }

  return { roleLoading, role, widgets, hasWidgets, widgetsIn }
}
