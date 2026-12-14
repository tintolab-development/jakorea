import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  get12: vi.fn(),
  updatePartner: vi.fn(),
}))

vi.mock('@/shared/api/generated/site/site-api', () => ({
  getJAKoreaHomepageAdminAPISiteSubset: () => api,
}))

vi.mock('./upload-footer-assets', () => ({
  uploadFooterPartnerLogoAsset: vi.fn(),
}))

import { saveFooterRelatedLogoService } from './service'

describe('saveFooterRelatedLogoService', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    api.updatePartner.mockResolvedValue({
      partnerId: 2,
      enabled: true,
      organizationName: '기관',
      displayOrder: 2,
      version: 8,
      logo: { assetId: 55, publicUrl: 'https://logo' },
    })
  })

  it('요청 본문에 input version·partnerId를 쓰고 목록 GET을 하지 않는다', async () => {
    await saveFooterRelatedLogoService({
      id: 'footer-logo-2',
      partnerId: 2,
      version: 5,
      isActive: true,
      name: '기관',
      linkUrl: 'https://partner.test',
      logoUrl: 'https://logo',
      logoAssetId: 55,
    })

    expect(api.get12).not.toHaveBeenCalled()
    expect(api.updatePartner).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ version: 5, logoAssetId: 55 }),
    )
  })
})