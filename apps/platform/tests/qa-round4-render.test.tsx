/** @vitest-environment node */
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { WHY_CARDS } from '../src/features/corporate-donation/lib/constants'
import {
  overlayCorporateProcessSteps,
  overlayCorporateWhyCards,
} from '../src/features/corporate-donation/lib/overlay'
import defaultThumbnailUrl from '../src/features/impact-story/image/illustration/card-default.png'
import { overlayTalentStories } from '../src/features/talent-donation/lib/overlay'
import whyStyles from '../src/features/corporate-donation/ui/why-section.module.css'
import { WhySection } from '../src/features/corporate-donation/ui/why-section'
import { MethodSection } from '../src/features/talent-donation/ui/method-section'

const harness = vi.hoisted(() => ({
  whyCards: [
    {
      id: 'global_expansion' as const,
      badge: '글로벌 확장성',
      titleLines: ['100여개 국가'],
      description: '첫째 줄\n\n둘째 줄',
    },
    {
      id: 'transparent_ops' as const,
      badge: '최고 수준의 투명성',
      titleLines: ['투명한 조직운영'],
      description: '투명 한 줄\n다음 줄',
    },
    {
      id: 'verified_impact' as const,
      badge: '검증된 임팩트',
      titleLines: ['10만명 이상'],
      description: '검증\n마지막',
    },
  ],
  stories: [
    {
      id: 'im_minjae' as const,
      layout: 'textFirst' as const,
      titleLines: ['받은 기회를'],
      descriptionLines: ['설명'],
      buttonLabel: '이야기 1',
      href: '/impact/13',
      thumbnailUrl: 'https://cdn.example/interview-01.jpg',
    },
    {
      id: 'lee_daehan' as const,
      layout: 'mediaFirst' as const,
      titleLines: ['함께 성장'],
      descriptionLines: ['설명 2'],
      buttonLabel: '이야기 2',
      href: '/impact/11',
      thumbnailUrl: undefined as string | undefined,
    },
  ],
}))

vi.mock('../src/features/corporate-donation/api/hooks', () => ({
  usePublicCorporateSponsorshipView: () => ({
    whyCards: harness.whyCards,
    isPending: false,
  }),
}))

vi.mock('../src/features/talent-donation/api/hooks', () => ({
  usePublicTalentSponsorshipView: () => ({
    methodCards: [],
    stories: harness.stories,
    isPending: false,
  }),
}))

describe('corporate why-card descriptions', () => {
  it('keeps admin line breaks and only falls back for an empty or exact legacy sentence', () => {
    const live = overlayCorporateWhyCards([
      {
        code: 'GLOBAL_SCALE',
        description: '1JA 글로벌 네트워크를 통한 교육 프로그램 확장\n2',
        displayOrder: 1,
      },
      {
        code: 'TRANSPARENCY',
        description: 'JA Worldwide 기준에 따른 투명한 조직 운영 체계1\r\n2',
        displayOrder: 2,
      },
      {
        code: 'PROVEN_IMPACT',
        description: '연간 청소년 교육으로 이어온 10년 이상의 장기 파트너십1\n\n2',
        displayOrder: 3,
      },
    ])
    expect(live.map(card => card.description)).toEqual([
      '1JA 글로벌 네트워크를 통한 교육 프로그램 확장\n2',
      'JA Worldwide 기준에 따른 투명한 조직 운영 체계1\n2',
      '연간 청소년 교육으로 이어온 10년 이상의 장기 파트너십1\n\n2',
    ])

    expect(
      overlayCorporateWhyCards([
        { code: 'GLOBAL_SCALE', description: '글로벌 네트워크를 통한 사업 확장', displayOrder: 1 },
      ])[0]?.description,
    ).toBe(WHY_CARDS[0]?.description)
    expect(
      overlayCorporateWhyCards([
        { code: 'GLOBAL_SCALE', description: '글로벌 네트워크를 통한\n사업 확장', displayOrder: 1 },
      ])[0]?.description,
    ).toBe('글로벌 네트워크를 통한\n사업 확장')
    expect(
      overlayCorporateWhyCards([
        { code: 'GLOBAL_SCALE', description: '글로벌  네트워크를 통한 사업 확장', displayOrder: 1 },
      ])[0]?.description,
    ).toBe('글로벌  네트워크를 통한 사업 확장')
    expect(
      overlayCorporateWhyCards([
        {
          code: 'GLOBAL_SCALE',
          description: '글로벌 네트워크를 통한\r\n\r\n사업 확장',
          displayOrder: 1,
        },
      ])[0]?.description,
    ).toBe('글로벌 네트워크를 통한\n\n사업 확장')
    expect(
      overlayCorporateWhyCards([
        { code: 'TRANSPARENCY', description: '   \n\t', displayOrder: 2 },
      ])[1]?.description,
    ).toBe(WHY_CARDS[1]?.description)
    expect(
      overlayCorporateWhyCards([
        {
          code: 'PROVEN_IMPACT',
          description: '10년 이상 이어온 파트너십을 통한 누적 교육 인원',
          displayOrder: 3,
        },
      ])[2]?.description,
    ).toBe(WHY_CARDS[2]?.description)
    expect(overlayCorporateWhyCards(undefined).map(card => card.description)).toEqual(
      WHY_CARDS.map(card => card.description),
    )
    expect(
      overlayCorporateProcessSteps([
        { stepNumber: 1, title: '1. 제안', description: '파트너십 문의' },
      ])[0]?.descriptions,
    ).toEqual(['JA Korea에 파트너십 문의'])
  })
})

describe('talent interview thumbnails', () => {
  it('maps each linked post thumbnail and leaves a blank thumbnail unset', () => {
    const interview01 =
      'https://d388j6f4woncqy.cloudfront.net/homepage/assets/2026/10/22/impact_story_attachment/4848d2d6-dc80-4a79-9a29-4b0ac45336da.jpg'
    const interview02 = 'https://d388j6f4woncqy.cloudfront.net/local/seed/impact-story-card-minjae.png'
    const stories = overlayTalentStories([
      { id: 'interview_01', linkedStoryId: 13, thumbnailUrl: interview01 },
      { id: 'interview_02', linkedStoryId: 11, thumbnailUrl: interview02 },
    ])
    expect(stories[0]).toMatchObject({ href: '/impact/13', thumbnailUrl: interview01 })
    expect(stories[1]).toMatchObject({ href: '/impact/11', thumbnailUrl: interview02 })
    expect(stories[0]?.thumbnailUrl).not.toBe(stories[1]?.thumbnailUrl)

    const blank = overlayTalentStories([
      { id: 'interview_01', linkedStoryId: 13, thumbnailUrl: '  \n' },
    ])
    expect(blank[0]?.thumbnailUrl).toBeUndefined()
    expect(blank[0]?.href).toBe('/impact/13')
    expect(blank[1]?.href).toBeNull()
  })
})

describe('QA round 4 homepage render', () => {
  it('keeps corporate metric description line breaks in the card text', () => {
    const css = readFileSync(
      new URL('../src/features/corporate-donation/ui/why-section.module.css', import.meta.url),
      'utf8',
    )
    expect(css).toMatch(/\.cardTitle,\s*\.cardDescription\s*\{[^}]*white-space:\s*pre-wrap/s)

    const html = renderToStaticMarkup(<WhySection />)
    expect(html).toContain(whyStyles.cardDescription)
    expect(html).toContain('첫째 줄\n\n둘째 줄')
    expect(html).toContain('투명 한 줄\n다음 줄')
    expect(html).toContain('검증\n마지막')
    expect(html.match(new RegExp(whyStyles.cardDescription, 'g'))).toHaveLength(3)
  })

  it('uses each interview thumbnail and falls back when the post has none', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MethodSection />
      </MemoryRouter>,
    )
    expect(html).toContain('src="https://cdn.example/interview-01.jpg"')
    expect(html).toContain(`src="${defaultThumbnailUrl}"`)
    expect(html).toContain('href="/impact/13"')
    expect(html).toContain('href="/impact/11"')
    expect(html).not.toContain('src="https://cdn.example/interview-02.jpg"')
  })
})
