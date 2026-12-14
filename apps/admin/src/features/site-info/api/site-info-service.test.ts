import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  get1: vi.fn(),
  update1: vi.fn(),
}))

vi.mock('@/shared/api/generated/site/site-api', () => ({
  getJAKoreaHomepageAdminAPISiteSubset: () => api,
}))

vi.mock('./upload-site-assets', () => ({
  uploadSiteOgImageAsset: vi.fn(),
  uploadSiteFaviconAsset: vi.fn(),
}))

import { saveSiteInfoService } from './service'

describe('saveSiteInfoService', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    api.update1.mockResolvedValue({
      siteName: 'JA',
      seoMetaDescription: 'desc',
      version: 99,
      ogImage: { assetId: 10, publicUrl: 'https://og' },
      favicon: { assetId: 11, publicUrl: 'https://fav' },
    })
  })

  it('PUT에 편집 시작 version·스냅샷 asset id를 사용한다 (GET/cache 미참조)', async () => {
    await saveSiteInfoService({
      siteName: ' JA ',
      siteDescription: '소개',
      ogImageUrl: 'https://og',
      ogAssetId: 10,
      faviconUrl: 'https://fav',
      faviconAssetId: 11,
      version: 3,
    })

    expect(api.get1).not.toHaveBeenCalled()
    expect(api.update1).toHaveBeenCalledWith(
      expect.objectContaining({
        version: 3,
        ogAssetId: 10,
        faviconAssetId: 11,
        siteName: 'JA',
      }),
    )
  })
})