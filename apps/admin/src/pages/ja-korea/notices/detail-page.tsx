/**
 * 공지사항 상세
 * CMS admin-notice-detail-page 레이아웃·타이포 미러 + Admin 메타(작성일/게시일)
 * @see apps/cms/src/pages/posts/admin-notice-detail-page.tsx
 * @see apps/cms/src/pages/posts/admin-notice-detail-page.css
 */

import { useCallback, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import viewIconUrl from '@/shared/assets/icons/posts/view.svg'
import fileIconUrl from '@/shared/assets/icons/posts/file.svg'
import { AdminDetailBackLink, AdminDetailMoreMenu } from '@jakorea/admin-ui/post-detail'
import type { Notice } from '@/entities/notices/model/types'
import {
  useNoticeDetail,
  useRemoveNotices,
  useUpdateNotice,
} from '@/features/notices/api/hooks'
import { noticesQueryKeys } from '@/features/notices/api/query-keys'
import { NOTICES_CHANGED_EVENT } from '@/features/notices/api/store'
import { noticeMutationFailureAlert } from '@/features/notices/lib/mutation-failure-alert'
import {
  NoticeFormModal,
  type NoticeFormValues,
} from '@/features/notices/ui/notice-form-modal'
import { NoticePinnedIcon } from '@/features/notices/ui/notice-pin-icon'
import { getJAKoreaHomepageAdminAPIAssetsSubset } from '@/shared/api/generated/assets/assets-api'
import { downloadFile } from '@/shared/lib/file-download'
import { formatDateTimeDot } from '@/shared/lib/format-display'
import { useInvalidateOnWindowEvent } from '@/shared/lib/use-invalidate-on-window-event'
import { RichTextViewer } from '@/shared/rich-text'
import {
  CmsButton,
  ConfirmModal,
  PageContentLoading,
  showDeleteCompletedAlert,
  showUpdateCompletedAlert,
  useCmsAlert,
} from '@/shared/ui'

import fileDownloadBlackUrl from '@/shared/ui/icons/file-download-black.svg'

import './detail-page.css'

function formatMetaDate(iso: string): string {
  return formatDateTimeDot(iso)
}

function resolveNoticeBodyFormat(content: string): 'markdown' | 'html' {
  return content.trim().startsWith('<') ? 'html' : 'markdown'
}

export function NoticeDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { showAlert } = useCmsAlert()

  const detailQuery = useNoticeDetail(id)
  const updateMutation = useUpdateNotice()
  const removeMutation = useRemoveNotices()

  useInvalidateOnWindowEvent(NOTICES_CHANGED_EVENT, noticesQueryKeys.all)

  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const notice = detailQuery.data ?? null

  const goList = useCallback(
    (replace = false) => {
      navigate({ pathname: '/ja-korea/notices', search: location.search }, { replace })
    },
    [navigate, location.search]
  )

  const handleDelete = useCallback(async () => {
    if (!id) return
    try {
      await removeMutation.mutateAsync([id])
      // 상세 캐시 제거 직후 빈 화면이 보이지 않도록 즉시 목록으로 교체 이동
      goList(true)
      showDeleteCompletedAlert()
    } catch {
      setDeleteOpen(false)
      showAlert({
        title: '삭제 실패',
        content: '공지 삭제에 실패했습니다. 다시 시도해 주세요.',
      })
    }
  }, [goList, id, removeMutation, showAlert])

  const handleFormSubmit = useCallback(
    async (values: NoticeFormValues) => {
      if (!id) return
      try {
        await updateMutation.mutateAsync({ ...values, id })
        setEditOpen(false)
        void detailQuery.refetch()
        showUpdateCompletedAlert()
      } catch (error) {
        showAlert(
          noticeMutationFailureAlert(
            error,
            '공지 저장에 실패했습니다. 다시 시도해 주세요.',
          ),
        )
      }
    },
    [detailQuery, id, showAlert, updateMutation]
  )

  // 삭제 성공 직후 목록 이동 전: 빈 상태(찾을 수 없음) 대신 로딩 유지
  if (removeMutation.isSuccess || (removeMutation.isPending && !notice)) {
    return (
      <div className="notice-detail-page">
        <PageContentLoading variant="viewport" />
      </div>
    )
  }

  if (detailQuery.isLoading) {
    return (
      <div className="notice-detail-page">
        <PageContentLoading variant="viewport" />
      </div>
    )
  }

  if (!notice) {
    return (
      <div className="notice-detail-page">
        <div className="notice-detail-page__inner">
          <div className="notice-detail-page__empty-wrap">
            <p className="notice-detail-page__empty" role="alert">
              공지를 찾을 수 없습니다.
            </p>
            <CmsButton variant="secondary" size="medium" type="button" onClick={() => goList()}>
              목록
            </CmsButton>
          </div>
        </div>
      </div>
    )
  }

  return (
    <NoticeDetailView
      notice={notice}
      onList={() => goList()}
      onEdit={() => setEditOpen(true)}
      onDelete={() => setDeleteOpen(true)}
      editOpen={editOpen}
      onEditCancel={() => setEditOpen(false)}
      onEditSubmit={values => {
        void handleFormSubmit(values)
      }}
      editLoading={updateMutation.isPending}
      onEditDelete={() => {
        void handleDelete()
      }}
      deleteOpen={deleteOpen}
      onDeleteCancel={() => setDeleteOpen(false)}
      onDeleteConfirm={() => {
        void handleDelete()
      }}
      deleteLoading={removeMutation.isPending}
    />
  )
}

type DetailViewProps = {
  notice: Notice
  onList: () => void
  onEdit: () => void
  onDelete: () => void
  editOpen: boolean
  onEditCancel: () => void
  onEditSubmit: (values: NoticeFormValues) => void
  editLoading: boolean
  /** 수정 팝업 안에서 이미 삭제 확인을 받았으므로 확인 팝업 없이 바로 삭제한다. */
  onEditDelete: () => void
  deleteOpen: boolean
  onDeleteCancel: () => void
  onDeleteConfirm: () => void
  deleteLoading: boolean
}

function MetaDivider() {
  return <span className="notice-detail-page__meta-divider" aria-hidden />
}

function NoticeDetailView({
  notice,
  onList,
  onEdit,
  onDelete,
  editOpen,
  onEditCancel,
  onEditSubmit,
  editLoading,
  onEditDelete,
  deleteOpen,
  onDeleteCancel,
  onDeleteConfirm,
  deleteLoading,
}: DetailViewProps) {
  const { showAlert } = useCmsAlert()
  // 임팩트 스토리 상세와 동일: assetId가 있으면 다운로드 API로 받은 주소로 내려받는다
  const handleAttachmentClick = useCallback(
    async (item: Notice['attachments'][number]) => {
      try {
        let url = item.dataUrl
        if (item.assetId != null && item.assetId > 0) {
          const res = await getJAKoreaHomepageAdminAPIAssetsSubset().download1(item.assetId)
          if (res.downloadUrl) url = res.downloadUrl
        }
        await downloadFile(item.name, url)
      } catch {
        showAlert({
          title: '다운로드 실패',
          content: '첨부파일 다운로드에 실패했습니다. 다시 시도해 주세요.',
        })
      }
    },
    [showAlert]
  )

  const hasAttachments = notice.attachments.length > 0

  return (
    <div className="notice-detail-page">
      <NoticeFormModal
        open={editOpen}
        mode="edit"
        initial={notice}
        confirmLoading={editLoading}
        deleteLoading={deleteLoading}
        onCancel={onEditCancel}
        onSubmit={onEditSubmit}
        onDelete={onEditDelete}
      />
      <ConfirmModal
        open={deleteOpen}
        title="공지사항 삭제"
        content="이 공지사항을 삭제하시겠습니까?\n삭제된 항목은 복구할 수 없습니다."
        confirmText="삭제"
        cancelText="취소"
        danger
        confirmLoading={deleteLoading}
        onCancel={onDeleteCancel}
        onConfirm={onDeleteConfirm}
      />

      <div className="notice-detail-page__inner">
        <div className="notice-detail-page__back-row">
          <AdminDetailBackLink onClick={onList} />
          <p className="notice-detail-page__hint">
            ※ 작성일은 어드민 화면에서만 노출되며, 홈페이지에서는 게시일만 노출됩니다.
          </p>
        </div>

        <div className="notice-detail-page__card">
          <div className="notice-detail-page__top-row">
            <span
              className={
                notice.isPublic
                  ? 'notice-detail-page__badge notice-detail-page__badge--public'
                  : 'notice-detail-page__badge notice-detail-page__badge--private'
              }
            >
              {notice.isPublic ? '공개' : '비공개'}
            </span>
            <span className="admin-detail-top-actions">
              <span className="notice-detail-page__views">
                <img
                  className="notice-detail-page__views-icon"
                  src={viewIconUrl}
                  alt=""
                  width={20}
                  height={20}
                  aria-hidden
                />
                {notice.viewCount.toLocaleString('ko-KR')}
              </span>
              <AdminDetailMoreMenu onEdit={onEdit} onDelete={onDelete} />
            </span>
          </div>

          <h1 className="notice-detail-page__title">
            {notice.isPinned ? (
              <NoticePinnedIcon className="notice-detail-page__title-pin" size={20} />
            ) : null}
            <span className="notice-detail-page__title-text">{notice.title}</span>
          </h1>

          <div className="notice-detail-page__meta">
            <span className="notice-detail-page__meta-text">
              작성일 : {formatMetaDate(notice.createdAt)}
            </span>
            <MetaDivider />
            <span className="notice-detail-page__meta-text">
              게시일 : {formatMetaDate(notice.publishedAt)}
            </span>
            <MetaDivider />
            <span className="notice-detail-page__meta-text">{notice.authorName}</span>
          </div>

          {hasAttachments ? (
            <div className="notice-detail-page__attachments">
              <div className="notice-detail-page__attachments-head">
                <img
                  className="notice-detail-page__clip"
                  src={fileIconUrl}
                  alt=""
                  width={20}
                  height={20}
                  aria-hidden
                />
                <span>첨부 파일</span>
              </div>
              <ul className="notice-detail-page__attachments-list">
                {notice.attachments.map(item => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="notice-detail-page__file"
                      onClick={() => {
                        void handleAttachmentClick(item)
                      }}
                    >
                      <img
                        className="notice-detail-page__file-icon"
                        src={fileDownloadBlackUrl}
                        alt=""
                        width={24}
                        height={24}
                        aria-hidden
                      />
                      <span className="notice-detail-page__file-name">{item.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <hr className="notice-detail-page__section-divider" />
          )}

          <div className="notice-detail-page__body">
            <RichTextViewer
              content={notice.contentMarkdown}
              contentFormat={resolveNoticeBodyFormat(notice.contentMarkdown)}
              maxHeight="none"
            />
          </div>
        </div>

        <div className="notice-detail-page__actions">
          <CmsButton variant="secondary" size="medium" type="button" onClick={onList}>
            목록
          </CmsButton>
          <div className="notice-detail-page__actions-right">
            <CmsButton variant="delete" size="medium" type="button" onClick={onDelete}>
              삭제
            </CmsButton>
            <CmsButton variant="primary" size="medium" type="button" onClick={onEdit}>
              수정
            </CmsButton>
          </div>
        </div>
      </div>
    </div>
  )
}
