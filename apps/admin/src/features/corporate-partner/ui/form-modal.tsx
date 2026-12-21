/**
 * 후원사 등록·수정 모달
 */

import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { DetailInfoForm } from '@jakorea/form-template-runtime'
import '@jakorea/form-template-runtime/detail-info-form.css'
import type {
  CorporatePartner,
  CorporatePartnerCreateInput,
} from '@/entities/corporate-partner/model/types'
import {
  CmsButton,
  CmsInput,
  CmsRadio,
  CmsRadioGroup,
  ContentModal,
  FileSelectField,
  FILE_SELECT_IMAGE_MAX_TOTAL_BYTES,
  isFileSelectTotalSizeExceeded,
  notifyFileSelectTotalSizeExceeded,
  ThumbnailPlaceholder,
  REQUIRED_FIELDS_INCOMPLETE_ALERT,
  useCmsAlert,
} from '@/shared/ui'
import { getCorporatePartnerById } from '@/features/corporate-partner/api/service'
import { resolveCorporatePartnerLogoFileName } from '@/features/corporate-partner/lib/logo-display-name'

import './form-modal.css'

const IMAGE_ACCEPT =
  '.jpg,.jpeg,.png,.ai,.eps,.svg,image/jpeg,image/png,image/svg+xml,application/postscript,application/illustrator'
const IMAGE_GUIDE_LINES = [
  '- 파일은 JPG, PNG, AI, EPS, SVG 형식만 등록 가능하며, 최대 20MB까지 첨부할 수 있습니다.',
  '- 권장 배너 사이즈는 300 × 110px입니다.',
]

/** Notion / 시안 description */
const MODAL_DESCRIPTION =
  '후원사 목록으로 노출할 기업의 이름과 로고 이미지, 노출 순서를 설정해 주세요.'

const PartnerNameField = memo(function PartnerNameField({
  initialValue,
  error,
  onValueChange,
}: {
  initialValue: string
  error?: string
  onValueChange: (value: string) => void
}) {
  const [value, setValue] = useState(initialValue)

  useEffect(() => {
    setValue(initialValue)
  }, [initialValue])

  return (
    <div>
      <CmsInput
        inputSize="medium"
        width="100%"
        placeholder="기업명을 입력해 주세요"
        value={value}
        onChange={e => {
          const next = e.target.value
          setValue(next)
          onValueChange(next)
        }}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'corporate-partner-name-error' : undefined}
      />
      {error ? (
        <p
          id="corporate-partner-name-error"
          className="corporate-partner-form-modal__field-error"
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
})

function coerceRadioBoolean(raw: unknown): boolean {
  if (raw === true || raw === 1) return true
  if (raw === false || raw === 0) return false
  if (typeof raw === 'string') {
    const s = raw.toLowerCase()
    if (s === 'true' || s === '1') return true
    if (s === 'false' || s === '0') return false
  }
  return Boolean(raw)
}

function isAllowedImageFile(file: File): boolean {
  const type = file.type.toLowerCase()
  if (
    type === 'image/jpeg' ||
    type === 'image/png' ||
    type === 'image/svg+xml' ||
    type === 'application/postscript' ||
    type === 'application/illustrator'
  ) {
    return true
  }
  const name = file.name.toLowerCase()
  return (
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.png') ||
    name.endsWith('.ai') ||
    name.endsWith('.eps') ||
    name.endsWith('.svg')
  )
}

function isPreviewableLogo(file: File): boolean {
  const name = file.name.toLowerCase()
  return (
    file.type.toLowerCase() === 'image/svg+xml' ||
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.png') ||
    name.endsWith('.svg')
  )
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}

function logoAttachmentDisplayNames(logoUrl: string, logoFileName: string): string[] {
  if (!logoUrl.trim() && !logoFileName.trim()) return []
  const name = resolveCorporatePartnerLogoFileName(logoFileName || undefined, logoUrl || undefined)
  return name ? [name] : []
}

export type CorporatePartnerFormValues = CorporatePartnerCreateInput

type FormBodyProps = {
  mode: 'create' | 'edit'
  initial?: CorporatePartner | null
  /** 현재 전체 후원사 수 (create: max=n+1, edit: max=n) */
  totalCount: number
  confirmLoading?: boolean
  serverSortOrderError?: string
  onCancel: () => void
  onSubmit: (values: CorporatePartnerFormValues) => void
}

function CorporatePartnerFormBody({
  mode,
  initial,
  totalCount,
  confirmLoading,
  serverSortOrderError,
  onCancel,
  onSubmit,
}: FormBodyProps) {
  const { showAlert } = useCmsAlert()
  const maxOrder = mode === 'create' ? totalCount + 1 : Math.max(totalCount, 1)
  const defaultOrder = mode === 'edit' && initial ? initial.sortOrder : totalCount + 1

  // 등록 시 공개 여부는 기본 비선택 — 사용자가 직접 고른다 (null: 어느 라디오도 선택하지 않음)
  const [isPublic, setIsPublic] = useState<boolean | null>(() =>
    mode === 'edit' && initial ? initial.isPublic : null
  )
  const [logoUrl, setLogoUrl] = useState(() => (mode === 'edit' && initial ? initial.logoUrl : ''))
  const [logoFile, setLogoFile] = useState<File | undefined>(undefined)
  const [logoFileName, setLogoFileName] = useState(() =>
    mode === 'edit' && initial
      ? resolveCorporatePartnerLogoFileName(initial.logoFileName, initial.logoUrl)
      : ''
  )
  const [logoAssetId, setLogoAssetId] = useState<number | undefined>(() =>
    mode === 'edit' && initial ? initial.logoAssetId : undefined
  )
  const initialName = mode === 'edit' && initial ? initial.name : ''
  const nameRef = useRef(initialName)
  const [sortOrder, setSortOrder] = useState(() => String(defaultOrder))
  const [errors, setErrors] = useState<{
    logo?: string
    name?: string
    sortOrder?: string
  }>({})

  useEffect(() => {
    if (!serverSortOrderError) return
    setErrors(prev => ({ ...prev, sortOrder: serverSortOrderError }))
  }, [serverSortOrderError])

  useEffect(() => {
    if (mode !== 'edit' || !initial?.id) return
    let cancelled = false
    void getCorporatePartnerById(initial.id)
      .then(partner => {
        if (cancelled) return
        setLogoUrl(partner.logoUrl)
        setLogoFileName(
          resolveCorporatePartnerLogoFileName(partner.logoFileName, partner.logoUrl)
        )
        setLogoAssetId(partner.logoAssetId)
      })
      .catch(() => {
        /* 목록 row + URL 파생 파일명으로 표시 유지 */
      })
    return () => {
      cancelled = true
    }
  }, [initial?.id, mode])

  const handleNameChange = useCallback((value: string) => {
    nameRef.current = value
    setErrors(prev => {
      if (!prev.name || !value.trim()) return prev
      return { ...prev, name: undefined }
    })
  }, [])

  /** Figma 36:48360 — ※ 1부터 N 사이의 숫자를 입력해 주세요. */
  const sortHelper = `※ 1부터 ${maxOrder} 사이의 숫자를 입력해 주세요.`

  /** 노출 순서 입력값 1…maxOrder 범위로 정규화 (빈 문자열은 허용 — 입력 중) */
  const normalizeSortOrderInput = useCallback(
    (raw: string, { allowEmpty }: { allowEmpty: boolean }): string => {
      const digits = raw.replace(/[^\d]/g, '')
      if (digits === '') return allowEmpty ? '' : String(defaultOrder)
      let n = Number.parseInt(digits, 10)
      if (!Number.isFinite(n)) return allowEmpty ? '' : String(defaultOrder)
      if (n < 1) {
        return allowEmpty ? '' : '1'
      }
      if (n > maxOrder) n = maxOrder
      return String(n)
    },
    [defaultOrder, maxOrder]
  )

  const handleFilesChange = useCallback(
    async (files: File[]) => {
      const file = files[0]
      if (!file) return
      if (!isAllowedImageFile(file)) {
        showAlert({
          title: '파일 형식 오류',
          content: '등록할 수 없는 파일 형식입니다.',
        })
        return
      }
      if (
        isFileSelectTotalSizeExceeded({
          incoming: [file],
          maxTotalBytes: FILE_SELECT_IMAGE_MAX_TOTAL_BYTES,
        })
      ) {
        notifyFileSelectTotalSizeExceeded(FILE_SELECT_IMAGE_MAX_TOTAL_BYTES)
        return
      }
      try {
        const dataUrl = isPreviewableLogo(file) ? await readFileAsDataUrl(file) : ''
        setLogoUrl(dataUrl)
        setLogoFile(file)
        setLogoFileName(file.name)
        setErrors(prev => ({ ...prev, logo: undefined }))
      } catch {
        showAlert({
          title: '파일 읽기 실패',
          content: '이미지를 불러오지 못했습니다. 다시 시도해 주세요.',
        })
      }
    },
    [showAlert]
  )

  const handleRemoveFile = useCallback(() => {
    setLogoUrl('')
    setLogoFile(undefined)
    setLogoFileName('')
    setLogoAssetId(undefined)
  }, [])

  const handleSubmit = useCallback(() => {
    const name = nameRef.current
    const nextErrors: typeof errors = {}
    if (isPublic === null || !logoUrl.trim() || !name.trim()) {
      showAlert(REQUIRED_FIELDS_INCOMPLETE_ALERT)
      return
    }
    const orderNum = Math.floor(Number(sortOrder))
    if (!Number.isFinite(orderNum) || orderNum < 1 || orderNum > maxOrder) {
      nextErrors.sortOrder = `※ 1부터 ${maxOrder} 사이의 숫자를 입력해 주세요.`
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }
    setErrors({})
    onSubmit({
      isPublic,
      logoUrl: logoUrl.trim(),
      logoFile,
      logoAssetId,
      logoFileName: logoFileName || undefined,
      name: name.trim(),
      sortOrder: orderNum,
    })
  }, [isPublic, logoAssetId, logoFile, logoFileName, logoUrl, maxOrder, onSubmit, showAlert, sortOrder])

  const title = mode === 'edit' ? '후원사 수정' : '후원사 등록'
  const confirmLabel = mode === 'edit' ? '저장' : '등록'

  return (
    <ContentModal
      open
      onCancel={onCancel}
      title={title}
      description={MODAL_DESCRIPTION}
      width={800}
      className="corporate-partner-form-modal"
      footer={
        <>
          <CmsButton
            variant="secondary"
            size="h40"
            type="button"
            onClick={onCancel}
            disabled={confirmLoading}
          >
            취소
          </CmsButton>
          <CmsButton
            variant="primary"
            size="h40"
            type="button"
            loading={confirmLoading}
            disabled={confirmLoading}
            onClick={handleSubmit}
          >
            {confirmLabel}
          </CmsButton>
        </>
      }
    >
      <DetailInfoForm
        title={title}
        hideHeader
        mode="edit"
        className="corporate-partner-form-modal__form"
      >
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="공개 여부"
            required
            view={null}
            edit={
              <CmsRadioGroup
                size="medium"
                value={isPublic}
                onChange={e => setIsPublic(coerceRadioBoolean(e.target.value))}
              >
                <CmsRadio size="medium" value={true}>
                  공개
                </CmsRadio>
                <CmsRadio size="medium" value={false}>
                  비공개
                </CmsRadio>
              </CmsRadioGroup>
            }
          />
        </DetailInfoForm.Row>
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="로고 이미지"
            required
            view={null}
            edit={
              <div>
                <div className="file-select-image-cell">
                  <div className="file-select-image-cell__preview">
                    {logoUrl ? (
                      <img src={logoUrl} alt="로고 미리보기" />
                    ) : (
                      <ThumbnailPlaceholder />
                    )}
                  </div>
                  <FileSelectField
                    className="corporate-partner-form-modal__file-field"
                    multiple={false}
                    accept={IMAGE_ACCEPT}
                    buttonLabel="파일 추가"
                    fileNames={logoAttachmentDisplayNames(logoUrl, logoFileName)}
                    maxTotalBytes={FILE_SELECT_IMAGE_MAX_TOTAL_BYTES}
                    onFilesChange={files => {
                      void handleFilesChange(files)
                    }}
                    onRemoveFile={handleRemoveFile}
                    guideLines={IMAGE_GUIDE_LINES}
                  />
                </div>
                {errors.logo ? (
                  <p className="corporate-partner-form-modal__field-error" role="alert">
                    {errors.logo}
                  </p>
                ) : null}
              </div>
            }
          />
        </DetailInfoForm.Row>
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="기업명"
            required
            view={null}
            edit={
              <PartnerNameField
                initialValue={initialName}
                error={errors.name}
                onValueChange={handleNameChange}
              />
            }
          />
        </DetailInfoForm.Row>
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="노출 순서"
            required
            view={null}
            edit={
              <div>
                <div className="corporate-partner-form-modal__sort-row">
                  <CmsInput
                    inputSize="medium"
                    width={160}
                    inputMode="numeric"
                    min={1}
                    max={maxOrder}
                    maxLength={String(maxOrder).length}
                    placeholder={String(defaultOrder)}
                    value={sortOrder}
                    onChange={e => {
                      setSortOrder(normalizeSortOrderInput(e.target.value, { allowEmpty: true }))
                      setErrors(prev => ({ ...prev, sortOrder: undefined }))
                    }}
                    onBlur={() => {
                      setSortOrder(prev => normalizeSortOrderInput(prev, { allowEmpty: false }))
                    }}
                    onKeyDown={e => {
                      // 음수·소수·e 입력 차단
                      if (['e', 'E', '+', '-', '.'].includes(e.key)) {
                        e.preventDefault()
                      }
                    }}
                  />
                  <p className="corporate-partner-form-modal__helper">{sortHelper}</p>
                </div>
                {errors.sortOrder ? (
                  <p className="corporate-partner-form-modal__field-error" role="alert">
                    {errors.sortOrder}
                  </p>
                ) : null}
              </div>
            }
          />
        </DetailInfoForm.Row>
      </DetailInfoForm>
    </ContentModal>
  )
}

export function CorporatePartnerFormModal({
  open,
  mode,
  initial,
  totalCount,
  confirmLoading,
  serverSortOrderError,
  onCancel,
  onSubmit,
}: {
  open: boolean
  mode: 'create' | 'edit'
  initial?: CorporatePartner | null
  totalCount: number
  confirmLoading?: boolean
  serverSortOrderError?: string
  onCancel: () => void
  onSubmit: (values: CorporatePartnerFormValues) => void
}) {
  if (!open) return null

  const formKey = mode === 'edit' ? `edit-${initial?.id ?? 'unknown'}` : `create-${totalCount}`

  return (
    <CorporatePartnerFormBody
      key={formKey}
      mode={mode}
      initial={initial}
      totalCount={totalCount}
      confirmLoading={confirmLoading}
      serverSortOrderError={serverSortOrderError}
      onCancel={onCancel}
      onSubmit={onSubmit}
    />
  )
}
