/**
 * 푸터 — 기관 정보
 */

import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { DetailInfoForm } from '@jakorea/form-template-runtime'
import '@jakorea/form-template-runtime/detail-info-form.css'
import {
  applyKoreanBusinessNumberInputChange,
  isValidKoreanBusinessNumber,
} from '@jakorea/domain/shared/korean-business-number'
import type { FooterOrgInfo, FooterOrgInfoSaveInput } from '@/entities/footer/model/types'
import { useFooterOrgInfo, useSaveFooterOrgInfo } from '@/features/footer/api/hooks'
import { footerOrgSaveFailureAlert } from '@/features/footer/lib/mutation-failure-alert'
import { readApiErrorField } from '@/shared/lib/api-error-message'
import {
  applyOrgContactPhoneInputChange,
  isValidOrgContactPhone,
} from '@/shared/lib/org-contact-phone'
import {
  CmsButton,
  CmsInput,
  FILE_SELECT_IMAGE_MAX_TOTAL_BYTES,
  FileSelectField,
  isFileSelectTotalSizeExceeded,
  notifyFileSelectTotalSizeExceeded,
  PageContentLoading,
  REQUIRED_FIELDS_INCOMPLETE_ALERT,
  showSaveCompletedAlert,
  ThumbnailPlaceholder,
  useCmsAlert,
} from '@/shared/ui'

import './org-info-section.css'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const IMAGE_ACCEPT = '.jpg,.jpeg,.png,image/jpeg,image/png'
const IMAGE_GUIDE_LINES = [
  '- 파일은 JPG, PNG 형식만 등록 가능하며, 최대 20MB까지 첨부할 수 있습니다.',
  '- 권장 로고 사이즈는 195 × 60px입니다.',
]

function fieldClass(isEditing: boolean) {
  return [
    'footer-org-inline-field',
    isEditing ? 'footer-org-inline-field--edit' : 'footer-org-inline-field--readonly',
  ].join(' ')
}

type OrgTextKey =
  | 'name'
  | 'address'
  | 'zipCode'
  | 'representative'
  | 'businessNumber'
  | 'phone'
  | 'fax'
  | 'email'

type OrgTextDraft = Record<OrgTextKey, string>

function pickOrgText(source: FooterOrgInfoSaveInput): OrgTextDraft {
  return {
    name: source.name,
    address: source.address,
    zipCode: source.zipCode,
    representative: source.representative,
    businessNumber: source.businessNumber,
    phone: source.phone,
    fax: source.fax,
    email: source.email,
  }
}

/** 입력 종류별 처리 — phone: 전화·팩스 하이픈(일반·대표번호·050), businessNumber: 000-00-00000, zipCode: 숫자 5자리, email: 공백 제거 */
type OrgInputKind = 'text' | 'phone' | 'businessNumber' | 'zipCode' | 'email'

const ZIP_CODE_DIGITS = 5

/** 입력 종류에 맞춘 표시값·커서. 커서가 null이면 브라우저 기본 위치를 쓴다. */
function formatOrgInput(
  kind: OrgInputKind,
  previous: string,
  raw: string,
  caret: number | null
): { value: string; caret: number | null } {
  switch (kind) {
    case 'phone': {
      const r = applyOrgContactPhoneInputChange(previous, raw, caret)
      return { value: r.formatted, caret: r.caret }
    }
    case 'businessNumber': {
      const r = applyKoreanBusinessNumberInputChange(previous, raw, caret)
      return { value: r.formatted, caret: r.caret }
    }
    case 'zipCode':
      return { value: raw.replace(/\D/g, '').slice(0, ZIP_CODE_DIGITS), caret: null }
    case 'email':
      return { value: raw.replace(/\s/g, ''), caret: null }
    default:
      return { value: raw, caret: null }
  }
}

const ORG_INPUT_ATTRS: Partial<
  Record<OrgInputKind, { inputMode: 'numeric' | 'email'; type?: 'tel' }>
> = {
  phone: { inputMode: 'numeric', type: 'tel' },
  businessNumber: { inputMode: 'numeric' },
  zipCode: { inputMode: 'numeric' },
  email: { inputMode: 'email' },
}

const OrgInlineField = memo(function OrgInlineField({
  sourceValue,
  isEditing,
  resetKey,
  error,
  inputKind = 'text',
  onDraftChange,
}: {
  sourceValue: string
  isEditing: boolean
  resetKey: number
  error?: string
  inputKind?: OrgInputKind
  onDraftChange: (value: string) => void
}) {
  const [localValue, setLocalValue] = useState(sourceValue)

  useEffect(() => {
    if (isEditing) return
    setLocalValue(sourceValue)
  }, [isEditing, resetKey, sourceValue])

  return (
    <div>
      <CmsInput
        className={fieldClass(isEditing)}
        inputSize="small"
        width="100%"
        value={localValue}
        readOnly={!isEditing}
        tabIndex={isEditing ? 0 : -1}
        aria-invalid={Boolean(error)}
        {...ORG_INPUT_ATTRS[inputKind]}
        onChange={e => {
          if (!isEditing) return
          const input = e.target
          const next = formatOrgInput(inputKind, localValue, input.value, input.selectionStart)
          if (next.value !== input.value) {
            input.value = next.value
            if (next.caret != null) input.setSelectionRange(next.caret, next.caret)
          }
          setLocalValue(next.value)
          onDraftChange(next.value)
        }}
      />
      {error ? (
        <p className="footer-org-section__field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
})

function cloneOrg(data: FooterOrgInfo): FooterOrgInfoSaveInput {
  return {
    name: data.name,
    address: data.address,
    zipCode: data.zipCode,
    representative: data.representative,
    businessNumber: data.businessNumber,
    phone: data.phone,
    fax: data.fax,
    email: data.email,
    organizationDescription: data.organizationDescription,
    logoUrl: data.logoUrl,
    logoFileName: data.logoFileName,
    logoAssetId: data.logoAssetId,
    logoFile: null,
    version: data.version,
  }
}

function isAllowedImageFile(file: File): boolean {
  const type = file.type.toLowerCase()
  if (type === 'image/jpeg' || type === 'image/png') return true
  const name = file.name.toLowerCase()
  return name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.png')
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}


export function FooterOrgInfoSection() {
  const { showAlert } = useCmsAlert()
  const query = useFooterOrgInfo()
  const saveMutation = useSaveFooterOrgInfo()
  const inFlightRef = useRef(false)
  const data = query.data

  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState<FooterOrgInfoSaveInput | null>(null)
  const [textResetKey, setTextResetKey] = useState(0)
  const [emailError, setEmailError] = useState<string>()
  const textDraftRef = useRef<OrgTextDraft | null>(null)

  const syncTextDraft = useCallback((source: FooterOrgInfoSaveInput) => {
    textDraftRef.current = pickOrgText(source)
  }, [])

  useEffect(() => {
    if (!isEditing && data) {
      const next = cloneOrg(data)
      setDraft(next)
      syncTextDraft(next)
    }
  }, [data, isEditing, syncTextDraft])

  const handleEdit = useCallback(() => {
    if (data) {
      const next = cloneOrg(data)
      setDraft(next)
      syncTextDraft(next)
    }
    setEmailError(undefined)
    setIsEditing(true)
  }, [data, syncTextDraft])

  const handleCancel = useCallback(() => {
    if (inFlightRef.current) return
    if (data) {
      const next = cloneOrg(data)
      setDraft(next)
      syncTextDraft(next)
    }
    setIsEditing(false)
    setEmailError(undefined)
    setTextResetKey(key => key + 1)
  }, [data, syncTextDraft])

  const handleTextDraftChange = useCallback((field: OrgTextKey, value: string) => {
    if (!textDraftRef.current) return
    textDraftRef.current = { ...textDraftRef.current, [field]: value }
  }, [])

  const handleNameChange = useCallback(
    (value: string) => handleTextDraftChange('name', value),
    [handleTextDraftChange]
  )
  const handleAddressChange = useCallback(
    (value: string) => handleTextDraftChange('address', value),
    [handleTextDraftChange]
  )
  const handleZipCodeChange = useCallback(
    (value: string) => handleTextDraftChange('zipCode', value),
    [handleTextDraftChange]
  )
  const handleRepresentativeChange = useCallback(
    (value: string) => handleTextDraftChange('representative', value),
    [handleTextDraftChange]
  )
  const handleBusinessNumberChange = useCallback(
    (value: string) => handleTextDraftChange('businessNumber', value),
    [handleTextDraftChange]
  )
  const handlePhoneChange = useCallback(
    (value: string) => handleTextDraftChange('phone', value),
    [handleTextDraftChange]
  )
  const handleFaxChange = useCallback(
    (value: string) => handleTextDraftChange('fax', value),
    [handleTextDraftChange]
  )
  const handleEmailChange = useCallback(
    (value: string) => {
      setEmailError(undefined)
      handleTextDraftChange('email', value)
    },
    [handleTextDraftChange]
  )

  const handleSave = useCallback(async () => {
    if (inFlightRef.current || saveMutation.isPending) return
    const text = textDraftRef.current
    if (!draft || !text) return
    if (
      !text.name.trim() ||
      !text.address.trim() ||
      !text.zipCode.trim() ||
      !text.representative.trim() ||
      !text.businessNumber.trim() ||
      !text.phone.trim() ||
      !text.fax.trim() ||
      !text.email.trim()
    ) {
      showAlert(REQUIRED_FIELDS_INCOMPLETE_ALERT)
      return
    }
    if (!draft.logoUrl.trim() && !draft.logoFile && draft.logoAssetId == null) {
      showAlert(REQUIRED_FIELDS_INCOMPLETE_ALERT)
      return
    }
    if (!/^\d{5}$/.test(text.zipCode.trim())) {
      showAlert({ title: '우편번호 입력 오류', content: '우편번호는 숫자 5자리로 입력해 주세요.' })
      return
    }
    if (!isValidKoreanBusinessNumber(text.businessNumber)) {
      showAlert({
        title: '사업자번호 입력 오류',
        content: '올바른 사업자번호 형식이 아닙니다 (예: 107-82-10367)',
      })
      return
    }
    if (!isValidOrgContactPhone(text.phone)) {
      showAlert({
        title: '대표전화 입력 오류',
        content: '올바른 전화번호 형식이 아닙니다 (예: 02-783-2367)',
      })
      return
    }
    if (!isValidOrgContactPhone(text.fax)) {
      showAlert({
        title: '팩스 입력 오류',
        content: '올바른 팩스 번호 형식이 아닙니다 (예: 070-4275-5115)',
      })
      return
    }
    if (!EMAIL_RE.test(text.email.trim())) {
      setEmailError('올바른 이메일 주소 형식으로 입력해 주세요.')
      return
    }
    inFlightRef.current = true
    try {
      await saveMutation.mutateAsync({ ...draft, ...text })
      setIsEditing(false)
      setEmailError(undefined)
      showSaveCompletedAlert()
    } catch (error) {
      if (readApiErrorField(error) === 'email') {
        setEmailError('올바른 이메일 주소 형식으로 입력해 주세요.')
      }
      showAlert(footerOrgSaveFailureAlert(error))
      await query.refetch()
    } finally {
      inFlightRef.current = false
    }
  }, [draft, query, saveMutation, showAlert])

  const handleFilesChange = useCallback(
    async (files: File[]) => {
      const file = files[0]
      if (!file || !draft) return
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
        const dataUrl = await readFileAsDataUrl(file)
        setDraft(prev =>
          prev
            ? {
                ...prev,
                logoUrl: dataUrl,
                logoFileName: file.name,
                logoFile: file,
                logoAssetId: undefined,
              }
            : prev
        )
      } catch {
        showAlert({
          title: '파일 읽기 실패',
          content: '이미지를 불러오지 못했습니다. 다시 시도해 주세요.',
        })
      }
    },
    [draft, showAlert]
  )

  if (query.isLoading || !draft) {
    return (
      <section className="admin-list-card footer-org-section footer-org-section--loading">
        <PageContentLoading variant="default" />
      </section>
    )
  }

  if (!data) {
    return (
      <section className="admin-list-card footer-org-section page-content-error" role="alert">
        콘텐츠를 불러오지 못했습니다.
      </section>
    )
  }

  return (
    <section
      className={
        isEditing
          ? 'admin-list-card footer-org-section footer-org-section--editing'
          : 'admin-list-card footer-org-section'
      }
    >
      <div className="admin-list-toolbar">
        <div className="table-header-title--wrapper">
          <span className="table-title">■ 기관 정보</span>
        </div>
        <div className="table-header-actions--wrapper">
          {isEditing ? (
            <>
              <CmsButton
                variant="secondary"
                size="h40"
                type="button"
                onClick={handleCancel}
                disabled={saveMutation.isPending}
              >
                취소
              </CmsButton>
              <CmsButton
                variant="primary"
                size="h40"
                type="button"
                loading={saveMutation.isPending}
                disabled={saveMutation.isPending}
                onClick={() => {
                  void handleSave()
                }}
              >
                저장
              </CmsButton>
            </>
          ) : (
            <CmsButton variant="primary" size="h40" type="button" onClick={handleEdit}>
              수정
            </CmsButton>
          )}
        </div>
      </div>

      <div className="footer-org-section__body">
        <DetailInfoForm
          className="footer-org-section__form"
          title="기관 정보"
          hideHeader
          mode="edit"
        >
          <DetailInfoForm.Row type="double">
            <DetailInfoForm.Field
              label="기관명"
              required={isEditing}
              view={null}
              edit={
                <OrgInlineField
                  sourceValue={data.name}
                  isEditing={isEditing}
                  resetKey={textResetKey}
                  onDraftChange={handleNameChange}
                />
              }
            />
            <DetailInfoForm.Field
              label="기관 소재지"
              required={isEditing}
              view={null}
              edit={
                <OrgInlineField
                  sourceValue={data.address}
                  isEditing={isEditing}
                  resetKey={textResetKey}
                  onDraftChange={handleAddressChange}
                />
              }
            />
          </DetailInfoForm.Row>
          <DetailInfoForm.Row type="double">
            <DetailInfoForm.Field
              label="우편번호"
              required={isEditing}
              view={null}
              edit={
                <OrgInlineField
                  sourceValue={data.zipCode}
                  isEditing={isEditing}
                  resetKey={textResetKey}
                  inputKind="zipCode"
                  onDraftChange={handleZipCodeChange}
                />
              }
            />
            <DetailInfoForm.Field
              label="대표"
              required={isEditing}
              view={null}
              edit={
                <OrgInlineField
                  sourceValue={data.representative}
                  isEditing={isEditing}
                  resetKey={textResetKey}
                  onDraftChange={handleRepresentativeChange}
                />
              }
            />
          </DetailInfoForm.Row>
          <DetailInfoForm.Row type="double">
            <DetailInfoForm.Field
              label="사업자번호"
              required={isEditing}
              view={null}
              edit={
                <OrgInlineField
                  sourceValue={data.businessNumber}
                  isEditing={isEditing}
                  resetKey={textResetKey}
                  inputKind="businessNumber"
                  onDraftChange={handleBusinessNumberChange}
                />
              }
            />
            <DetailInfoForm.Field
              label="대표전화"
              required={isEditing}
              view={null}
              edit={
                <OrgInlineField
                  sourceValue={data.phone}
                  isEditing={isEditing}
                  resetKey={textResetKey}
                  inputKind="phone"
                  onDraftChange={handlePhoneChange}
                />
              }
            />
          </DetailInfoForm.Row>
          <DetailInfoForm.Row type="double">
            <DetailInfoForm.Field
              label="팩스"
              required={isEditing}
              view={null}
              edit={
                <OrgInlineField
                  sourceValue={data.fax}
                  isEditing={isEditing}
                  resetKey={textResetKey}
                  inputKind="phone"
                  onDraftChange={handleFaxChange}
                />
              }
            />
            <DetailInfoForm.Field
              label="이메일"
              required={isEditing}
              view={null}
              edit={
                <OrgInlineField
                  sourceValue={data.email}
                  isEditing={isEditing}
                  resetKey={textResetKey}
                  error={emailError}
                  inputKind="email"
                  onDraftChange={handleEmailChange}
                />
              }
            />
          </DetailInfoForm.Row>
          <DetailInfoForm.Row type="single">
            <DetailInfoForm.Field
              label="로고 이미지"
              required={isEditing}
              view={null}
              edit={
                isEditing ? (
                  <div className="footer-org-section__image-row">
                    <div className="footer-org-section__preview">
                      {draft.logoUrl ? (
                        <img src={draft.logoUrl} alt="로고 미리보기" />
                      ) : (
                        <ThumbnailPlaceholder />
                      )}
                    </div>
                    <FileSelectField
                      className="footer-org-section__file-field"
                      multiple={false}
                      accept={IMAGE_ACCEPT}
                      buttonLabel="파일 추가"
                      fileNames={draft.logoFileName ? [draft.logoFileName] : []}
                      maxTotalBytes={FILE_SELECT_IMAGE_MAX_TOTAL_BYTES}
                      guideLines={IMAGE_GUIDE_LINES}
                      onFilesChange={files => {
                        void handleFilesChange(files)
                      }}
                      onRemoveFile={() =>
                        setDraft(prev =>
                          prev
                            ? {
                                ...prev,
                                logoUrl: '',
                                logoFileName: undefined,
                                logoFile: null,
                                logoAssetId: undefined,
                              }
                            : prev
                        )
                      }
                    />
                  </div>
                ) : (
                  <div className="footer-org-section__logo-view">
                    {draft.logoUrl ? (
                      <img src={draft.logoUrl} alt="기관 로고" />
                    ) : (
                      <span className="footer-org-section__logo-empty">-</span>
                    )}
                  </div>
                )
              }
            />
          </DetailInfoForm.Row>
        </DetailInfoForm>
      </div>
    </section>
  )
}
