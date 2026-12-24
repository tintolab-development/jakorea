/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useForm, useWatch } from 'react-hook-form'
import type { Program } from '@/types/domain'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'
import { awaitRecruitDetailMediaUploads } from '@/features/template/ui/form-set/recruit-form/shared/recruit-detail-info-media'
import { uploadAdminFileMaybeMock, type UploadAdminFileResult } from '@/shared/lib/admin-file-upload'
import { DetailInfoSection } from './project-info-detail-info-section'

// 원본을 불러오면 순환 import로 가짜 업로드가 적용되지 않아 쓰는 것만 대체한다
vi.mock('@/shared/lib/admin-file-upload', () => ({
  uploadAdminFileMaybeMock: vi.fn(),
  contentUrlForFileObjectId: (id: number) => `/files/${id}`,
  fileObjectIdFromAdminFileUrl: () => null,
  parseFileObjectId: () => null,
  programInlineImageOwner: () => undefined,
}))
vi.mock('@/features/program/shared/api/program-media-target', () => ({
  fetchProgramMediaAttachments: async () => [],
  fetchProgramMediaThumbnail: async () => ({ fileObjectId: null, originalFileName: '' }),
  hasProgramMediaTarget: () => false,
  isUjatTypedRecruitmentDraftProgram: () => true,
  putProgramMediaAttachments: async () => undefined,
  putProgramMediaThumbnail: async () => undefined,
  resolveProgramMediaAttachmentUploadOwner: () => undefined,
  resolveProgramMediaThumbnailUploadOwner: () => undefined,
  usesRecruitmentRowMedia: () => false,
}))
vi.mock('@/shared/ui/file-select-field', () => ({
  FileSelectField: ({ onFilesChange }: { onFilesChange?: (files: File[]) => void }) => (
    <button type="button" onClick={() => onFilesChange?.([new File(['x'], '안내.pdf')])}>
      첨부 추가
    </button>
  ),
}))
vi.mock('@/features/posts/hooks/use-notice-wysiwyg-editor', () => ({
  useNoticeWysiwygEditor: () => ({ editor: null, editorMinHeight: '100px', getHTML: () => '' }),
}))
vi.mock('@/shared/rich-text', async importOriginal => ({
  ...(await importOriginal<object>()),
  RichTextEditor: () => <div />,
}))

const draftProgram = { id: 'ujat-registration', backendProgramType: 'UJAT' } as Program

function Harness() {
  const form = useForm<ProgramDetailEditFormValues>({ defaultValues: { attachmentFileNames: [] } })
  const ids = useWatch({ control: form.control, name: 'recruitmentAttachmentFileObjectIds' })
  return (
    <>
      <output>{JSON.stringify(ids ?? null)}</output>
      <DetailInfoSection program={draftProgram} form={form} isEditMode emptyReadDisplay="dash" />
    </>
  )
}

afterEach(cleanup)

it('첨부가 올라가는 중이면 등록 저장이 끝날 때까지 기다린 뒤 파일 번호를 읽을 수 있다', async () => {
  let finishUpload!: (value: UploadAdminFileResult) => void
  vi.mocked(uploadAdminFileMaybeMock).mockReturnValue(
    new Promise<UploadAdminFileResult>(resolve => {
      finishUpload = resolve
    })
  )
  render(<Harness />)
  fireEvent.click(screen.getByRole('button', { name: '첨부 추가' }))

  expect(uploadAdminFileMaybeMock).toHaveBeenCalledTimes(1)

  let ready = false
  const waiting = awaitRecruitDetailMediaUploads().then(() => {
    ready = true
  })
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 20))
  })
  expect(ready).toBe(false)

  await act(async () => {
    finishUpload({ fileObjectId: 283 } as UploadAdminFileResult)
    await waiting
  })
  expect(screen.getByRole('status').textContent).toBe('[283]')
})
