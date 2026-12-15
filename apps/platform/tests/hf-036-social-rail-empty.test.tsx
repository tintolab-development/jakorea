/** @vitest-environment node */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { mergePublicMainWithFallback } from '../src/features/home/lib/map-public-main'
import type { HomeMainFallback } from '../src/features/home/lib/view'

const homeMain = vi.hoisted(() => ({
  socialLinks: [] as Array<{
    label: string
    href: string
    iconUrl: string
    channelCode: string
  }>,
}))

vi.mock('../src/features/home/api/use-home-main', () => ({
  useHomeMain: () => homeMain,
}))

vi.mock('../src/features/home/ui/social-rail.module.css', () => ({
  default: {
    rail: 'rail',
    railInitial: 'railInitial',
    railBlur: 'railBlur',
    link: 'link',
    icon: 'icon',
  },
}))

import { SocialRail } from '../src/features/home/ui/social-rail'

const fallback: HomeMainFallback = {
  strips: [],
  heroes: [],
  educationTitle: 'edu',
  programs: [],
  youtubeUrl: '',
  impactTitle: 'impact',
  featuredStory: null,
  performanceTitle: 'perf',
  stats: [
    { label: 'a', value: '1', unit: '' },
    { label: 'b', value: '2', unit: '' },
    { label: 'c', value: '3', unit: '' },
  ],
  highlight: null,
  performanceBottomText: null,
  partnerRows: [],
  donationTitle: 'donate',
  donationCta1: { label: '개인후원 시작하기', href: '/support/individual', external: false },
  donationCta2: { label: '기업후원 문의하기', href: '/support/corporate', external: false },
  socialLinks: [
    {
      channelCode: 'INSTAGRAM',
      label: 'JA Korea 인스타그램',
      href: 'https://www.instagram.com/',
      iconUrl: '/ig.svg',
    },
  ],
  popups: [],
}

describe('public main empty socialLinks does not revive mock', () => {
  it('remote [] keeps socialLinks empty', () => {
    const view = mergePublicMainWithFallback({ socialLinks: [] }, fallback)
    expect(view.source).toBe('remote')
    expect(view.socialLinks).toEqual([])
    expect(view.socialLinks.some(link => link.href === 'https://www.instagram.com/')).toBe(false)
  })

  it('omitted socialLinks stays empty', () => {
    const view = mergePublicMainWithFallback({}, fallback)
    expect(view.source).toBe('remote')
    expect(view.socialLinks).toEqual([])
  })

  it('maps an active remote channel', () => {
    const view = mergePublicMainWithFallback(
      {
        socialLinks: [
          {
            channelCode: 'INSTAGRAM',
            channelName: 'JA Korea 인스타그램',
            externalUrl: 'https://www.instagram.com/jakorea_official/',
            displayOrder: 1,
          },
        ],
      },
      fallback,
    )
    expect(view.socialLinks).toEqual([
      {
        channelCode: 'INSTAGRAM',
        label: 'JA Korea 인스타그램',
        href: 'https://www.instagram.com/jakorea_official/',
        iconUrl: '/ig.svg',
      },
    ])
  })
})

describe('SocialRail empty remote list', () => {
  it('빈 목록이면 소셜 레일 영역을 렌더하지 않는다', () => {
    homeMain.socialLinks = []
    expect(renderToStaticMarkup(createElement(SocialRail))).toBe('')
  })

  it('활성 채널이 있으면 레일을 렌더한다', () => {
    homeMain.socialLinks = [
      {
        channelCode: 'INSTAGRAM',
        label: 'JA Korea 인스타그램',
        href: 'https://www.instagram.com/jakorea_official/',
        iconUrl: '/ig.svg',
      },
    ]
    const html = renderToStaticMarkup(createElement(SocialRail))
    expect(html).toContain('JA Korea 소셜 미디어')
    expect(html).toContain('https://www.instagram.com/jakorea_official/')
    expect(html).not.toContain('https://www.instagram.com/</')
  })
})
