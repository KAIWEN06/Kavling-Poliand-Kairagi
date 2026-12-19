import { ref, watch } from 'vue'

const KEY = 'poliland.sidebar.collapsed'

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

/* State bersama: satu sumber untuk semua halaman. Kelas di <html> mengubah --sidebar-w. */
const collapsed = ref(read())

function apply(value: boolean) {
  document.documentElement.classList.toggle('sidebar-collapsed', value)
}

apply(collapsed.value)

watch(collapsed, (value) => {
  apply(value)
  try {
    localStorage.setItem(KEY, value ? '1' : '0')
  } catch {
    /* penyimpanan tidak tersedia: state tetap berlaku selama sesi */
  }
})

export function useSidebarCollapse() {
  return {
    collapsed,
    toggle: () => { collapsed.value = !collapsed.value },
  }
}
