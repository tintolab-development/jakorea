/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Program } from '@/types/domain'
import { useForm } from 'react-hook-form'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'
import { DetailInfoSection } from './project-info-detail-info-section'

vi.mock('@/features/program/shared/api/program-media-target', () => ({
  fetchProgramMediaAttachments: async () => [],
  fetchProgramMediaThumbnail: async () => ({ fileObjectId: null, originalFileName: '' }),
  hasProgramMediaTarget: () => false,
  isUjatTypedRecruitmentDraftProgram: () => false,
  putProgramMediaAttachments: async () => undefined,
  putProgramMediaThumbnail: async () => undefined,
  resolveProgramMediaAttachmentUploadOwner: () => undefined,
  resolveProgramMediaThumbnailUploadOwner: () => undefined,
  usesRecruitmentRowMedia: () => false,
}))

vi.mock('@/shared/ui', async importOriginal => {
  const actual = await importOriginal<typeof import('@/shared/ui')>()
  return {
    ...actual,
    useCmsAlert: () => ({ showAlert: vi.fn() }),
  }
})

// 파일 입력 컴포넌트의 실제 편집 가능 여부와 변경 콜백 전달을 검증한다.
vi.mock('@/shared/ui/thumbnail-upload-field', () => ({
  ThumbnailUploadField: (props: { disabled?: boolean; readOnly?: boolean; onSelectFile?: unknown }) => (
    <button type="button" data-testid="thumbnail-control" disabled={props.disabled || props.readOnly}
      data-write={String(typeof props.onSelectFile === 'function')}>썸네일</button>
  ),
}))
vi.mock('@/shared/ui/file-select-field', () => ({
  FileSelectField: (props: { disabled?: boolean; onFilesChange?: unknown }) => (
    <button type="button" data-testid="attachment-control" disabled={props.disabled}
      data-write={String(typeof props.onFilesChange === 'function')}>첨부</button>
  ),
}))
vi.mock('@/features/posts/hooks/use-notice-wysiwyg-editor', () => ({
  useNoticeWysiwygEditor: () => ({ editor: null, editorMinHeight: '100px', getHTML: () => '' }),
}))
vi.mock('@/shared/rich-text', async importOriginal => {
  const actual = await importOriginal<typeof import('@/shared/rich-text')>()
  return { ...actual, RichTextEditor: () => <div data-testid="rich-text-editor" /> }
})

const program = {
  id: '186531',
  title: '일반',
  type: 'offline',
  format: 'workshop',
  category: 'individual',
  status: 'pending',
  applicationMethod: '홈페이지에서 신청',
} as Program

describe('DetailInfoSection 지원 방법', () => {
  afterEach(() => {
    cleanup()
  })

  it('showRecruitmentMethod true이면 지원 방법 필드가 렌더된다', () => {
    render(
      <DetailInfoSection
        program={program}
        showRecruitmentMethod
        recruitmentMethodLabel="지원 방법"
        emptyReadDisplay="dash"
      />
    )
    expect(screen.getByText('지원 방법')).toBeTruthy()
    expect(screen.getByText('홈페이지에서 신청')).toBeTruthy()
  })

  it.each([
    ['빈 문자열', ''],
    ['빈 에디터 값', '<p></p>'],
    ['공백만', '<p>&nbsp; </p>'],
  ])('dash 모드에서 지원 방법이 %s이면 -로 보인다', (_label, applicationMethod) => {
    render(
      <DetailInfoSection
        program={{ ...program, applicationMethod } as Program}
        showRecruitmentMethod
        recruitmentMethodLabel="지원 방법"
        emptyReadDisplay="dash"
      />
    )
    let node: HTMLElement | null = screen.getByText('지원 방법')
    while (node && node.textContent === '지원 방법') node = node.parentElement
    expect(node?.textContent).toBe('지원 방법-')
    expect(screen.queryByText('홈페이지에서 신청')).toBeNull()
  })

  it('기본값이면 지원 방법 필드가 없다', () => {
    render(<DetailInfoSection program={program} emptyReadDisplay="dash" />)
    expect(screen.queryByText('지원 방법')).toBeNull()
  })
})

function EditHarness({ mediaReadOnly = false, legacyInfoOnly = false }: {
  mediaReadOnly?: boolean
  legacyInfoOnly?: boolean
}) {
  const form = useForm<ProgramDetailEditFormValues>({
    defaultValues: { description: '설명', attachmentFileNames: [], recruitmentGuide: '안내' },
  })
  return <DetailInfoSection program={program} form={form} isEditMode showThumbnail
    mediaReadOnly={mediaReadOnly} legacyInfoOnly={legacyInfoOnly} emptyReadDisplay="dash" />
}

describe('JA-45 공통 상세정보 파일 보호 통합 검증', () => {
  afterEach(cleanup)
  it.each([
    [true, false, true],
    [false, true, false],
    [true, true, false],
    [false, false, true],
  ])('파일 보호 %s, 제한 수정 %s, 본문 편집 %s', (mediaReadOnly, legacyInfoOnly, richTextEditable) => {
    render(<EditHarness mediaReadOnly={mediaReadOnly} legacyInfoOnly={legacyInfoOnly} />)
    for (const id of ['thumbnail-control', 'attachment-control']) {
      const control = screen.getByTestId(id) as HTMLButtonElement
      expect(control.disabled).toBe(mediaReadOnly || legacyInfoOnly)
      expect(control.getAttribute('data-write')).toBe(String(!(mediaReadOnly || legacyInfoOnly)))
    }
    expect(screen.queryAllByTestId('rich-text-editor').length > 0).toBe(richTextEditable)
  })
})
