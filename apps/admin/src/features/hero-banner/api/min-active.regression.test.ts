/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HeroBannerMinActiveError, type HeroBanner } from '@/entities/hero-banner/model/types'

const api = vi.hoisted(() => ({
  list4: vi.fn(),
  toggle3: vi.fn(),
}))

vi.mock('@/shared/api/generated/main/main-api', () => ({
  getJAKoreaHomepageAdminAPIMainSubset: () => api,
}))

import { setHeroBannerActiveService } from './service'

function banner(id: string, isActive: boolean): HeroBanner {
  return {
    id,
    sortOrder: Number(id),
    isActive,
    imageUrl: `/hero-${id}.png`,
    imageAssetId: Number(id),
    version: 1,
    topText: '',
    mainTitle: `hero ${id}`,
    bottomText: '',
    linkUrl: '',
    createdAt: '',
    updatedAt: '',
  }
}

describe('hero banner min-active policy regression', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('마지막 활성 히어로 배너 OFF는 기존처럼 차단한다', async () => {
    await expect(
      setHeroBannerActiveService('1', false, [banner('1', true), banner('2', false)]),
    ).rejects.toBeInstanceOf(HeroBannerMinActiveError)
    expect(api.toggle3).not.toHaveBeenCalled()
  })
})
