/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SocialLink, SocialLinkChannel } from '@/entities/social-link/model/types'
import type { SocialResponse } from '@/shared/api/generated/main/schemas/socialResponse'
import type { SocialUpdateRequest } from '@/shared/api/generated/main/schemas/socialUpdateRequest'

const api = vi.hoisted(() => ({
  list1: vi.fn(),
  update5: vi.fn(),
}))

vi.mock('@/shared/api/generated/main/main-api', () => ({
  getJAKoreaHomepageAdminAPIMainSubset: () => api,
}))

import {
  reorderSocialLinksService,
  saveSocialLinksService,
  setSocialLinkActiveService,
} from './service'

const CHANNELS: { channel: SocialLinkChannel; code: string; name: string }[] = [
  { channel: 'instagram', code: 'INSTAGRAM', name: '인스타그램' },
  { channel: 'facebook', code: 'FACEBOOK', name: '페이스북' },
  { channel: 'linkedin', code: 'LINKEDIN', name: '링크드인' },
  { channel: 'naver_blog', code: 'NAVER_BLOG', name: '네이버 블로그' },
  { channel: 'newsletter', code: 'NEWSLETTER', name: '뉴스레터' },
  { channel: 'youtube', code: 'YOUTUBE', name: '유튜브' },
]

function domainRows(
  activeByChannel: Partial<Record<SocialLinkChannel, boolean>> = {},
  urlByChannel: Partial<Record<SocialLinkChannel, string>> = {},
): SocialLink[] {
  return CHANNELS.map((item, index) => ({
    id: `social-link-${item.channel}`,
    channel: item.channel,
    name: item.name,
    sortOrder: index + 1,
    isActive: activeByChannel[item.channel] ?? true,
    linkUrl: urlByChannel[item.channel] ?? `https://example.test/${item.channel}`,
    version: index + 10,
    updatedAt: '',
  }))
}

function echoUpdate(body: SocialUpdateRequest): SocialResponse[] {
  return body.items.map(item => ({
    channelCode: item.channelCode,
    channelName: CHANNELS.find(row => row.code === item.channelCode)?.name,
    externalUrl: item.externalUrl,
    enabled: item.enabled,
    displayOrder: item.displayOrder,
    version: item.version,
  }))
}

describe('setSocialLinkActiveService all-inactive policy', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    api.update5.mockImplementation(async (body: SocialUpdateRequest) => echoUpdate(body))
  })

  it('활성 채널이 2개 이상일 때 OFF PUT을 보낸다', async () => {
    const cached = domainRows({ newsletter: false, youtube: false })
    await setSocialLinkActiveService('social-link-instagram', false, cached)

    expect(api.list1).not.toHaveBeenCalled()
    expect(api.update5).toHaveBeenCalledOnce()
    const body = api.update5.mock.calls[0]?.[0] as SocialUpdateRequest
    expect(body.items).toHaveLength(6)
    expect(body.items.find(item => item.channelCode === 'INSTAGRAM')?.enabled).toBe(false)
    expect(body.items.filter(item => item.enabled)).toHaveLength(3)
  })

  it('마지막 활성 채널 OFF도 PUT하고 6개 모두 미사용으로 저장한다', async () => {
    const cached = domainRows({
      instagram: false,
      facebook: false,
      linkedin: false,
      naver_blog: false,
      newsletter: false,
      youtube: true,
    })
    const result = await setSocialLinkActiveService('social-link-youtube', false, cached)

    expect(api.update5).toHaveBeenCalledOnce()
    const body = api.update5.mock.calls[0]?.[0] as SocialUpdateRequest
    expect(body.items.every(item => item.enabled === false)).toBe(true)
    expect(body.items.map(item => item.channelCode)).toEqual(CHANNELS.map(item => item.code))
    expect(body.items.map(item => item.displayOrder)).toEqual([1, 2, 3, 4, 5, 6])
    expect(body.items.map(item => item.version)).toEqual([10, 11, 12, 13, 14, 15])
    expect(result.every(row => row.isActive === false)).toBe(true)
  })

  it('전체 OFF 이후 정상 URL 채널을 다시 ON한다', async () => {
    const cached = domainRows({
      instagram: false,
      facebook: false,
      linkedin: false,
      naver_blog: false,
      newsletter: false,
      youtube: false,
    })
    await setSocialLinkActiveService('social-link-facebook', true, cached)

    const body = api.update5.mock.calls[0]?.[0] as SocialUpdateRequest
    expect(body.items.find(item => item.channelCode === 'FACEBOOK')?.enabled).toBe(true)
    expect(body.items.filter(item => item.enabled)).toHaveLength(1)
  })

  it('존재하지 않는 채널 ID는 PUT하지 않고 예외를 던진다', async () => {
    await expect(setSocialLinkActiveService('missing', false, domainRows())).rejects.toThrow(
      'Social link not found: missing',
    )
    expect(api.update5).not.toHaveBeenCalled()
  })

  it('레거시 빈 URL OFF 채널은 순수 토글에서 externalUrl을 생략한다', async () => {
    const cached = domainRows(
      { facebook: false },
      { facebook: '' },
    )
    await setSocialLinkActiveService('social-link-instagram', false, cached)

    const body = api.update5.mock.calls[0]?.[0] as SocialUpdateRequest
    const facebook = body.items.find(item => item.channelCode === 'FACEBOOK')
    expect(facebook?.enabled).toBe(false)
    expect(facebook?.externalUrl).toBeUndefined()
    expect(facebook?.version).toBe(11)
    expect(body.items).toHaveLength(6)
  })
})

describe('reorderSocialLinksService contract', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    api.update5.mockImplementation(async (body: SocialUpdateRequest) => echoUpdate(body))
  })

  it('순서 변경도 6개 ID·version을 보존하고 즉시 PUT한다', async () => {
    const cached = domainRows({ youtube: false }, { youtube: '' })
    const reversed = [...cached].reverse().map(row => row.id)
    await reorderSocialLinksService(reversed, cached)

    const body = api.update5.mock.calls[0]?.[0] as SocialUpdateRequest
    expect(body.items.map(item => item.channelCode)).toEqual(
      [...CHANNELS].reverse().map(item => item.code),
    )
    expect(body.items.map(item => item.displayOrder)).toEqual([1, 2, 3, 4, 5, 6])
    expect(body.items.find(item => item.channelCode === 'YOUTUBE')?.externalUrl).toBeUndefined()
    expect(body.items.find(item => item.channelCode === 'YOUTUBE')?.version).toBe(15)
  })
})

describe('saveSocialLinksService contract', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    api.update5.mockImplementation(async (body: SocialUpdateRequest) => echoUpdate(body))
  })

  it('전체 OFF 상태에서도 6채널 URL 패치를 PUT한다', async () => {
    const cached = domainRows({
      instagram: false,
      facebook: false,
      linkedin: false,
      naver_blog: false,
      newsletter: false,
      youtube: false,
    })
    await saveSocialLinksService(
      cached.map(row => ({ id: row.id, linkUrl: `https://saved.test/${row.channel}` })),
      cached,
    )

    const body = api.update5.mock.calls[0]?.[0] as SocialUpdateRequest
    expect(body.items.every(item => item.enabled === false)).toBe(true)
    expect(body.items.map(item => item.externalUrl)).toEqual(
      CHANNELS.map(item => `https://saved.test/${item.channel}`),
    )
  })
})
