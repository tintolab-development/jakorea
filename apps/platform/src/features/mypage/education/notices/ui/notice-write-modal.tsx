import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ProgramDetail } from '@/features/program'
import type { ProgramApplicationType } from '../../applications/api/types'
import {
  useCreateApplicationNoticeMutation,
  useUpdateApplicationNoticeMutation,
} from '../../applications/api/activity-hooks'
import { uploadMemberPortalFile } from '@/features/mypage/instructor-apply/api/member-file-upload'
import type { EducationInProgressFile, EducationInProgressNotice } from '../model/types'
import { deriveNoticeTitleFromHtml, isNoticeHtmlContentEmpty } from '../lib/derive-notice-title'
import {
  NOTICE_ATTACH_ACCEPT,
  NOTICE_ATTACH_FORMATS_LABEL,
  NOTICE_ATTACH_HINT,
  isNoticeAttachmentTypeAllowed,
  validateNoticeAttachmentFile,
  validateNoticeAttachmentsBatch,
  PORTAL_PROGRAM_POST_INLINE_IMAGE_FILE_PURPOSE,
} from '../lib/notice-attach-policy'
import { resolvePortalNoticeWriteErrorMessage } from '../lib/notice-write-errors'
import { collectNoticeInlineImageFileObjectIds } from '../lib/validate-notice-content'
import {
  buildPostWriteAudienceOptions,
  buildPostWriteVisibilityType,
  defaultPostWriteAudience,
  reconcilePostWriteAudienceSelection,
  type PostWriteAudienceApiKey,
} from '../lib/post-write-audience'
import { isRemoteApiConfigured } from '@/shared/lib/api-remote-env'
import { PLATFORM_ALERT_COPY, buildFileTypeInvalidAlertCopy } from '@/shared/lib/platform-alert-copy'
import {
  buildRequiredMissingAlertCopy,
  type RequiredMissingAlertCopy,
} from '@/shared/lib/required-missing-alert'
import {
  educationNoticeAlert,
  resolveEducationErrorAlert,
  type EducationAlert,
} from '../../shared/lib/education-error-alert'
import { PfRichTextEditor, useRichTextEditor } from '@/shared/rich-text'
import {
  PFAlertModal,
  PFRequiredMissingAlert,
  PFButton,
  PFCheckbox,
  PFDescriptionList,
  PFFormFileAttach,
  PFItemDeleteButton,
  PFModal,
  PF_MODAL_FULL_PAGE_SCROLL_AREA_CLASS,
  PFText,
} from '@/shared/ui'
import styles from './notice-write-modal.module.css'

type PendingAttachment = {
  id: string
  file: File
}

const EMPTY_EXISTING_ATTACHMENTS: readonly EducationInProgressFile[] = []

type EducationProgramNoticeWriteModalProps = {
  open: boolean
  onClose: () => void
  applicationType: ProgramApplicationType
  applicationId: string
  program: ProgramDetail
  authorDisplayName: string
  notice?: EducationInProgressNotice | null
  existingAttachments?: readonly EducationInProgressFile[]
  onSaved?: () => void
}

export function EducationProgramNoticeWriteModal({
  open,
  onClose,
  applicationType,
  applicationId,
  program,
  authorDisplayName: _authorDisplayName,
  notice = null,
  existingAttachments = EMPTY_EXISTING_ATTACHMENTS,
  onSaved,
}: EducationProgramNoticeWriteModalProps) {
  const editing = notice != null
  const [audience, setAudience] = useState<PostWriteAudienceApiKey[]>(() =>
    defaultPostWriteAudience(program)
  )
  const [existingAttachmentItems, setExistingAttachmentItems] = useState<EducationInProgressFile[]>(
    []
  )
  const [attachments, setAttachments] = useState<PendingAttachment[]>([])
  const [alert, setAlert] = useState<EducationAlert | null>(null)
  const [requiredMissing, setRequiredMissing] = useState<RequiredMissingAlertCopy | null>(null)

  const audienceOptions = useMemo(() => buildPostWriteAudienceOptions(program), [program])
  const [editorEpoch, setEditorEpoch] = useState(0)
  useEffect(() => {
    if (open) setEditorEpoch(epoch => epoch + 1)
  }, [open])

  const noticeId = notice?.id ?? ''
  const editorResetKey = open
    ? `education-notice-${editing ? `edit-${noticeId}` : 'write'}-${applicationId}-${editorEpoch}`
    : 'closed'

  const resolveNoticeImageSrc = useCallback(async (file: File) => {
    const fileObjectId = await uploadMemberPortalFile({
      file,
      filePurpose: PORTAL_PROGRAM_POST_INLINE_IMAGE_FILE_PURPOSE,
    })
    const referenceToken = `file-object:${fileObjectId}`
    return { src: referenceToken, persistSrc: referenceToken }
  }, [])

  const { editor, api } = useRichTextEditor({
    enabled: open,
    initialContent: notice?.content ?? '',
    contentFormat: 'html',
    placeholder: '안내사항을 입력해 주세요',
    resetKey: editorResetKey,
    resolveImageSrc: resolveNoticeImageSrc,
  })

  const createMutation = useCreateApplicationNoticeMutation(applicationType, applicationId)
  const updateMutation = useUpdateApplicationNoticeMutation(applicationType, applicationId)

  useEffect(() => {
    if (!open) return
    setAudience(defaultPostWriteAudience(program))
    setExistingAttachmentItems([...existingAttachments])
    setAttachments([])
    setAlert(null)
    setRequiredMissing(null)
  }, [editing, existingAttachments, open, program])

  const toggleAudience = (value: PostWriteAudienceApiKey, checked: boolean) => {
    setAudience(prev => {
      const next = checked ? [...prev, value] : prev.filter(key => key !== value)
      return reconcilePostWriteAudienceSelection(next, program)
    })
  }

  const handleAddFile = (file: File) => {
    if (!isNoticeAttachmentTypeAllowed(file)) {
      setAlert(buildFileTypeInvalidAlertCopy(NOTICE_ATTACH_FORMATS_LABEL))
      return
    }
    // 용량·개수 초과는 시안에 따로 없어 「안내」 팝업
    const validationError = validateNoticeAttachmentFile(file)
    if (validationError) {
      setAlert(educationNoticeAlert(validationError))
      return
    }
    const batchError = validateNoticeAttachmentsBatch(
      [
        ...existingAttachmentItems.map(item => ({ size: item.fileSizeBytes })),
        ...attachments.map(item => item.file),
      ],
      [file]
    )
    if (batchError) {
      setAlert(educationNoticeAlert(batchError))
      return
    }
    setAttachments(prev => [...prev, { id: `${Date.now()}-${file.name}`, file }])
  }

  const handleRemoveFile = (id: string) => {
    setAttachments(prev => prev.filter(item => item.id !== id))
  }

  const handleRemoveExistingFile = (id: string) => {
    setExistingAttachmentItems(prev => prev.filter(item => item.id !== id))
  }

  const handleSubmit = async () => {
    const content = (api?.getHTML() ?? '').trim()
    // 시안 「필수 항목 미입력 (항목명 노출)」 — 빠진 필수 항목명을 모두 보여 준다
    const missingLabels = [
      ...(audience.length === 0 ? ['게시글 공개 범위'] : []),
      ...(isNoticeHtmlContentEmpty(content) ? ['안내사항 내용'] : []),
    ]
    if (missingLabels.length > 0) {
      setRequiredMissing(buildRequiredMissingAlertCopy({ kind: 'field', labels: missingLabels }))
      return
    }
    const inlineImageFileObjectIds = collectNoticeInlineImageFileObjectIds(content)
    if (inlineImageFileObjectIds == null) {
      setAlert(educationNoticeAlert('본문 이미지는 파일로 삽입해 주세요.'))
      return
    }

    const attachmentFileObjectIds = existingAttachmentItems.flatMap(file => {
      const fileObjectId = file.fileObjectId
      return typeof fileObjectId === 'number' && Number.isInteger(fileObjectId) && fileObjectId > 0
        ? [fileObjectId]
        : []
    })
    if (editing && attachmentFileObjectIds.length !== existingAttachmentItems.length) {
      setAlert(PLATFORM_ALERT_COPY.requestFailed)
      return
    }

    const title = deriveNoticeTitleFromHtml(content)
    const visibilityType = buildPostWriteVisibilityType(audience)
    const organizationApplicationId =
      program.programAudience === 'organization' ? Number(applicationId) : undefined
    const orgId =
      organizationApplicationId != null && !Number.isNaN(organizationApplicationId)
        ? organizationApplicationId
        : undefined

    if (!isRemoteApiConfigured()) {
      setAlert(educationNoticeAlert('API가 설정되지 않아 등록할 수 없습니다.'))
      return
    }

    try {
      if (editing) {
        await updateMutation.mutateAsync({
          postId: notice.id,
          content,
          inlineImageFileObjectIds,
          attachmentFileObjectIds,
          attachmentFiles: attachments.map(item => item.file),
        })
      } else {
        await createMutation.mutateAsync({
          title,
          content,
          visibilityType,
          organizationApplicationId: orgId,
          attachmentFiles: attachments.map(item => item.file),
          inlineImageFileObjectIds,
        })
      }
      onSaved?.()
      onClose()
    } catch (error) {
      setAlert(resolveEducationErrorAlert(error, resolvePortalNoticeWriteErrorMessage))
    }
  }

  const submitting = createMutation.isPending || updateMutation.isPending

  return (
    <>
      <PFModal
        showCloseButton={false}
        open={open}
        onClose={submitting ? () => {} : onClose}
        title={editing ? '안내사항 수정하기' : '안내사항 작성하기'}
        size="lg"
        mobilePlacement="full"
        className={styles.modal}
      >
        <div className={`${styles.body} ${PF_MODAL_FULL_PAGE_SCROLL_AREA_CLASS}`}>
          {!editing ? (
            <div className={styles.audienceField}>
              <div className={styles.audienceLabel}>
                <PFText
                  as="span"
                  typo="label-md"
                  color="neutral-warm-600"
                  className={styles.audienceLabelText}
                >
                  게시글 공개 범위
                </PFText>
                <PFText
                  as="span"
                  typo="bd-lg-sb"
                  color="error"
                  className={styles.audienceLabelRequired}
                  aria-hidden
                >
                  *
                </PFText>
              </div>
              <div className={styles.audienceChecks}>
                {audienceOptions.map(option => (
                  <PFCheckbox
                    className={styles.audienceCheck}
                    key={option.value}
                    size="large"
                    checked={audience.includes(option.value)}
                    onChange={event => toggleAudience(option.value, event.target.checked)}
                  >
                    {option.label}
                  </PFCheckbox>
                ))}
              </div>
            </div>
          ) : null}

          <div className={styles.editorWrap}>
            <PfRichTextEditor
              editor={editor}
              className={styles.editor}
              allowImageUrl={false}
              resolveImageSrc={resolveNoticeImageSrc}
            />
          </div>

          <section className={styles.attachSection} aria-label="파일 첨부">
            <PFText as="p" typo="label-md" color="neutral-warm-600" className={styles.attachLabel}>
              파일 첨부
            </PFText>
            <PFFormFileAttach
              className={styles.addFileButton}
              accept={NOTICE_ATTACH_ACCEPT}
              buttonLabel="파일 추가하기"
              buttonVariant="tertiary"
              buttonSize="xlarge"
              buttonFullWidth
              disabled={submitting}
              onFileSelect={handleAddFile}
            />
            <PFDescriptionList
              items={[
                NOTICE_ATTACH_HINT,
                '첨부파일명에 특수문자 포함된 경우, 등록 시 오류가 발생할 수 있습니다.',
              ]}
            />
            {existingAttachmentItems.length > 0 || attachments.length > 0 ? (
              <ul className={styles.attachList} aria-label="첨부된 파일">
                {existingAttachmentItems.map(file => (
                  <li key={file.id} className={styles.attachListRow}>
                    <PFText
                      as="span"
                      typo="bd-md-md"
                      color="black"
                      className={styles.attachFileName}
                      title={file.fileName}
                    >
                      {file.fileName}
                    </PFText>
                    <PFItemDeleteButton
                      aria-label={`${file.fileName} 삭제`}
                      disabled={submitting}
                      onClick={() => handleRemoveExistingFile(file.id)}
                    />
                  </li>
                ))}
                {attachments.map(item => (
                  <li key={item.id} className={styles.attachListRow}>
                    <PFText
                      as="span"
                      typo="bd-md-md"
                      color="black"
                      className={styles.attachFileName}
                      title={item.file.name}
                    >
                      {item.file.name}
                    </PFText>
                    <PFItemDeleteButton
                      aria-label={`${item.file.name} 삭제`}
                      disabled={submitting}
                      onClick={() => handleRemoveFile(item.id)}
                    />
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <div className={styles.footer}>
            <PFButton
              type="button"
              className={styles.footerButton}
              variant="secondary"
              size="xlarge"
              disabled={submitting}
              onClick={onClose}
            >
              취소
            </PFButton>
            <PFButton
              type="button"
              className={styles.footerButton}
              variant="primary"
              size="xlarge"
              disabled={submitting}
              onClick={() => void handleSubmit()}
            >
              {submitting ? (editing ? '수정 중…' : '등록 중…') : editing ? '수정' : '등록'}
            </PFButton>
          </div>
        </div>
      </PFModal>

      <PFAlertModal
        open={alert != null}
        title={alert?.title ?? ''}
        description={alert?.description}
        onConfirm={() => setAlert(null)}
      />
      <PFRequiredMissingAlert copy={requiredMissing} onConfirm={() => setRequiredMissing(null)} />
    </>
  )
}
