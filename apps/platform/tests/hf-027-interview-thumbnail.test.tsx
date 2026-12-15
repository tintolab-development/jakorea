/** @vitest-environment node */
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import defaultThumbnailUrl from '../src/features/impact-story/image/illustration/card-default.png'
import { MethodSection } from '../src/features/talent-donation/ui/method-section'
import {
  isNoThumbnailPlaceholderSize,
  observeRemoteThumbnailUrl,
  resolveRemoteThumbnailUrl,
  type RemoteThumbnailImage,
  type RemoteThumbnailUrlOptions,
} from '../src/shared/hooks/use-remote-thumbnail-url'

type TalentStoryHarness = {
  id: 'im_minjae' | 'lee_daehan'
  layout: 'textFirst' | 'mediaFirst'
  titleLines: string[]
  descriptionLines: string[]
  buttonLabel: string
  href: string | null
  thumbnailUrl: string | undefined
}

const harness = vi.hoisted(() => ({
  stories: [] as TalentStoryHarness[],
}))

vi.mock('../src/features/talent-donation/api/hooks', () => ({
  usePublicTalentSponsorshipView: () => ({
    methodCards: [],
    stories: harness.stories,
    isPending: false,
  }),
}))

function story(
  partial: Partial<TalentStoryHarness> & Pick<TalentStoryHarness, 'id' | 'href'>,
): TalentStoryHarness {
  return {
    layout: partial.id === 'lee_daehan' ? 'mediaFirst' : 'textFirst',
    titleLines: [partial.id],
    descriptionLines: ['설명'],
    buttonLabel: '이야기',
    thumbnailUrl: undefined,
    ...partial,
  }
}

function createFakeImage() {
  const image: RemoteThumbnailImage = {
    onload: null,
    onerror: null,
    src: '',
    naturalWidth: 0,
    naturalHeight: 0,
  }
  return image
}

function inspectUrl(
  url: string | undefined,
  options: RemoteThumbnailUrlOptions,
) {
  const images: RemoteThumbnailImage[] = []
  let placeholderUrl: string | null = null
  const cancel = observeRemoteThumbnailUrl(
    url,
    options,
    next => {
      placeholderUrl = next
    },
    () => {
      const image = createFakeImage()
      images.push(image)
      return image
    },
  )
  return {
    images,
    cancel,
    resolved: () => resolveRemoteThumbnailUrl(url, placeholderUrl),
    completeLast(width: number, height: number) {
      const image = images.at(-1)
      if (!image) throw new Error('image was not created')
      image.naturalWidth = width
      image.naturalHeight = height
      image.onload?.call(image)
    },
    failLast() {
      const image = images.at(-1)
      if (!image) throw new Error('image was not created')
      image.onerror?.call(image)
    },
  }
}

const INTERVIEW_OPTIONS = {
  treatLegacyCardSizeAsPlaceholder: false,
  treatLoadErrorAsMissing: true,
} as const

describe('isNoThumbnailPlaceholderSize', () => {
  it('treats 1×1 as a placeholder for every caller', () => {
    expect(isNoThumbnailPlaceholderSize(1, 1)).toBe(true)
    expect(isNoThumbnailPlaceholderSize(1, 1, INTERVIEW_OPTIONS)).toBe(true)
  })

  it('does not drop a 453×255 image when the interview option is off', () => {
    expect(isNoThumbnailPlaceholderSize(453, 255, INTERVIEW_OPTIONS)).toBe(false)
  })

  it('keeps the legacy 453×255 placeholder for existing impact-story callers', () => {
    expect(isNoThumbnailPlaceholderSize(453, 255)).toBe(true)
    expect(isNoThumbnailPlaceholderSize(453, 255, { treatLegacyCardSizeAsPlaceholder: true })).toBe(
      true,
    )
  })
})

describe('observeRemoteThumbnailUrl after load', () => {
  it('keeps a real thumbnail after load', () => {
    const probe = inspectUrl('https://cdn.example/real.jpg', INTERVIEW_OPTIONS)
    expect(probe.resolved()).toBe('https://cdn.example/real.jpg')
    probe.completeLast(800, 450)
    expect(probe.resolved()).toBe('https://cdn.example/real.jpg')
  })

  it('keeps a 453×255 interview thumbnail after load', () => {
    const probe = inspectUrl('https://cdn.example/card-size.jpg', INTERVIEW_OPTIONS)
    probe.completeLast(453, 255)
    expect(probe.resolved()).toBe('https://cdn.example/card-size.jpg')
  })

  it('still treats 453×255 as a placeholder for the default impact-story path', () => {
    const probe = inspectUrl('https://cdn.example/legacy-card.jpg', {
      treatLegacyCardSizeAsPlaceholder: true,
    })
    probe.completeLast(453, 255)
    expect(probe.resolved()).toBeUndefined()
  })

  it('treats a 1×1 marker as missing', () => {
    const probe = inspectUrl('https://cdn.example/marker.png', INTERVIEW_OPTIONS)
    probe.completeLast(1, 1)
    expect(probe.resolved()).toBeUndefined()
  })

  it('ignores a cancelled previous load when the URL changes', () => {
    let placeholderUrl: string | null = null
    const images: RemoteThumbnailImage[] = []
    const createImage = () => {
      const image = createFakeImage()
      images.push(image)
      return image
    }
    const cancelOld = observeRemoteThumbnailUrl(
      'https://cdn.example/old.jpg',
      INTERVIEW_OPTIONS,
      next => {
        placeholderUrl = next
      },
      createImage,
    )
    cancelOld()
    observeRemoteThumbnailUrl(
      'https://cdn.example/new.jpg',
      INTERVIEW_OPTIONS,
      next => {
        placeholderUrl = next
      },
      createImage,
    )
    const oldImage = images[0]
    if (!oldImage) throw new Error('old image was not created')
    oldImage.naturalWidth = 1
    oldImage.naturalHeight = 1
    oldImage.onload?.call(oldImage)
    expect(placeholderUrl).not.toBe('https://cdn.example/old.jpg')
    expect(resolveRemoteThumbnailUrl('https://cdn.example/new.jpg', placeholderUrl)).toBe(
      'https://cdn.example/new.jpg',
    )
    const newImage = images[1]
    if (!newImage) throw new Error('new image was not created')
    newImage.naturalWidth = 640
    newImage.naturalHeight = 360
    newImage.onload?.call(newImage)
    expect(resolveRemoteThumbnailUrl('https://cdn.example/new.jpg', placeholderUrl)).toBe(
      'https://cdn.example/new.jpg',
    )
  })

  it('treats interview load errors as missing without inspecting the default asset', () => {
    const probe = inspectUrl('https://cdn.example/broken.jpg', INTERVIEW_OPTIONS)
    probe.failLast()
    expect(probe.resolved()).toBeUndefined()
    expect(probe.images).toHaveLength(1)
    expect(probe.images[0]?.src).toBe('https://cdn.example/broken.jpg')
  })

  it('does not treat load errors as missing for existing impact-story callers', () => {
    const probe = inspectUrl('https://cdn.example/broken.jpg', {
      treatLegacyCardSizeAsPlaceholder: true,
    })
    probe.failLast()
    expect(probe.resolved()).toBe('https://cdn.example/broken.jpg')
  })

  it('ignores a cancelled previous error when the URL changes', () => {
    let placeholderUrl: string | null = null
    const images: RemoteThumbnailImage[] = []
    const createImage = () => {
      const image = createFakeImage()
      images.push(image)
      return image
    }
    const cancelOld = observeRemoteThumbnailUrl(
      'https://cdn.example/old.jpg',
      INTERVIEW_OPTIONS,
      next => {
        placeholderUrl = next
      },
      createImage,
    )
    cancelOld()
    observeRemoteThumbnailUrl(
      'https://cdn.example/new.jpg',
      INTERVIEW_OPTIONS,
      next => {
        placeholderUrl = next
      },
      createImage,
    )
    images[0]?.onerror?.call(images[0])
    expect(placeholderUrl).not.toBe('https://cdn.example/old.jpg')
    expect(resolveRemoteThumbnailUrl('https://cdn.example/new.jpg', placeholderUrl)).toBe(
      'https://cdn.example/new.jpg',
    )
  })

  it('updates from a real image to missing and back', () => {
    const live = inspectUrl('https://cdn.example/live.jpg', INTERVIEW_OPTIONS)
    live.completeLast(600, 400)
    expect(live.resolved()).toBe('https://cdn.example/live.jpg')

    const missing = inspectUrl(undefined, INTERVIEW_OPTIONS)
    expect(missing.resolved()).toBeUndefined()

    const restored = inspectUrl('https://cdn.example/restored.jpg', INTERVIEW_OPTIONS)
    restored.completeLast(600, 400)
    expect(restored.resolved()).toBe('https://cdn.example/restored.jpg')
  })
})

describe('MethodSection interview 01·02', () => {
  it('renders each linked story image and keeps an actual 453×255 thumbnail URL', () => {
    harness.stories = [
      story({
        id: 'im_minjae',
        href: '/impact/13',
        thumbnailUrl: 'https://cdn.example/interview-01.jpg',
      }),
      story({
        id: 'lee_daehan',
        href: '/impact/11',
        thumbnailUrl: 'https://cdn.example/interview-02-453.jpg',
      }),
    ]
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MethodSection />
      </MemoryRouter>,
    )
    expect(html).toContain('src="https://cdn.example/interview-01.jpg"')
    expect(html).toContain('src="https://cdn.example/interview-02-453.jpg"')
    expect(html).not.toContain(`src="${defaultThumbnailUrl}"`)
    expect(html).toContain('href="/impact/13"')
    expect(html).toContain('href="/impact/11"')
  })

  it('uses the JA Korea default image when a thumbnail is blank', () => {
    harness.stories = [
      story({ id: 'im_minjae', href: '/impact/13', thumbnailUrl: '   ' }),
      story({ id: 'lee_daehan', href: '/impact/11', thumbnailUrl: undefined }),
    ]
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MethodSection />
      </MemoryRouter>,
    )
    expect(html).toContain(`src="${defaultThumbnailUrl}"`)
    expect(html).not.toContain('src="https://cdn.example')
    expect(html).toContain('href="/impact/13"')
    expect(html).toContain('href="/impact/11"')
  })
})
