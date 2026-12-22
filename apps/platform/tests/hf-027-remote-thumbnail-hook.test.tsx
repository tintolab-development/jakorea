/** @vitest-environment jsdom */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  useRemoteThumbnailUrl,
  type RemoteThumbnailUrlOptions,
} from '../src/shared/hooks/use-remote-thumbnail-url'

const MISSING = 'missing-thumbnail'
const BROKEN = 'https://example.invalid/broken.jpg'
const NEXT = 'https://example.invalid/next.jpg'

class ImageProbe {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  naturalWidth = 0
  naturalHeight = 0
  src = ''

  constructor() {
    images.push(this)
  }
}

let images: ImageProbe[]
let container: HTMLDivElement
let root: Root

function Probe({ url, options }: { url: string; options?: RemoteThumbnailUrlOptions }) {
  const resolved = useRemoteThumbnailUrl(url, options)
  return <span>{resolved ?? MISSING}</span>
}

const interviewOptions = {
  treatLegacyCardSizeAsPlaceholder: false,
  treatLoadErrorAsMissing: true,
}

async function render(url: string, options?: RemoteThumbnailUrlOptions) {
  await act(async () => {
    root.render(<Probe url={url} options={options} />)
  })
}

function lastImage() {
  const image = images.at(-1)
  if (!image) throw new Error('Image probe was not constructed')
  return image
}

async function fail(image: ImageProbe) {
  await act(async () => {
    if (!image.onerror) throw new Error('Missing error handler')
    image.onerror()
  })
}

describe('HF-027 useRemoteThumbnailUrl mounted hook', () => {
  beforeEach(() => {
    images = []
    vi.stubGlobal('Image', ImageProbe)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  it('forwards the interview error option through the actual hook', async () => {
    await render(BROKEN, interviewOptions)
    expect(container.textContent).toBe(BROKEN)
    await fail(lastImage())
    expect(container.textContent).toBe(MISSING)
    expect(images).toHaveLength(1)
  })

  it('keeps existing callers unchanged and observes option changes on the same URL', async () => {
    await render(BROKEN)
    await fail(lastImage())
    expect(container.textContent).toBe(BROKEN)
    await render(BROKEN, { treatLoadErrorAsMissing: true })
    expect(images).toHaveLength(2)
    await fail(lastImage())
    expect(container.textContent).toBe(MISSING)
  })

  it('ignores old URL errors after the mounted hook changes URL', async () => {
    await render(BROKEN, interviewOptions)
    const previous = lastImage()
    await render(NEXT, interviewOptions)
    await fail(previous)
    expect(container.textContent).toBe(NEXT)
    await fail(lastImage())
    expect(container.textContent).toBe(MISSING)
  })
})
