/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import type { SocialLink, SocialLinkChannel } from '@/entities/social-link/model/types'
import { REQUIRED_FIELDS_INCOMPLETE_ALERT } from '@/shared/ui'
import { decideSocialLinkToggleActive } from './toggle-active'
import { socialLinkUrlFormatAlert } from './url-validation'

const CHANNELS: { channel: SocialLinkChannel; name: string }[] = [
  { channel: 'instagram', name: '인스타그램' },
  { channel: 'facebook', name: '페이스북' },
  { channel: 'linkedin', name: '링크드인' },
  { channel: 'naver_blog', name: '네이버 블로그' },
  { channel: 'newsletter', name: '뉴스레터' },
  { channel: 'youtube', name: '유튜브' },
]

function rows(
  activeByChannel: Partial<Record<SocialLinkChannel, boolean>> = {},
  urlByChannel: Partial<Record<SocialLinkChannel, string>> = {},
): SocialLink[] {
  return CHANNELS.map((item, index) => ({
    id: `social-link-${item.channel}`,
    channel: item.channel,
    name: item.name,
    sortOrder: index + 1,
    isActive: activeByChannel[item.channel] ?? true,
    linkUrl: Object.prototype.hasOwnProperty.call(urlByChannel, item.channel)
      ? (urlByChannel[item.channel] ?? '')
      : `https://example.test/${item.channel}`,
    version: index + 1,
    updatedAt: '',
  }))
}

describe('decideSocialLinkToggleActive', () => {
  it('활성 채널이 2개 이상이면 OFF mutation을 허용한다', () => {
    expect(decideSocialLinkToggleActive(rows(), 'social-link-instagram', false)).toEqual({
      type: 'mutate',
      id: 'social-link-instagram',
      isActive: false,
    })
  })

  it('마지막 활성 채널 OFF도 mutation을 허용한다', () => {
    const lastActive = rows({
      instagram: false,
      facebook: false,
      linkedin: false,
      naver_blog: false,
      newsletter: false,
      youtube: true,
    })
    expect(decideSocialLinkToggleActive(lastActive, 'social-link-youtube', false)).toEqual({
      type: 'mutate',
      id: 'social-link-youtube',
      isActive: false,
    })
  })

  it('전체 OFF 이후 정상 URL 채널 ON을 허용한다', () => {
    const allOff = rows({
      instagram: false,
      facebook: false,
      linkedin: false,
      naver_blog: false,
      newsletter: false,
      youtube: false,
    })
    expect(decideSocialLinkToggleActive(allOff, 'social-link-facebook', true)).toEqual({
      type: 'mutate',
      id: 'social-link-facebook',
      isActive: true,
    })
  })

  it('URL이 없는 채널 ON은 차단한다', () => {
    expect(decideSocialLinkToggleActive(rows({ instagram: false }, { instagram: '' }), 'social-link-instagram', true)).toEqual({
      type: 'alert',
      alert: REQUIRED_FIELDS_INCOMPLETE_ALERT,
    })
  })

  it('잘못된 URL 형식 채널 ON은 차단한다', () => {
    expect(
      decideSocialLinkToggleActive(
        rows({ facebook: false }, { facebook: 'ftp://bad.example' }),
        'social-link-facebook',
        true,
      ),
    ).toEqual({
      type: 'alert',
      alert: socialLinkUrlFormatAlert(['페이스북']),
    })
  })

  it('없는 채널 ON은 요청하지 않는다', () => {
    expect(decideSocialLinkToggleActive(rows(), 'missing', true)).toEqual({ type: 'skip' })
  })
})
