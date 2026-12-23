import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { Spin } from 'antd'
import { getPostsApiErrorMessage } from '@/features/posts/api/get-posts-api-error'
import { useInquiryDetailQuery } from '@/features/posts/hooks/use-inquiry-detail-query'
import { useInquiryMutations } from '@/features/posts/hooks/use-inquiry-mutations'
import { invalidateInquiryLists } from '@/features/posts/lib/inquiry-query-cache'
import { getApiErrorHttpStatus } from '@/shared/lib/extract-api-error-message'
import { isGlobalApiErrorAlertShown } from '@/shared/lib/show-global-api-error-alert'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import {
  ActionResultModal,
  CmsButton,
  CmsTextArea,
  ContentModal,
  showRegisterCompletedAlert,
  useCmsAlert,
} from '@/shared/ui'
import {
  REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
  REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
} from '@/shared/constants/messages'
import { CONTENT_MODAL_FOOTER_START_CLASS } from '@jakorea/admin-ui/modal'
import './admin-inquiry-detail-modal.css'

export interface AdminInquiryDetailModalProps {
  open: boolean
  inquiryId: string | null
  onCancel: () => void
  /** 답변 저장 후 (목록 동기화 등) */
  onSuccess: () => void
  /** 단건 삭제 확인으로 넘기기 전 id 전달 */
  onDeleteClick: (id: string) => void
}

export function AdminInquiryDetailModal({
  open,
  inquiryId,
  onCancel,
  onSuccess,
  onDeleteClick,
}: AdminInquiryDetailModalProps) {
  const detailQuery = useInquiryDetailQuery(inquiryId, open)
  const queryClient = useQueryClient()
  const { replyMutation } = useInquiryMutations()
  const { showAlert } = useCmsAlert()
  const detail = detailQuery.detail

  // 볼 수 없는 문의(403)·없는 문의(404)는 상세를 띄우지 않고 공통 오류 팝업만 남긴다
  const isForbidden = detailQuery.privacyFailure === 'forbidden'
  const isNotFound = getApiErrorHttpStatus(detailQuery.error) === 404
  const isUnavailable = isForbidden || isNotFound
  useEffect(() => {
    if (!open || !isUnavailable) return
    if (isNotFound) void invalidateInquiryLists(queryClient)
    onCancel()
  }, [isNotFound, isUnavailable, onCancel, open, queryClient])

  const [answerText, setAnswerText] = useState('')
  const [actionResultOpen, setActionResultOpen] = useState(false)
  const [actionResultTitle, setActionResultTitle] = useState('')
  const [actionResultMessage, setActionResultMessage] = useState('')

  useEffect(() => {
    if (open) setAnswerText('')
  }, [inquiryId, open])

  // 등록 실패 후 상세를 다시 불러와도 작성 중인 답변은 덮어쓰지 않는다
  useEffect(() => {
    if (!open) return
    setAnswerText(prev => (prev.trim() ? prev : (detail?.answerMarkdown ?? '')))
  }, [detail?.answerMarkdown, inquiryId, open])

  const isAnswerRegistered =
    detail?.status === 'ANSWERED' || Boolean(detail?.answerMarkdown?.trim())
  // 답변·삭제 가능 여부는 서로 독립된 서버 판정을 따른다
  const canAnswer = detail?.canAnswer === true && !isAnswerRegistered
  const canDelete = detail?.canDelete === true && !isAnswerRegistered

  const handleReplySubmit = useCallback(async () => {
    if (!detail || !canAnswer) return
    const md = answerText.trim()
    if (md === '') {
      // 시안: 답변이 비면 인라인 오류 대신 공통 「필수 항목 미입력 안내」 팝업, 등록하지 않음
      showAlert({
        title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
        content: REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
      })
      return
    }
    try {
      await replyMutation.mutateAsync({ inquiryId: detail.id, content: md })
      onSuccess()
      onCancel()
      showRegisterCompletedAlert()
    } catch (error) {
      // 공통 오류 팝업이 이미 안내했으면 실패 안내를 겹쳐 띄우지 않는다
      if (isGlobalApiErrorAlertShown(error)) return
      setActionResultTitle('답변 등록 실패')
      setActionResultMessage(getPostsApiErrorMessage(error, '답변 등록에 실패했습니다.'))
      setActionResultOpen(true)
    }
  }, [answerText, canAnswer, detail, onCancel, onSuccess, replyMutation, showAlert])

  const handleDelete = useCallback(() => {
    if (!detail || !canDelete) return
    onDeleteClick(detail.id)
  }, [canDelete, detail, onDeleteClick])

  const footer = (
    <>
      {/* 시안: [삭제]는 왼쪽 끝, [취소][답변 등록]은 오른쪽 — 공용 팝업 하단 왼쪽 고정 클래스 */}
      <CmsButton
        className={CONTENT_MODAL_FOOTER_START_CLASS}
        variant="delete"
        size="medium"
        onClick={handleDelete}
        disabled={!canDelete} >
        삭제
      </CmsButton>
      <div className="admin-inquiry-detail-modal__footer-right">
        <CmsButton variant="secondary" size="medium" onClick={onCancel}>
          취소
        </CmsButton>
        <CmsButton
          variant="primary"
          size="medium"
          onClick={handleReplySubmit}
          adminAction="send"
          disabled={!canAnswer || replyMutation.isPending} >
          답변 등록
        </CmsButton>
      </div>
    </>
  )

  return (
    <>
      <ContentModal
        open={open && !isUnavailable}
        onCancel={onCancel}
        title="문의상세"
        size="large"
        width={1400}
        className="admin-inquiry-detail-modal"
        wrapClassName="admin-inquiry-detail-modal-wrap"
        footer={footer}
        zIndex={1100}
      >
        {detailQuery.isLoading ? (
          <div
            className="admin-inquiry-detail-modal__empty admin-inquiry-detail-modal__loading"
            role="status"
            aria-label="문의 불러오는 중"
          >
            <Spin size="large" />
          </div>
        ) : detailQuery.privacyMessage ? (
          <div className="admin-inquiry-detail-modal__empty" role="alert">
            {detailQuery.privacyMessage}
          </div>
        ) : detailQuery.isError ? (
          <div className="admin-inquiry-detail-modal__empty" role="alert">
            {getPostsApiErrorMessage(detailQuery.error, '문의를 불러올 수 없습니다.')}
          </div>
        ) : !detail ? (
          <div className="admin-inquiry-detail-modal__empty">문의를 불러올 수 없습니다.</div>
        ) : (
          <div className="admin-inquiry-detail-modal__inner">
            <section className="admin-inquiry-detail-modal__section">
              <DetailInfoForm
                title="문의내용"
                mode="view"
                className="admin-inquiry-detail-modal__content-form"
              >
                <DetailInfoForm.Row type="double">
                  <DetailInfoForm.Field label="문의 회원명" view={detail.memberName} />
                  <DetailInfoForm.Field
                    label="문의일시"
                    view={dayjs(detail.createdAt).format('YYYY.MM.DD HH:mm:ss')}
                  />
                </DetailInfoForm.Row>
                <DetailInfoForm.Row type="double">
                  <DetailInfoForm.Field label="연락처" view={detail.phone} />
                  <DetailInfoForm.Field label="이메일" view={detail.email} />
                </DetailInfoForm.Row>
                <DetailInfoForm.Row type="double">
                  <DetailInfoForm.Field label="카테고리" view={detail.category} />
                  <DetailInfoForm.Field
                    label="답변 현황"
                    view={
                      detail.status === 'PENDING' ? (
                        <span className="admin-inquiry-detail-modal__status admin-inquiry-detail-modal__status--pending">
                          답변 대기
                        </span>
                      ) : (
                        <span className="admin-inquiry-detail-modal__status admin-inquiry-detail-modal__status--answered">
                          답변 완료
                        </span>
                      )
                    }
                  />
                </DetailInfoForm.Row>
                <DetailInfoForm.Row type="single">
                  <DetailInfoForm.Field
                    label="프로그램명"
                    fullRow
                    view={
                      detail.programName == null || detail.programName === ''
                        ? '-'
                        : detail.programName
                    }
                  />
                </DetailInfoForm.Row>
                <DetailInfoForm.Row type="single">
                  <DetailInfoForm.Field label="문의 제목" fullRow view={detail.title} />
                </DetailInfoForm.Row>
                <DetailInfoForm.Row type="single">
                  <DetailInfoForm.Field
                    label="문의 내용"
                    fullRow
                    view={
                      <div className="admin-inquiry-detail-modal__body-viewer">{detail.body}</div>
                    }
                  />
                </DetailInfoForm.Row>
              </DetailInfoForm>
            </section>

            <section className="admin-inquiry-detail-modal__section">
              <CmsTextArea
                className="admin-inquiry-detail-modal__answer-field"
                label="내용 (답변)"
                required={!isAnswerRegistered}
                inputSize="large"
                width="100%"
                value={answerText}
                onChange={e => setAnswerText(e.target.value)}
                placeholder="내용을 입력해 주세요"
                disabled={!canAnswer}
              />
            </section>
          </div>
        )}
      </ContentModal>
      <ActionResultModal
        open={actionResultOpen}
        title={actionResultTitle}
        body={actionResultMessage}
        onClose={() => setActionResultOpen(false)}
        zIndex={1200}
      />
    </>
  )
}
