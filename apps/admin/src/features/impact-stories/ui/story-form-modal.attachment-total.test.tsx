/** @vitest-environment jsdom */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ImpactStory } from '@/entities/impact-stories/model/types'
import { ATTACHMENT_ERROR } from '@/shared/lib/attachment-policy'
import { StoryFormModal } from './story-form-modal'

type FileFieldProps = {
  multiple?: boolean
  fileNames?: string[]
  currentTotalBytes?: number
  onFilesChange?: (files: File[]) => void
}

const harness = vi.hoisted(() => ({
  showAlert: vi.fn(),
  attachmentField: null as FileFieldProps | null,
  /** true면 FileReader 읽기를 releaseReads() 전까지 멈춘다 (19MB 읽는 동안 다음 파일 추가 재현) */
  holdReads: false,
  pendingReads: [] as Array<() => void>,
}))

vi.mock('@/features/impact-stories/api/capabilities', () => ({
  shouldUseImpactStoriesRemoteApi: () => true,
  shouldUseImpactStoryCategoriesRemoteApi: () => true,
}))

vi.mock('@/features/impact-stories/hooks/use-story-wysiwyg-editor', () => ({
  useStoryWysiwygEditor: () => ({
    editor: null,
    getHTML: () => '',
    editorMode: 'wysiwyg',
    htmlSource: '',
    onEditorModeChange: vi.fn(),
    onHtmlSourceChange: vi.fn(),
    resolveImageSrc: (src: string) => src,
  }),
}))

vi.mock('@/shared/rich-text', async importOriginal => ({
  ...(await importOriginal<typeof import('@/shared/rich-text')>()),
  RichTextEditor: () => null,
}))

vi.mock('@/shared/ui', async importOriginal => ({
  ...(await importOriginal<typeof import('@/shared/ui')>()),
  useCmsAlert: () => ({ showAlert: harness.showAlert }),
  /** 첨부(multiple) 필드의 props만 잡아 두고 화면은 그리지 않는다 */
  FileSelectField: (props: FileFieldProps) => {
    if (props.multiple) harness.attachmentField = props
    return null
  },
}))

const MB = 1024 * 1024

function fakeFile(name: string, bytes: number): File {
  const file = new File(['x'], name, { type: 'application/pdf' })
  Object.defineProperty(file, 'size', { value: bytes })
  return file
}

class ControlledFileReader {
  result: string | null = null
  error: Error | null = null
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  readAsDataURL(file: File) {
    const done = () => {
      this.result = `data:application/pdf;base64,${file.name}`
      this.onload?.()
    }
    if (harness.holdReads) harness.pendingReads.push(done)
    else queueMicrotask(done)
  }
}

let container: HTMLDivElement
let root: Root

async function flush() {
  await act(async () => {
    await Promise.resolve()
    await new Promise(resolve => setTimeout(resolve, 0))
  })
}

async function render(props: { mode: 'create' | 'edit'; initial?: ImpactStory | null }) {
  await act(async () => {
    root.render(
      <StoryFormModal
        open
        mode={props.mode}
        initial={props.initial ?? null}
        categories={[{ id: '1', name: '카테고리' } as never]}
        pinnedCountExcludingSelf={0}
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
      />
    )
  })
  await flush()
}

async function addFiles(files: File[]) {
  const field = harness.attachmentField
  if (!field?.onFilesChange) throw new Error('첨부 필드가 렌더되지 않음')
  await act(async () => {
    field.onFilesChange?.(files)
  })
  await flush()
}

function totalSizeAlerted(): boolean {
  return harness.showAlert.mock.calls.some(
    ([arg]) => (arg as { content?: string })?.content === ATTACHMENT_ERROR.totalSize
  )
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.stubGlobal('FileReader', ControlledFileReader)
  harness.showAlert.mockReset()
  harness.attachmentField = null
  harness.holdReads = false
  harness.pendingReads = []
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})

describe('임팩트 스토리 첨부 총 100MB 제한', () => {
  it('19MB 6개를 한 번에 고르면 막는다', async () => {
    await render({ mode: 'create' })
    await addFiles(Array.from({ length: 6 }, (_, i) => fakeFile(`f${i}.pdf`, 19 * MB)))

    expect(totalSizeAlerted()).toBe(true)
    expect(harness.attachmentField?.fileNames ?? []).toHaveLength(0)
  })

  it('19MB를 하나씩 추가하면 5개까지만 들어가고 6번째는 막는다', async () => {
    await render({ mode: 'create' })
    for (let i = 0; i < 6; i++) await addFiles([fakeFile(`f${i}.pdf`, 19 * MB)])

    expect(harness.attachmentField?.fileNames).toHaveLength(5)
    expect(harness.attachmentField?.currentTotalBytes).toBe(95 * MB)
    expect(totalSizeAlerted()).toBe(true)
  })

  it('앞 파일을 읽는 중에 연달아 추가해도 총 용량에 포함해 막는다', async () => {
    await render({ mode: 'create' })
    harness.holdReads = true
    for (let i = 0; i < 6; i++) await addFiles([fakeFile(`f${i}.pdf`, 19 * MB)])

    expect(totalSizeAlerted()).toBe(true)
    await act(async () => {
      harness.holdReads = false
      harness.pendingReads.splice(0).forEach(done => done())
    })
    await flush()
    expect(harness.attachmentField?.fileNames).toHaveLength(5)
  })

  it('수정 화면: 이미 올라간 첨부 크기(sizeBytes)를 더해 막는다', async () => {
    const existing = Array.from({ length: 5 }, (_, i) => ({
      id: String(100 + i),
      name: `old${i}.pdf`,
      mime: 'application/pdf' as never,
      assetId: 100 + i,
      sizeBytes: 19 * MB,
    }))
    await render({
      mode: 'edit',
      initial: {
        id: '9',
        categoryId: '1',
        title: '기존 글',
        contentMarkdown: '<p>본문</p>',
        isPublic: true,
        isPinned: false,
        authorName: '관리자',
        publishedAt: '2026-12-01T00:00:00Z',
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        viewCount: 0,
        thumbnail: null,
        attachments: existing,
      },
    })

    expect(harness.attachmentField?.currentTotalBytes).toBe(95 * MB)
    await addFiles([fakeFile('new.pdf', 19 * MB)])

    expect(totalSizeAlerted()).toBe(true)
    expect(harness.attachmentField?.fileNames).toHaveLength(5)
  })
})
