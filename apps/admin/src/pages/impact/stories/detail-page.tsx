/**
 * 임팩트 스토리 상세
 * 공지사항 상세 페이지 스펙 정렬 + 카테고리 배지
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Spin } from 'antd'
import viewIconUrl from '@/shared/assets/icons/posts/view.svg'
import fileIconUrl from '@/shared/assets/icons/posts/file.svg'
import { AdminDetailBackLink, AdminDetailMoreMenu } from '@jakorea/admin-ui/post-detail'
import type { ImpactStory } from '@/entities/impact-stories/model/types'
import { formatDateTimeDot } from '@/shared/lib/format-display'
import {
  useImpactStoryCategories,
  useImpactStoryDetail,
  usePinnedImpactStoryCount,
  useRemoveImpactStories,
  useUpdateImpactStory,
} from '@/features/impact-stories/api/hooks'
import { impactStoriesQueryKeys } from '@/features/impact-stories/api/query-keys'
import { IMPACT_STORIES_CHANGED_EVENT } from '@/features/impact-stories/api/store'
import { impactStoryMutationFailureAlert } from '@/features/impact-stories/lib/mutation-failure-alert'
import {
  isStoryDeleteBlocked,
  isStoryDeleteBlockedError,
  STORY_DELETE_BLOCKED_ALERT,
  storyDeleteFailureAlert,
} from '@/features/impact-stories/lib/story-delete-blocked'
import { isPinLimitError } from '@/features/impact-stories/lib/pin-limits'
import { resolvePinnedCountExcludingSelf } from '@/features/impact-stories/lib/pinned-count-query'
import { StoryFormModal, type StoryFormValues } from '@/features/impact-stories/ui/story-form-modal'
import { StoryPinnedIcon } from '@/features/impact-stories/ui/story-pin-icon'
import { getJAKoreaHomepageAdminAPIAssetsSubset } from '@/shared/api/generated/assets/assets-api'
import { downloadFile } from '@/shared/lib/file-download'
import { useInvalidateOnWindowEvent } from '@/shared/lib/use-invalidate-on-window-event'
import { RichTextViewer, type Editor } from '@/shared/rich-text'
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

export function ImpactStoryDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { showAlert } = useCmsAlert()

  const detailQuery = useImpactStoryDetail(id)
  const categoriesQuery = useImpactStoryCategories()
  const updateMutation = useUpdateImpactStory()
  const removeMutation = useRemoveImpactStories()
  const pinCountQuery = usePinnedImpactStoryCount(id)

  useInvalidateOnWindowEvent(IMPACT_STORIES_CHANGED_EVENT, impactStoriesQueryKeys.lists())

  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const story = detailQuery.data ?? null
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data])
  const categoryName = useMemo(() => {
    if (!story) return ''
    return categories.find(c => c.id === story.categoryId)?.name ?? ''
  }, [categories, story])

  const goList = useCallback(() => {
    navigate({ pathname: '/impact/stories', search: location.search })
  }, [navigate, location.search])

  const handleDelete = useCallback(async () => {
    if (!id) return
    try {
      await removeMutation.mutateAsync([id])
      setDeleteOpen(false)
      goList()
      showDeleteCompletedAlert()
    } catch (error) {
      if (isStoryDeleteBlockedError(error)) setDeleteOpen(false)
      showAlert(storyDeleteFailureAlert(error))
    }
  }, [goList, id, removeMutation, showAlert])

  const handleFormSubmit = useCallback(
    async (values: StoryFormValues) => {
      if (!id) return
      try {
        await updateMutation.mutateAsync({ ...values, id })
        setEditOpen(false)
        void detailQuery.refetch()
        showUpdateCompletedAlert()
      } catch (error) {
        if (isPinLimitError(error)) {
          showAlert({
            title: '상단 고정 제한',
            content: error.message,
          })
          return
        }
        showAlert(
          impactStoryMutationFailureAlert(error, '게시글 저장에 실패했습니다. 다시 시도해 주세요.')
        )
      }
    },
    [detailQuery, id, showAlert, updateMutation]
  )

  if (detailQuery.isLoading) {
    return (
      <div className="impact-story-detail-page">
        <PageContentLoading variant="viewport" />
      </div>
    )
  }

  if (!story) {
    return (
      <div className="impact-story-detail-page">
        <div className="impact-story-detail-page__inner">
          <div className="impact-story-detail-page__empty-wrap">
            <p className="impact-story-detail-page__empty" role="alert">
              게시글을 찾을 수 없습니다.
            </p>
            <CmsButton variant="secondary" size="medium" type="button" onClick={goList}>
              목록
            </CmsButton>
          </div>
        </div>
      </div>
    )
  }

  return (
    <ImpactStoryDetailView
      story={story}
      categoryName={categoryName}
      categories={categories}
      pinnedCountExcludingSelf={resolvePinnedCountExcludingSelf(pinCountQuery, false)}
      onList={goList}
      onEdit={() => {
        void pinCountQuery.refetch()
        setEditOpen(true)
      }}
      onDelete={() => {
        if (isStoryDeleteBlocked(story)) {
          showAlert(STORY_DELETE_BLOCKED_ALERT)
          return
        }
        setDeleteOpen(true)
      }}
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
  story: ImpactStory
  categoryName: string
  categories: import('@/entities/impact-stories/model/types').ImpactStoryCategory[]
  pinnedCountExcludingSelf: number | null
  onList: () => void
  onEdit: () => void
  onDelete: () => void
  editOpen: boolean
  onEditCancel: () => void
  onEditSubmit: (values: StoryFormValues) => void
  editLoading: boolean
  /** 수정 팝업 안에서 이미 삭제 확인을 받았으므로 확인 팝업 없이 바로 삭제한다. */
  onEditDelete: () => void
  deleteOpen: boolean
  onDeleteCancel: () => void
  onDeleteConfirm: () => void
  deleteLoading: boolean
}

function MetaDivider() {
  return <span className="impact-story-detail-page__meta-divider" aria-hidden />
}

function ImpactStoryBody({ story }: { story: ImpactStory }) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const frameCleanupRef = useRef<(() => void) | null>(null)
  const [editorReady, setEditorReady] = useState(false)
  const [rawHtmlReady, setRawHtmlReady] = useState(false)
  const handleEditor = useCallback((editor: Editor | null) => {
    frameCleanupRef.current?.()
    frameCleanupRef.current = null

    if (!editor) {
      setEditorReady(false)
      setRawHtmlReady(false)
      return
    }

    setEditorReady(true)
    setRawHtmlReady(false)
    const frames = Array.from(
      bodyRef.current?.querySelectorAll<HTMLIFrameElement>('.rich-text-raw-html-block__frame') ?? []
    )

    if (frames.length === 0) {
      setRawHtmlReady(true)
      return
    }

    let pendingFrames = frames.length
    let active = true
    const handleFrameLoad = () => {
      if (!active) return
      pendingFrames -= 1
      if (pendingFrames === 0) setRawHtmlReady(true)
    }
    const cleanup = () => {
      active = false
      frames.forEach(frame => frame.removeEventListener('load', handleFrameLoad))
    }
    frameCleanupRef.current = cleanup

    frames.forEach(frame => {
      if (frame.contentDocument?.readyState === 'complete') {
        handleFrameLoad()
      } else {
        frame.addEventListener('load', handleFrameLoad, { once: true })
      }
    })
  }, [])
  useEffect(() => () => frameCleanupRef.current?.(), [])
  const isRendering = !editorReady || !rawHtmlReady
  const bodyClassName = [
    'impact-story-detail-page__body',
    isRendering ? 'impact-story-detail-page__body--rendering' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div ref={bodyRef} className={bodyClassName} aria-busy={isRendering}>
      {isRendering ? (
        <div
          className="impact-story-detail-page__body-loading"
          role="status"
          aria-label="본문을 렌더링하는 중"
        >
          <Spin size="large" />
        </div>
      ) : null}
      <RichTextViewer
        key={story.id}
        content={story.contentMarkdown}
        contentFormat={story.contentMarkdown.trim().startsWith('<') ? 'html' : 'markdown'}
        maxHeight="none"
        onEditor={handleEditor}
      />
    </div>
  )
}

function ImpactStoryDetailView({
  story,
  categoryName,
  categories,
  pinnedCountExcludingSelf,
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
  const handleAttachmentClick = useCallback(
    async (item: ImpactStory['attachments'][number]) => {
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

  const hasAttachments = story.attachments.length > 0

  return (
    <div className="impact-story-detail-page">
      <StoryFormModal
        open={editOpen}
        mode="edit"
        initial={story}
        categories={categories}
        pinnedCountExcludingSelf={pinnedCountExcludingSelf}
        confirmLoading={editLoading}
        deleteLoading={deleteLoading}
        onCancel={onEditCancel}
        onSubmit={onEditSubmit}
        onDelete={onEditDelete}
      />
      <ConfirmModal
        open={deleteOpen}
        title="게시글 삭제"
        content="이 게시글을 삭제하시겠습니까?\n삭제된 항목은 복구할 수 없습니다."
        confirmText="삭제"
        cancelText="취소"
        danger
        confirmLoading={deleteLoading}
        onCancel={onDeleteCancel}
        onConfirm={onDeleteConfirm}
      />

      <div className="impact-story-detail-page__inner">
        <div className="impact-story-detail-page__back-row">
          <AdminDetailBackLink onClick={onList} />
          <p className="impact-story-detail-page__hint">
            ※ 작성일은 어드민 화면에서만 노출되며, 홈페이지에서는 게시일만 노출됩니다.
          </p>
        </div>

        <div className="impact-story-detail-page__card">
          <div className="impact-story-detail-page__top-row">
            <div className="impact-story-detail-page__top-badges">
              <span
                className={
                  story.isPublic
                    ? 'impact-story-detail-page__badge impact-story-detail-page__badge--public'
                    : 'impact-story-detail-page__badge impact-story-detail-page__badge--private'
                }
              >
                {story.isPublic ? '공개' : '비공개'}
              </span>
              {categoryName ? (
                <span className="impact-story-detail-page__category">{categoryName}</span>
              ) : null}
            </div>
            <span className="admin-detail-top-actions">
              <span className="impact-story-detail-page__views">
                <img
                  className="impact-story-detail-page__views-icon"
                  src={viewIconUrl}
                  alt=""
                  width={20}
                  height={20}
                  aria-hidden
                />
                {story.viewCount.toLocaleString('ko-KR')}
              </span>
              <AdminDetailMoreMenu onEdit={onEdit} onDelete={onDelete} />
            </span>
          </div>

          <h1 className="impact-story-detail-page__title">
            {story.isPinned ? (
              <StoryPinnedIcon className="impact-story-detail-page__title-pin" size={20} />
            ) : null}
            <span className="impact-story-detail-page__title-text">{story.title}</span>
          </h1>

          <div className="impact-story-detail-page__meta">
            <span className="impact-story-detail-page__meta-text">
              작성일 : {formatMetaDate(story.createdAt)}
            </span>
            <MetaDivider />
            <span className="impact-story-detail-page__meta-text">
              게시일 : {formatMetaDate(story.publishedAt)}
            </span>
            <MetaDivider />
            <span className="impact-story-detail-page__meta-text">{story.authorName}</span>
          </div>

          {hasAttachments ? (
            <div className="impact-story-detail-page__attachments">
              <div className="impact-story-detail-page__attachments-head">
                <img
                  className="impact-story-detail-page__clip"
                  src={fileIconUrl}
                  alt=""
                  width={20}
                  height={20}
                  aria-hidden
                />
                <span>첨부 파일</span>
              </div>
              <ul className="impact-story-detail-page__attachments-list">
                {story.attachments.map(item => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="impact-story-detail-page__file"
                      onClick={() => {
                        void handleAttachmentClick(item)
                      }}
                    >
                      <img
                        className="impact-story-detail-page__file-icon"
                        src={fileDownloadBlackUrl}
                        alt=""
                        width={24}
                        height={24}
                        aria-hidden
                      />
                      <span className="impact-story-detail-page__file-name">{item.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <hr className="impact-story-detail-page__section-divider" />
          )}

          <ImpactStoryBody story={story} />
        </div>

        <div className="impact-story-detail-page__actions">
          <CmsButton variant="secondary" size="medium" type="button" onClick={onList}>
            목록
          </CmsButton>
          <div className="impact-story-detail-page__actions-right">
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
