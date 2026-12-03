import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Program, ProgramRecruitmentWindow } from '@/types/domain'
import { DetailInfoForm, type DetailInfoFormFieldProps } from '@/shared/components/detail-info-form'
import { CmsButton } from '@/shared/ui/cms-button'
import { FileSelectField } from '@/shared/ui/file-select-field'
import { ThumbnailUploadField } from '@/shared/ui/thumbnail-upload-field'
import { beginBlockingOverlay } from '@/shared/ui/blocking-overlay-store'
import { extractApiErrorMessage } from '@/shared/lib/extract-api-error-message'
import { downloadAdminFile, uploadAdminFileMaybeMock } from '@/shared/lib/admin-file-upload'
import { FileDownloadRowIcon } from '@/shared/ui/icons/FileDownloadRowIcon'
import { programRecruitmentAttachmentOwner, programRecruitmentThumbnailOwner } from '@/features/program/shared/api/program-recruitment-rows'
import { programMediaQueryKeys } from '@/features/program/shared/api/program-media-target'
import {
  captureProgramThumbnailPreviewSession, isProgramThumbnailPreviewSessionCurrent,
  loadProgramThumbnailPreviewUrl, releaseProgramThumbnailPreviewUrl,
} from '@/features/program/shared/api/program-thumbnail'
import { invalidateUjatProgramListCaches } from '@/features/program/shared/lib/invalidate-program-list-caches-after-registration'
import { queryKeys } from '@/features/program/ujat/api/query-keys'
import { isUjatRecruitmentInfoWindowOpen } from './ujat-program-info-edit'
import {
  acquireGuardedUjatMediaOperation, fetchGuardedUjatAttachments, fetchGuardedUjatThumbnail,
  guardedUjatMediaKey, patchConfirmedUjatMedia, planGuardedUjatAttachmentAppend,
  planGuardedUjatAttachmentRemoval, replaceGuardedUjatAttachments, replaceGuardedUjatThumbnail,
  type GuardedUjatAttachment, type GuardedUjatMediaTarget, type GuardedUjatThumbnail,
} from '@/features/program/ujat/api/guarded-recruitment-media'
import {
  RECRUIT_DETAIL_FILE_MAX_BYTES, RECRUIT_DETAIL_FILE_SIZE_EXCEEDED_MESSAGE,
} from '@/features/template/ui/form-set/recruit-form/shared/recruit-detail-info-attachment'
import './ujat-guarded-recruitment-media-fields.css'

const LOAD_ERROR = '모집 파일 정보를 확인할 수 없습니다. 다시 조회해 주세요.'
const WRITE_ERROR = '파일 저장 결과를 확인해 주세요. 다시 조회하기 전에는 추가 변경할 수 없습니다.'

type MediaProps = {
  target: GuardedUjatMediaTarget
  editable: boolean
  guideLines: string[]
  labelWidth: NonNullable<DetailInfoFormFieldProps['labelWidth']>
}

function errorMessage(error: unknown) {
  const payload = error && typeof error === 'object' && 'response' in error
    ? (error as { response?: { data?: unknown } }).response?.data : undefined
  return extractApiErrorMessage(payload, { fallback: WRITE_ERROR })
}

function useGuardedMediaField<T>(
  target: GuardedUjatMediaTarget,
  kind: 'attachments' | 'thumbnail',
  editable: boolean,
  load: (target: GuardedUjatMediaTarget, signal?: AbortSignal) => Promise<T>,
  patch: (value: T) => Pick<Partial<ProgramRecruitmentWindow>, 'thumbnailFileObjectId' | 'attachments'>,
) {
  const client = useQueryClient()
  const prefix = guardedUjatMediaKey(target, kind)
  const key = [...prefix, editable ? 'edit' : 'view'] as const
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => load(target, signal),
    staleTime: 0,
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const lease = useRef<symbol | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  useLayoutEffect(() => {
    const token = Symbol('ujat-media')
    lease.current = token
    return () => { if (lease.current === token) lease.current = null }
  }, [])
  const ready = editable && isUjatRecruitmentInfoWindowOpen(target.window) &&
    query.isSuccess && query.isFetchedAfterMount && !query.isFetching && !busy && failure === null
  const detailKey = queryKeys.detail('remote', String(target.programId))
  const adoptConfirmed = async (
    confirmed: T, auth: ReturnType<typeof captureProgramThumbnailPreviewSession>, mutation: boolean
  ) => {
    await client.cancelQueries({ queryKey: detailKey, exact: true })
    await client.cancelQueries({ queryKey: prefix })
    if (!isProgramThumbnailPreviewSessionCurrent(auth)) return
    client.setQueryData<Program>(detailKey, old => patchConfirmedUjatMedia(old, target, patch(confirmed)))
    client.setQueriesData<T>({ queryKey: prefix }, confirmed)
    if (kind === 'attachments') {
      const attachmentKey = programMediaQueryKeys.attachments(target.programId, target.recruitmentId)
      await client.cancelQueries({ queryKey: attachmentKey, exact: true })
      if (isProgramThumbnailPreviewSessionCurrent(auth)) client.setQueryData(attachmentKey, confirmed)
    }
    if (mutation && isProgramThumbnailPreviewSessionCurrent(auth)) {
      void client.invalidateQueries({ queryKey: detailKey, exact: true, refetchType: 'none' })
      invalidateUjatProgramListCaches(client)
    }
  }
  const reload = async () => {
    if (busy || lease.current === null) return
    const token = lease.current
    const auth = captureProgramThumbnailPreviewSession()
    const result = await query.refetch()
    if (result.isSuccess && result.data !== undefined && lease.current === token &&
        isProgramThumbnailPreviewSessionCurrent(auth)) {
      await adoptConfirmed(result.data, auth, false)
      if (lease.current === token && isProgramThumbnailPreviewSessionCurrent(auth)) setFailure(null)
    }
  }
  const run = async (perform: (snapshot: T, canCommit: () => boolean) => Promise<T | undefined>) => {
    if (!ready || query.data === undefined || lease.current === null) return
    const release = acquireGuardedUjatMediaOperation(target)
    if (!release) return
    const token = lease.current
    const auth = captureProgramThumbnailPreviewSession()
    const current = () => lease.current === token && isProgramThumbnailPreviewSessionCurrent(auth)
    const canCommit = () => current() && isUjatRecruitmentInfoWindowOpen(target.window)
    const end = beginBlockingOverlay()
    setBusy(true)
    try {
      const confirmed = await perform(query.data, canCommit)
      if (confirmed === undefined || !isProgramThumbnailPreviewSessionCurrent(auth)) return
      // Adopt only confirmed server media, even if the original panel has closed.
      await adoptConfirmed(confirmed, auth, true)
    } catch (error) {
      // No automatic mutation retry. Preserve the last confirmed display until a fresh GET.
      if (current()) setFailure(errorMessage(error))
      if (isProgramThumbnailPreviewSessionCurrent(auth)) {
        void client.invalidateQueries({ queryKey: detailKey, exact: true, refetchType: 'none' })
        if (kind === 'attachments') void client.invalidateQueries({
          queryKey: programMediaQueryKeys.attachments(target.programId, target.recruitmentId),
          exact: true, refetchType: 'none',
        })
      }
    } finally {
      release()
      end()
      if (current()) setBusy(false)
    }
  }
  return { data: query.data, ready, busy, loading: query.isFetching,
    error: failure ?? (query.isError ? LOAD_ERROR : null), reload, run }
}

function MediaStatus({ error, loading, reload }: {
  error: string | null
  loading: boolean
  reload: () => Promise<void>
}) {
  return (
    <>
      {loading && <p role="status">모집 파일을 확인 중입니다.</p>}
      {error && (
        <div role="alert" className="text-area-field-row__field-error">
          <p>{error}</p>
          <CmsButton type="button" variant="secondary" size="medium" disabled={loading}
            onClick={() => { void reload() }}>다시 조회</CmsButton>
        </div>
      )}
    </>
  )
}

export function GuardedUjatAttachmentField({
  target, editable, guideLines, labelWidth, accept, maxFileCount, maxTotalBytes,
}: MediaProps & { accept: string; maxFileCount?: number; maxTotalBytes: number }) {
  const field = useGuardedMediaField(target, 'attachments', editable, fetchGuardedUjatAttachments,
    (value: GuardedUjatAttachment[]) => ({ attachments: value }))
  const [limitError, setLimitError] = useState<string | null>(null)
  const items = field.data
  const render = (editing: boolean) => (
    <>
      {items !== undefined && (
        <FileSelectField accept={accept} multiple disabled={!editing || !field.ready}
          uploading={field.busy} className={editing ? 'file-select-field--edit' : ''}
          fileNames={items.map(item => item.originalFileName)}
          guideLines={guideLines} currentTotalBytes={items.reduce((sum, item) => sum + (item.fileSize ?? 0), 0)}
          maxTotalBytes={maxTotalBytes} maxFileBytes={RECRUIT_DETAIL_FILE_MAX_BYTES}
          sizeExceededMessage={RECRUIT_DETAIL_FILE_SIZE_EXCEEDED_MESSAGE}
          onFilesChange={editing && field.ready ? files => {
            if (maxFileCount != null && items.length + files.length > maxFileCount) {
              setLimitError('첨부파일 최대 개수를 초과했습니다.')
              return
            }
            if (!files.length) return
            setLimitError(null)
            void field.run(async (snapshot, canCommit) => {
              const uploaded: number[] = []
              for (const file of files) {
                if (!canCommit()) return
                const result = await uploadAdminFileMaybeMock({ file,
                  owner: programRecruitmentAttachmentOwner(target.recruitmentId), waitUntilAvailable: true })
                uploaded.push(result.fileObjectId)
              }
              if (!canCommit()) return
              return replaceGuardedUjatAttachments(target, snapshot, planGuardedUjatAttachmentAppend(snapshot, uploaded))
            })
          } : undefined}
          onRemoveFile={editing && field.ready ? index => {
            setLimitError(null)
            void field.run(async (snapshot, canCommit) => {
              if (!canCommit()) return
              return replaceGuardedUjatAttachments(target, snapshot, planGuardedUjatAttachmentRemoval(snapshot, index))
            })
          } : undefined}
        />
      )}
      {limitError && <p role="alert">{limitError}</p>}
      <MediaStatus error={field.error} loading={field.loading} reload={field.reload} />
    </>
  )
  // 보기 모드는 시안대로 다운로드 아이콘 + 파일명 목록만 보인다(버튼·안내 문구 없음).
  const view = (
    <>
      {items !== undefined && (items.length === 0 ? '-' : (
        <div className="guarded-media-attachment-list">
          {items.map(item => (
            <button key={item.fileObjectId} type="button" className="guarded-media-attachment-list__item"
              aria-label={`${item.originalFileName} 다운로드`}
              onClick={() => {
                void downloadAdminFile({ fileObjectId: item.fileObjectId, fileName: item.originalFileName })
                  .catch(() => undefined)
              }}>
              <span className="guarded-media-attachment-list__icon" aria-hidden><FileDownloadRowIcon size={20} /></span>
              <span className="guarded-media-attachment-list__name">{item.originalFileName}</span>
            </button>
          ))}
        </div>
      ))}
      <MediaStatus error={field.error} loading={field.loading} reload={field.reload} />
    </>
  )
  return <DetailInfoForm.Row type="single">
    <DetailInfoForm.Field label="첨부 파일" labelWidth={labelWidth} fullRow readOnlyDisplay={!editable}
      view={view} edit={render(editable)} />
  </DetailInfoForm.Row>
}

export function GuardedUjatThumbnailField({
  target, editable, guideLines, labelWidth, title, buttonLabel,
}: MediaProps & { title: string; buttonLabel?: string }) {
  const field = useGuardedMediaField(target, 'thumbnail', editable, fetchGuardedUjatThumbnail,
    (value: GuardedUjatThumbnail) => ({ thumbnailFileObjectId: value.fileObjectId }))
  const thumbnail = field.data
  const fileId = thumbnail?.fileObjectId
  const [preview, setPreview] = useState<{ id: number; url: string } | null>(null)
  useEffect(() => {
    if (fileId == null) return
    let live = true
    let url: string | undefined
    void loadProgramThumbnailPreviewUrl(fileId).then(next => {
      if (!live) { releaseProgramThumbnailPreviewUrl(next); return }
      url = next
      setPreview({ id: fileId, url: next })
    }).catch(() => undefined)
    return () => { live = false; if (url) releaseProgramThumbnailPreviewUrl(url) }
  }, [fileId])
  const ready = field.ready && thumbnail != null && isUjatRecruitmentInfoWindowOpen(thumbnail.window)
  // 보기 모드도 시안대로 비활성 [파일 추가]와 안내 문구를 함께 보인다(readOnly로 숨기지 않음).
  const render = (editing: boolean) => (
    <div className="program-detail-info-tab__cell--thumbnail">
      {thumbnail !== undefined && (
        <ThumbnailUploadField previewUrl={fileId != null && preview?.id === fileId ? preview.url : undefined}
          previewAlt={title} fileName={fileId != null ? thumbnail.originalFileName || '썸네일.jpg' : null}
          guideLines={guideLines} buttonLabel={buttonLabel} maxBytes={RECRUIT_DETAIL_FILE_MAX_BYTES}
          sizeExceededMessage={RECRUIT_DETAIL_FILE_SIZE_EXCEEDED_MESSAGE} disabled={!editing || !ready}
          uploading={field.busy}
          onSelectFile={editing && ready ? file => {
            void field.run(async (snapshot, canCommit) => {
              if (!canCommit()) return
              const uploaded = await uploadAdminFileMaybeMock({ file,
                owner: programRecruitmentThumbnailOwner(target.recruitmentId), waitUntilAvailable: true })
              if (!canCommit()) return
              return replaceGuardedUjatThumbnail(target, snapshot, uploaded.fileObjectId)
            })
          } : undefined}
          onRemove={editing && ready ? () => {
            void field.run(async (snapshot, canCommit) => {
              if (!canCommit()) return
              return replaceGuardedUjatThumbnail(target, snapshot, null)
            })
          } : undefined}
        />
      )}
      <MediaStatus error={field.error} loading={field.loading} reload={field.reload} />
    </div>
  )
  return <DetailInfoForm.Row type="single">
    <DetailInfoForm.Field label="썸네일 이미지" labelWidth={labelWidth} fullRow readOnlyDisplay={!editable}
      view={render(false)} edit={render(editable)} />
  </DetailInfoForm.Row>
}
