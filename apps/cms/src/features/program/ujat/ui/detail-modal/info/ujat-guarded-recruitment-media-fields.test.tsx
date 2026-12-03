/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { Program } from '@/types/domain'
import customInstance from '@/shared/api/orval-mutator'
import { uploadAdminFileMaybeMock } from '@/shared/lib/admin-file-upload'
import { isBlockingOverlayActive } from '@/shared/ui/blocking-overlay-store'
import { queryKeys } from '@/features/program/ujat/api/query-keys'
import { isGuardedUjatMediaBusy, type GuardedUjatMediaTarget } from '@/features/program/ujat/api/guarded-recruitment-media'
import { GuardedUjatAttachmentField, GuardedUjatThumbnailField } from './ujat-guarded-recruitment-media-fields'

vi.mock('@/shared/api/orval-mutator', () => ({ default: vi.fn() }))
vi.mock('@/shared/lib/admin-file-upload', () => ({ uploadAdminFileMaybeMock: vi.fn() }))
vi.mock('@/features/program/shared/api/program-recruitment-rows', () => ({
  programRecruitmentAttachmentOwner: (id: number) => ({ ownerType: 'PROGRAM_RECRUITMENT', ownerId: id, filePurpose: 'PROGRAM_DETAIL_ATTACHMENT' }),
  programRecruitmentThumbnailOwner: (id: number) => ({ ownerType: 'PROGRAM_RECRUITMENT', ownerId: id, filePurpose: 'PROGRAM_THUMBNAIL' }),
}))
vi.mock('@/features/program/shared/api/program-media-target', () => ({
  programMediaQueryKeys: { attachments: (program: number, row: number) => ['test-media', program, row] },
}))
vi.mock('@/features/program/shared/api/program-thumbnail', () => ({
  captureProgramThumbnailPreviewSession: () => 1,
  isProgramThumbnailPreviewSessionCurrent: () => true,
  loadProgramThumbnailPreviewUrl: async (id: number) => 'blob:thumbnail-' + id,
  releaseProgramThumbnailPreviewUrl: vi.fn(),
}))
vi.mock('@/features/program/shared/lib/invalidate-program-list-caches-after-registration', () => ({
  invalidateUjatProgramListCaches: vi.fn(),
}))
vi.mock('@/shared/components/detail-info-form', () => ({
  DetailInfoForm: {
    Row: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    Field: ({ view, edit, readOnlyDisplay }: { view: ReactNode; edit: ReactNode; readOnlyDisplay?: boolean }) =>
      <div>{readOnlyDisplay ? view : edit}</div>,
  },
}))
vi.mock('@/shared/ui/cms-button', () => ({
  CmsButton: ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) =>
    <button type="button" onClick={onClick} disabled={disabled}>{children}</button>,
}))
vi.mock('@/shared/ui/file-select-field', () => ({
  FileSelectField: ({ disabled, fileNames, onFilesChange, onRemoveFile }: {
    disabled: boolean; fileNames: string[]; onFilesChange?: (files: File[]) => void; onRemoveFile?: (index: number) => void
  }) => <div>
    {fileNames.map((name, index) => <div key={index}>
      <span>{name}</span>
      <button type="button" aria-label={'remove-' + index} disabled={disabled || !onRemoveFile}
        onClick={() => onRemoveFile?.(index)}>삭제</button>
    </div>)}
    <button type="button" aria-label="add-attachment" disabled={disabled || !onFilesChange}
      onClick={() => onFilesChange?.([new File(['x'], 'new.pdf', { type: 'application/pdf' })])}>추가</button>
  </div>,
}))
vi.mock('@/shared/ui/thumbnail-upload-field', () => ({
  ThumbnailUploadField: ({ fileName, disabled, onRemove }: {
    fileName?: string | null; disabled: boolean; onRemove?: () => void
  }) => <div><span>{fileName || 'no-thumbnail'}</span>
    <button type="button" aria-label="remove-thumbnail" disabled={disabled || !onRemove}
      onClick={onRemove}>삭제</button></div>,
}))

const window = { firstEducationDate: null, editable: true, mediaPreconditionsSupported: true }
const target: GuardedUjatMediaTarget = { programId: 8001, recruitmentId: 13,
  recruitmentType: 'VOLUNTEER', recruitTerm: 'SECOND_HALF', window }
const first = { fileObjectId: 501, originalFileName: 'first.pdf' }
const second = { fileObjectId: 502, originalFileName: 'second.pdf' }
const other = { fileObjectId: 503, originalFileName: 'other.pdf' }
const originalProgram = { id: '8001', backendProgramType: 'UJAT', programRecruitments: [
  { id: 12, recruitmentType: 'VOLUNTEER', recruitTerm: 'FIRST_HALF', contentRevision: 8, thumbnailFileObjectId: 600 },
  { id: 13, recruitmentType: 'VOLUNTEER', recruitTerm: 'SECOND_HALF', contentRevision: 9,
    announcementTitle: 'keep-current-text', thumbnailFileObjectId: 700, attachments: [first, second],
    ujatRecruitmentInfoWindow: window },
] } as Program
const key = queryKeys.detail('remote', '8001')
const ok = (data: unknown) => ({ success: true, data })
const conflict = { response: { status: 409, data: { success: false, message: '다시 조회해 주세요.',
  error: { code: 'UJAT_RECRUITMENT_MEDIA_CONFLICT', message: '다시 조회해 주세요.' } } } }
const rawThumbnail = (fileObjectId: number | null) => ok({
  recruitments: [originalProgram.programRecruitments![0],
    { ...originalProgram.programRecruitments![1], thumbnailFileObjectId: fileObjectId }],
})
const enabled = (label: string) => !(screen.getByLabelText(label) as HTMLButtonElement).disabled
const putCalls = () => vi.mocked(customInstance).mock.calls.filter(([config]) => config.method === 'PUT')
const clients: QueryClient[] = []

function mount(element: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  clients.push(client)
  // The real detail modal keeps the parent program query observed for its lifetime.
  // Model that here: gcTime: 0 must not evict the seeded, unobserved parent cache.
  client.setQueryData(key, originalProgram)
  function ObservedDetail({ children }: { children: ReactNode }) {
    useQuery({ queryKey: key, queryFn: async () => originalProgram, enabled: false })
    return <>{children}</>
  }
  const view = render(<QueryClientProvider client={client}><ObservedDetail>{element}</ObservedDetail></QueryClientProvider>)
  return { ...view, client }
}

const attachments = (editable = true) => <GuardedUjatAttachmentField target={target} editable={editable}
  guideLines={[]} labelWidth={200} accept=".pdf" maxTotalBytes={0} />

describe('UJAT guarded media screen orchestration', () => {
  beforeEach(() => { vi.resetAllMocks() })
  afterEach(() => { cleanup(); clients.splice(0).forEach(client => client.clear()) })

  it('does not expose write controls after failed GET; a manual verified reload enables them', async () => {
    vi.mocked(customInstance).mockRejectedValueOnce(new Error('GET failed')).mockResolvedValueOnce(ok([first]))
    mount(attachments())
    await screen.findByRole('alert')
    expect(screen.queryByLabelText('add-attachment')).toBeNull()
    expect(putCalls()).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: '다시 조회' }))
    await waitFor(() => expect(enabled('add-attachment')).toBe(true))
    expect(screen.getByText('first.pdf')).toBeTruthy()
    expect(putCalls()).toHaveLength(0)
  })

  it('uses the displayed snapshot on removal and preserves both files after conflict', async () => {
    vi.mocked(customInstance).mockResolvedValueOnce(ok([first, second])).mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce(ok([other, first, second])).mockResolvedValueOnce(ok([other, second]))
    const { client } = mount(attachments())
    await waitFor(() => expect(enabled('remove-0')).toBe(true))
    fireEvent.click(screen.getByLabelText('remove-0'))
    await screen.findByRole('alert')
    expect(screen.getByText('first.pdf')).toBeTruthy()
    expect(screen.getByText('second.pdf')).toBeTruthy()
    expect(enabled('remove-0')).toBe(false)
    expect(putCalls()).toHaveLength(1)
    expect(putCalls()[0][0]).toMatchObject({
      headers: { 'If-Match': '"ujat-attachments:501,502"' }, data: { fileObjectIds: [502] },
    })
    expect(client.getQueryData<Program>(key)?.programRecruitments?.[1].attachments).toEqual([first, second])
    fireEvent.click(screen.getByRole('button', { name: '다시 조회' }))
    await waitFor(() => expect(enabled('remove-1')).toBe(true))
    expect(screen.getByText('other.pdf')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('remove-1'))
    await waitFor(() => expect(screen.queryByText('first.pdf')).toBeNull())
    expect(putCalls()[1][0]).toMatchObject({
      headers: { 'If-Match': '"ujat-attachments:503,501,502"' }, data: { fileObjectIds: [503,502] },
    })
    const updated = client.getQueryData<Program>(key)
    expect(updated?.programRecruitments?.[0]).toEqual(originalProgram.programRecruitments?.[0])
    expect(updated?.programRecruitments?.[1]).toMatchObject({
      contentRevision: 9, announcementTitle: 'keep-current-text', attachments: [other, second],
    })
  })

  it('retains the confirmed thumbnail when its clear is rejected', async () => {
    vi.mocked(customInstance).mockResolvedValueOnce(rawThumbnail(700)).mockRejectedValueOnce(conflict)
    const { client } = mount(<GuardedUjatThumbnailField target={target} editable title="UJAT" guideLines={[]} labelWidth={200} />)
    await waitFor(() => expect(enabled('remove-thumbnail')).toBe(true))
    fireEvent.click(screen.getByLabelText('remove-thumbnail'))
    await screen.findByRole('alert')
    expect(screen.getByText('썸네일.jpg')).toBeTruthy()
    expect(enabled('remove-thumbnail')).toBe(false)
    expect(putCalls()[0][0]).toMatchObject({
      headers: { 'If-Match': '"ujat-thumbnail:700"' }, data: { fileObjectId: null },
    })
    expect(client.getQueryData<Program>(key)?.programRecruitments?.[1].thumbnailFileObjectId).toBe(700)
  })

  it('does not link an upload after the row panel has been closed', async () => {
    vi.mocked(customInstance).mockResolvedValueOnce(ok([first]))
    let confirmUpload: ((value: Awaited<ReturnType<typeof uploadAdminFileMaybeMock>>) => void) | undefined
    vi.mocked(uploadAdminFileMaybeMock).mockImplementationOnce(() => new Promise(resolve => { confirmUpload = resolve }))
    const view = mount(attachments())
    await waitFor(() => expect(enabled('add-attachment')).toBe(true))
    fireEvent.click(screen.getByLabelText('add-attachment'))
    await waitFor(() => expect(confirmUpload).toBeDefined())
    expect(isGuardedUjatMediaBusy(8001,13)).toBe(true)
    expect(isBlockingOverlayActive()).toBe(true)
    view.unmount()
    await act(async () => { confirmUpload?.({ fileObjectId: 504 } as Awaited<ReturnType<typeof uploadAdminFileMaybeMock>>) })
    await waitFor(() => expect(isGuardedUjatMediaBusy(8001,13)).toBe(false))
    expect(isBlockingOverlayActive()).toBe(false)
    expect(putCalls()).toHaveLength(0)
  })

  it('keeps view mode read-only even with a valid server snapshot', async () => {
    vi.mocked(customInstance).mockResolvedValueOnce(ok([first]))
    mount(attachments(false))
    await screen.findByText('first.pdf')
    // 보기 모드는 다운로드 목록만 보인다: 추가·삭제 조작이 없다.
    expect(screen.queryByLabelText('add-attachment')).toBeNull()
    expect(screen.queryByLabelText('remove-0')).toBeNull()
    expect(screen.getByRole('button', { name: 'first.pdf 다운로드' })).toBeTruthy()
    expect(putCalls()).toHaveLength(0)
  })

  it('shows an empty attachment list as a dash in view mode', async () => {
    vi.mocked(customInstance).mockResolvedValueOnce(ok([]))
    mount(attachments(false))
    await screen.findByText('-')
    expect(screen.queryByLabelText('add-attachment')).toBeNull()
  })
})
