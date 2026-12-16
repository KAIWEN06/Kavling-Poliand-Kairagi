import { describe, expect, it } from 'vitest'
import { DASHBOARD_WIDGETS, resolveWidgetRole, widgetsForRole } from '@/config/dashboardWidgets'

describe('widgetsForRole: Beranda Admin', () => {
  it('memberi tiga widget terurut untuk admin', () => {
    const widgets = widgetsForRole('admin', 'beranda-admin')
    expect(widgets.map((widget) => widget.id)).toEqual(['admin-tasks', 'admin-clients', 'admin-activity'])
    expect(widgets.map((widget) => widget.area)).toEqual(['tasks', 'clients', 'activity'])
  })

  it.each(['owner', 'marketing_head', 'marketing', 'client'] as const)('tidak memberi widget Admin ke %s', (role) => {
    expect(widgetsForRole(role, 'beranda-admin')).toEqual([])
  })

  it('admin tidak mendapat widget Owner', () => {
    expect(widgetsForRole('admin', 'beranda-owner')).toEqual([])
  })
})

describe('widgetsForRole: Beranda Client', () => {
  it('memberi tujuh widget terurut dan per area untuk client', () => {
    const widgets = widgetsForRole('client', 'beranda-client')
    expect(widgets.map((widget) => widget.id)).toEqual([
      'client-purchase', 'client-next-payment', 'client-bank', 'client-marketing', 'client-survey', 'client-review', 'client-history',
    ])
    expect(widgets.map((widget) => widget.area)).toEqual(['hero', 'rail', 'rail', 'rail', 'rail', 'rail', 'history'])
  })

  it.each(['owner', 'admin', 'marketing_head', 'marketing'] as const)('tidak memberi widget Client ke %s', (role) => {
    expect(widgetsForRole(role, 'beranda-client')).toEqual([])
  })
})

describe('widgetsForRole: Beranda Kepala Marketing', () => {
  it('memberi tiga widget terurut untuk marketing_head', () => {
    expect(widgetsForRole('marketing_head', 'beranda-head').map((widget) => widget.id)).toEqual(['head-sales-bar', 'head-alerts', 'head-clients'])
  })

  it.each(['owner', 'admin', 'marketing', 'client'] as const)('tidak memberi widget Kepala Marketing ke %s', (role) => {
    expect(widgetsForRole(role, 'beranda-head')).toEqual([])
  })
})

describe('widgetsForRole: Beranda Marketing', () => {
  it('memberi empat widget terurut dan per area untuk marketing', () => {
    const widgets = widgetsForRole('marketing', 'beranda-marketing')
    expect(widgets.map((widget) => widget.id)).toEqual(['marketing-commission', 'marketing-due', 'marketing-clients', 'marketing-activity'])
    expect(widgets.map((widget) => widget.area)).toEqual(['top', 'main', 'main', 'main'])
  })

  it.each(['owner', 'admin', 'marketing_head', 'client'] as const)('tidak memberi widget Marketing ke %s', (role) => {
    expect(widgetsForRole(role, 'beranda-marketing')).toEqual([])
  })
})

describe('widgetsForRole', () => {
  it('memberi widget Beranda Owner terurut untuk owner', () => {
    const ids = widgetsForRole('owner', 'beranda-owner').map((widget) => widget.id)
    expect(ids).toEqual(['owner-pending-spk', 'owner-finance', 'owner-sales-chart', 'owner-latest-sales'])
  })

  it.each(['admin', 'marketing_head', 'marketing', 'client'] as const)('tidak memberi widget Owner ke %s', (role) => {
    expect(widgetsForRole(role, 'beranda-owner')).toEqual([])
  })

  it('mengembalikan daftar kosong bila role belum terbaca', () => {
    expect(widgetsForRole(null, 'beranda-owner')).toEqual([])
    expect(widgetsForRole(undefined, 'beranda-owner')).toEqual([])
  })

  it('memakai id unik', () => {
    const ids = DASHBOARD_WIDGETS.map((widget) => widget.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('resolveWidgetRole', () => {
  it('memakai role dari profil yang sudah terbaca', () => {
    expect(resolveWidgetRole({ role: 'owner' }, false, 'admin')).toBe('owner')
  })

  it('profil terbaca tanpa role tidak diganti role rute', () => {
    expect(resolveWidgetRole({ role: null }, false, 'admin')).toBeNull()
  })

  it('menunggu selama profil masih dimuat', () => {
    expect(resolveWidgetRole(null, true, 'admin')).toBeNull()
  })

  it('profil gagal dimuat: memakai role dari rute yang sudah dijaga router', () => {
    expect(resolveWidgetRole(null, false, 'client')).toBe('client')
  })

  it('mengabaikan role rute yang tidak dikenal atau kosong', () => {
    expect(resolveWidgetRole(null, false, 'superuser')).toBeNull()
    expect(resolveWidgetRole(null, false, undefined)).toBeNull()
  })
})
