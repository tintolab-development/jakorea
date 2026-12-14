import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FooterTopMenu } from '@/entities/footer/model/types'

const api = vi.hoisted(() => ({
  get12: vi.fn(),
  updateMenus: vi.fn(),
}))

vi.mock('@/shared/api/generated/site/site-api', () => ({
  getJAKoreaHomepageAdminAPISiteSubset: () => api,
}))

import { saveFooterTopMenusService } from './service'

function menuRow(id: string, version: number, linkUrl: string, isInternal = false): FooterTopMenu {
  return {
    id,
    sortOrder: 1,
    isActive: true,
    name: id,
    isInternal,
    linkUrl,
    version,
  }
}

const BASELINE = [
  menuRow('footer-menu-terms', 1, 'https://a.test'),
  menuRow('footer-menu-privacy', 2, 'https://b.test'),
  menuRow('footer-menu-directions', 3, '', true),
  menuRow('footer-menu-nts-disclosure', 4, 'https://d.test'),
  menuRow('footer-menu-nts-report', 5, 'https://e.test'),
  menuRow('footer-menu-donate', 6, 'https://f.test'),
  menuRow('footer-menu-receipt', 7, 'https://g.test'),
]

describe('saveFooterTopMenusService baselineRows', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    api.updateMenus.mockResolvedValue([])
  })

  it('baselineRows가 있으면 캐시/GET 없이 스냅샷 version으로 PUT한다', async () => {
    const cached = BASELINE.map(row => ({ ...row, version: row.version + 100 }))
    await saveFooterTopMenusService({
      patches: [{ id: 'footer-menu-terms', linkUrl: 'https://changed.test' }],
      cachedRows: cached,
      baselineRows: BASELINE,
    })

    expect(api.get12).not.toHaveBeenCalled()
    expect(api.updateMenus).toHaveBeenCalledOnce()
    const body = api.updateMenus.mock.calls[0]?.[0] as {
      menus?: { menuCode: string; version?: number; externalUrl?: string }[]
    }
    const terms = body?.menus?.find(m => m.menuCode === 'TERMS')
    expect(terms?.version).toBe(1)
    expect(terms?.externalUrl).toBe('https://changed.test')
  })
})