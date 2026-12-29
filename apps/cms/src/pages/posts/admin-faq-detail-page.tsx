/**
 * 게시글 관리 — FAQ 상세 (관리자)
 */

import { Fragment, useCallback, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  NOTICE_DETAIL_UPDATED_AT_GUIDE,
  resolveNoticeDetailMetaDates,
} from '@/features/posts/lib/posts-detail-meta-dates'
import { Spin } from 'antd'
import { AdminDetailBackLink, AdminDetailMoreMenu } from '@jakorea/admin-ui/post-detail'
import { getPostsApiErrorMessage } from '@/features/posts/api/get-posts-api-error'
import { postsQueryKeys } from '@/features/posts/api/posts-query-keys'
import { useFaqDetailQuery } from '@/features/posts/hooks/use-faq-detail-query'
import { useFaqMutations } from '@/features/posts/hooks/use-faq-mutations'
import { useLeaveDeletedDetail } from '@/features/posts/hooks/use-leave-deleted-detail'
import { FaqFormModal } from '@/features/posts/ui/faq-form-modal'
import { resolvePostsDeleteConfirmCopy } from '@/features/posts/lib/posts-delete-confirm-copy'
import { NoticeDeleteConfirmModal } from '@/features/posts/ui/notice-delete-confirm-modal'
import { useAuthStore } from '@/features/auth/model/auth-store'
import { canPerformWriteAction } from '@/shared/utils/permissions'
import { ActionResultModal, CmsButton, showDeleteCompletedAlert } from '@/shared/ui'
import './admin-faq-detail-page.css'

const ADMIN_FAQ_LIST_PATH = '/admin/posts/faq'

export function AdminFaqDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuthStore()
  const canWrite = canPerformWriteAction(user)
  const { detailEnabled, goList, leaveToList, suspendDetailQuery, resumeDetailQuery } =
    useLeaveDeletedDetail(
      ADMIN_FAQ_LIST_PATH,
      id ? postsQueryKeys.faqs.detail(id) : undefined
    )
  const detailQuery = useFaqDetailQuery(id, { enabled: detailEnabled })
  const { deleteMutation } = useFaqMutations()

  const [editModalOpen, setEditModalOpen] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [actionResultOpen, setActionResultOpen] = useState(false)
  const [actionResultTitle, setActionResultTitle] = useState('')
  const [actionResultMessage, setActionResultMessage] = useState('')

  const faq = detailQuery.data

  const handleDelete = useCallback(() => {
    if (!canWrite || !id) return
    setDeleteConfirmOpen(true)
  }, [canWrite, id])

  const handleConfirmDelete = useCallback(async () => {
    if (!id) return
    suspendDetailQuery()
    try {
      await deleteMutation.mutateAsync(id)
      setDeleteConfirmOpen(false)
      showDeleteCompletedAlert({ onConfirm: leaveToList })
    } catch (error) {
      resumeDetailQuery()
      setActionResultTitle('FAQ 삭제 실패')
      setActionResultMessage(getPostsApiErrorMessage(error, '삭제에 실패했습니다.'))
      setActionResultOpen(true)
    }
  }, [deleteMutation, id, leaveToList, resumeDetailQuery, suspendDetailQuery])

  const handleEdit = useCallback(() => {
    if (!canWrite) return
    setEditModalOpen(true)
  }, [canWrite])

  if (detailQuery.isLoading) {
    return (
      <div className="admin-faq-detail-page">
        <div
          className="page-content-loading page-content-loading--viewport"
          role="status"
          aria-label="FAQ 불러오는 중"
        >
          <Spin size="large" />
        </div>
      </div>
    )
  }

  if (!faq) {
    return (
      <div className="admin-faq-detail-page">
        <div className="admin-faq-detail-page__inner">
          <div className="admin-faq-detail-page__empty-wrap">
            <p className="admin-faq-detail-page__empty">FAQ를 찾을 수 없습니다.</p>
            <CmsButton variant="secondary" size="medium" onClick={goList}>
              목록
            </CmsButton>
          </div>
        </div>
      </div>
    )
  }

  const metaDates = resolveNoticeDetailMetaDates(faq)
  const isPublic = faq.status === 'published'

  return (
    <div className="admin-faq-detail-page">
      <NoticeDeleteConfirmModal
        open={deleteConfirmOpen}
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        preset="faq"
        {...resolvePostsDeleteConfirmCopy('faq', 'single', 1, [faq.question])}
      />
      <FaqFormModal
        open={editModalOpen}
        mode="edit"
        faq={faq}
        onCancel={() => setEditModalOpen(false)}
        onSuccess={() => {
          setEditModalOpen(false)
        }}
        onDeleted={leaveToList}
      />
      <ActionResultModal
        open={actionResultOpen}
        title={actionResultTitle}
        body={actionResultMessage}
        onClose={() => setActionResultOpen(false)}
      />
      <div className="admin-faq-detail-page__inner">
        <div className="admin-faq-detail-page__top-bar">
          <AdminDetailBackLink onClick={goList} />
          <p className="admin-faq-detail-page__meta-guide">{NOTICE_DETAIL_UPDATED_AT_GUIDE}</p>
        </div>
        <div className="admin-faq-detail-page__card">
          <div className="admin-faq-detail-page__header">
            <div className="admin-faq-detail-page__top-row">
              <div className="admin-faq-detail-page__top-badges">
                <span
                  className={
                    isPublic
                      ? 'admin-faq-detail-page__badge admin-faq-detail-page__badge--public'
                      : 'admin-faq-detail-page__badge admin-faq-detail-page__badge--private'
                  }
                >
                  {isPublic ? '공개' : '비공개'}
                </span>
                {faq.category ? (
                  <span className="admin-faq-detail-page__category">{faq.category}</span>
                ) : null}
              </div>
              <span className="admin-detail-top-actions">
                <AdminDetailMoreMenu
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  disabled={!canWrite}
                />
              </span>
            </div>
            <h1 className="admin-faq-detail-page__title">{faq.question}</h1>
            <div className="admin-faq-detail-page__meta">
              {metaDates.map((item, index) => (
                <Fragment key={item.key}>
                  {index > 0 ? (
                    <span className="admin-faq-detail-page__meta-divider" aria-hidden />
                  ) : null}
                  <span className="admin-faq-detail-page__meta-text">{item.text}</span>
                </Fragment>
              ))}
              {faq.author ? (
                <>
                  <span className="admin-faq-detail-page__meta-divider" aria-hidden />
                  <span className="admin-faq-detail-page__meta-text">{faq.author}</span>
                </>
              ) : null}
            </div>
          </div>
          <hr className="admin-faq-detail-page__section-divider" />
          <div className="admin-faq-detail-page__body">
            {/* 답변은 일반 텍스트 — 줄바꿈 그대로 표시 */}
            <p className="admin-faq-detail-page__answer">{faq.answer}</p>
          </div>
        </div>
        <div className="admin-faq-detail-page__actions">
          <CmsButton variant="secondary" size="large" onClick={goList}>
            목록
          </CmsButton>
          <div className="admin-faq-detail-page__actions-right">
            {/* 시안: 목록·삭제·수정 모두 large(16/600) — 목록 툴바용 14px 라벨 클래스를 쓰지 않는다 */}
            <CmsButton variant="delete" size="large" onClick={handleDelete}>
              삭제
            </CmsButton>
            <CmsButton variant="primary" size="large" adminAction="write" onClick={handleEdit}>
              수정
            </CmsButton>
          </div>
        </div>
      </div>
    </div>
  )
}
