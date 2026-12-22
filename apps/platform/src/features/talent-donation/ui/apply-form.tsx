import { type ChangeEvent, type FormEvent, type ReactNode, useRef, useState } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { getSidoOptions, getSigunguOptions } from '@jakorea/location/sido-sigungu'
import { formatKoreanPhoneNumber } from '@jakorea/domain/shared/korean-phone'
import { formatBirthDateInput } from '@/features/auth/sign-up'
import { PLATFORM_ALERT_COPY } from '@/shared/lib/platform-alert-copy'
import { resolvePlatformErrorAlert } from '@/shared/lib/platform-error-alert'
import {
  buildRequiredMissingAlertCopy,
  type RequiredMissingAlertCopy,
} from '@/shared/lib/required-missing-alert'
import {
  PFAlertModal,
  PFRequiredMissingAlert,
  PFButton,
  PFToggle,
  PFDateInput,
  PFDivider,
  PFFormPeriodPair,
  PFFormPeriodTilde,
  PFAttachedFileList,
  PFSelect,
  PFText,
  PFTextInput,
} from '@/shared/ui'
import {
  DOCUMENT_ATTACHMENT_ACCEPT,
  validateDocumentAttachmentType,
} from '@/shared/lib/document-attachment-policy'
import { validateUploadBatch } from '@/shared/lib/file-upload-policy'
import { toApiDate } from '@/shared/lib/public-text'
import { useCreatePublicTalentApplication } from '../api/hooks'
import { TALENT_DONATION_PATH } from '../lib/constants'
import {
  EMPTY_TALENT_APPLY_FORM_VALUES,
  GENDER_OPTIONS,
  JA_PARTICIPATION_OPTIONS,
  TALENT_APPLY_FILE_GUIDE_LINES,
  TALENT_APPLY_PLACEHOLDERS as PH,
  TALENT_APPLY_LONG_TEXT_MAX_LENGTH,
  TALENT_APPLY_STEP_TITLES,
  TALENT_APPLY_SUBMIT_LABEL,
  collectTalentApplyMissingLabels,
  trimTalentApplyLongText,
  type TalentApplyFieldKey,
  type TalentApplyFormValues,
  type TalentApplyGender,
  type TalentApplyJaParticipation,
} from '../lib/apply-form'
import {
  TALENT_APPLY_PRIVACY_CONSENT_INTRO,
  TALENT_APPLY_PRIVACY_CONSENT_LABEL,
  TALENT_APPLY_PRIVACY_CONSENT_SECTIONS,
} from '../lib/privacy-consent'
import {
  checkTalentApplyPeriodLive,
  collectTalentApplyFieldErrors,
  hasTalentApplyFieldErrors,
  isTalentApplyPhoneRepeatedDigits,
  talentApplyBirthDateMessage,
  TALENT_APPLY_REPEATED_PHONE_MESSAGE,
  type TalentApplyFieldErrors,
} from '../lib/validate-apply-form'
import styles from './apply-form.module.css'

type AlertState = {
  title: string
  description?: ReactNode
} | null

/** 서버가 보낸 업무 메시지만 — FE 기본 실패 문구는 공통 「처리 실패」 팝업이 맡는다 */
function serverMessageFromError(error: unknown): string | null {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') {
      const message = data.message.trim()
      if (message) return message
    }
  }
  return null
}

function FieldLabel({
  htmlFor,
  children,
  required = false,
}: {
  htmlFor?: string
  children: string
  required?: boolean
}) {
  return (
    <label className={styles.fieldLabel} htmlFor={htmlFor}>
      <PFText as="span" typo="form-field-label" color="neutral-warm-600">
        {children}
      </PFText>
      {required ? (
        <PFText
          as="span"
          typo="bd-sm-md"
          color="error"
          className={styles.requiredMark}
          aria-hidden
        >
          *
        </PFText>
      ) : null}
    </label>
  )
}

function TalentApplyLongTextField({
  id,
  label,
  value,
  error,
  onChange,
}: {
  id: string
  label: string
  value: string
  error: boolean
  onChange: (next: string) => void
}) {
  return (
    <div className={styles.field}>
      <FieldLabel htmlFor={id} required>
        {label}
      </FieldLabel>
      <textarea
        id={id}
        className={[styles.textarea, error ? styles.textareaError : undefined].filter(Boolean).join(' ')}
        value={value}
        maxLength={TALENT_APPLY_LONG_TEXT_MAX_LENGTH}
        aria-invalid={error || undefined}
        onChange={event => onChange(event.target.value)}
      />
      <PFText as="p" typo="bd-sm-rg" color="neutral-cool-500" className={styles.textareaCharCount}>
        {value.length}/{TALENT_APPLY_LONG_TEXT_MAX_LENGTH}
      </PFText>
    </div>
  )
}

function JaParticipationRadioGroup({
  value,
  onChange,
  error,
}: {
  value: TalentApplyJaParticipation
  onChange: (next: TalentApplyJaParticipation) => void
  error?: boolean
}) {
  return (
    <div
      className={styles.radioGroup}
      role="radiogroup"
      aria-label="JA 프로그램 참여 이력"
      aria-invalid={error || undefined}
    >
      {JA_PARTICIPATION_OPTIONS.map(option => (
        <label key={option.value} className={styles.radioOption}>
          <input
            type="radio"
            name="talent-apply-ja-participation"
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <PFText
            as="span"
            typo="bd-md-rg"
            color={value === option.value ? 'primary-500' : 'neutral-cool-500'}
          >
            {option.label}
          </PFText>
        </label>
      ))}
    </div>
  )
}

export function TalentDonationApplyForm() {
  const navigate = useNavigate()
  const [values, setValues] = useState<TalentApplyFormValues>(EMPTY_TALENT_APPLY_FORM_VALUES)
  const [errors, setErrors] = useState<TalentApplyFieldErrors>({})
  const [alert, setAlert] = useState<AlertState>(null)
  const [requiredMissing, setRequiredMissing] = useState<RequiredMissingAlertCopy | null>(null)
  const [successOpen, setSuccessOpen] = useState(false)
  const [attachedFiles, setAttachedFiles] = useState<Array<{ id: string; file: File }>>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  /** isPending 반영 전 연속 submit·Enter 중복 호출 차단 (응답 유실 idempotency와 별개) */
  const submitInFlightRef = useRef(false)
  const submitSucceededRef = useRef(false)
  const mutation = useCreatePublicTalentApplication()

  const sidoOptions = getSidoOptions()
  const sigunguOptions = getSigunguOptions(values.sido)

  const patch = <K extends keyof TalentApplyFormValues>(
    key: K,
    next: TalentApplyFormValues[K],
    clearKeys: TalentApplyFieldKey[] = [key as TalentApplyFieldKey]
  ) => {
    setValues(prev => ({ ...prev, [key]: next }))
    setErrors(prev => {
      const updated = { ...prev }
      for (const fieldKey of clearKeys) {
        delete updated[fieldKey]
      }
      return updated
    })
  }

  const handlePhoneChange = (next: string) => {
    patch('phone', formatKoreanPhoneNumber(next))
  }

  const handleSidoChange = (next: string) => {
    setValues(prev => ({ ...prev, sido: next, sigungu: '' }))
    setErrors(prev => {
      const updated = { ...prev }
      delete updated.sido
      delete updated.sigungu
      return updated
    })
  }

  const handlePickFile = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (selected.length === 0) return
    // 안내 문구(시안)와 같은 기준: JPG·PNG·HWP·Excel·PDF·Word, 최대 10개 · 파일당 20MB · 총 100MB
    for (const file of selected) {
      const typeError = validateDocumentAttachmentType(file)
      if (typeError) {
        // 시안 「파일 형식이 맞지 않는 경우」
        setAlert(typeError)
        return
      }
    }
    const batchError = validateUploadBatch({
      currentCount: attachedFiles.length,
      currentTotalBytes: attachedFiles.reduce((sum, item) => sum + item.file.size, 0),
      incoming: selected,
    })
    if (batchError) {
      setAlert({ title: '안내', description: batchError })
      return
    }
    setAttachedFiles(prev => [
      ...prev,
      ...selected.map(file => ({
        id: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
        file,
      })),
    ])
  }

  /** QA-0503·QA-0504: 작성 중 실시간으로 입력란 아래 안내(제출 버튼을 누르지 않아도 보인다) */
  const birthDateErrorMessage = talentApplyBirthDateMessage(values.birthDate)
  const periodLive = checkTalentApplyPeriodLive(values.periodStart, values.periodEnd)
  const periodErrorMessage = periodLive.message
  const repeatedPhoneMessage =
    values.phone.trim() && isTalentApplyPhoneRepeatedDigits(values.phone)
      ? TALENT_APPLY_REPEATED_PHONE_MESSAGE
      : null

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (successOpen || submitSucceededRef.current || submitInFlightRef.current) {
      return
    }

    const nextErrors = collectTalentApplyFieldErrors(values)
    setErrors(nextErrors)

    if (hasTalentApplyFieldErrors(nextErrors)) {
      const missingLabels = collectTalentApplyMissingLabels(nextErrors)
      if (missingLabels.length === 0) {
        // 시안 「공통 제한 안내 / 필수 항목 미동의」
        setAlert(PLATFORM_ALERT_COPY.requiredNotAgreed)
        return
      }

      // 시안 「필수 항목 미입력 (항목명 노출)」
      setRequiredMissing(buildRequiredMissingAlertCopy({ kind: 'field', labels: missingLabels }))
      return
    }

    submitInFlightRef.current = true
    mutation.mutate(
      {
        body: {
          name: values.name.trim(),
          birthDate: toApiDate(values.birthDate),
          gender: values.gender as 'male' | 'female',
          phone: values.phone.trim(),
          email: values.email.trim(),
          affiliation: values.affiliation.trim(),
          sido: values.sido.trim(),
          sigungu: values.sigungu.trim(),
          periodStart: toApiDate(values.periodStart),
          periodEnd: toApiDate(values.periodEnd),
          bio: trimTalentApplyLongText(values.bio),
          talentIntro: trimTalentApplyLongText(values.talentIntro),
          motivation: trimTalentApplyLongText(values.motivation),
          jaParticipation: values.jaParticipation as 'yes' | 'no',
          privacyAgreed: true,
        },
        attachmentFiles: attachedFiles.map(item => item.file),
      },
      {
        onSuccess: () => {
          submitSucceededRef.current = true
          setSuccessOpen(true)
        },
        // 시안 「네트워크 오류 / 처리 제한 / 처리 실패」 — 서버 업무 메시지는 설명에 그대로
        onError: error => {
          submitInFlightRef.current = false
          setAlert(resolvePlatformErrorAlert(error, { serverMessage: serverMessageFromError }))
        },
      },
    )
  }

  return (
    <>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <section className={styles.step} aria-labelledby="talent-apply-step-basic">
          <div className={styles.stepHeader}>
            <PFDivider variant="focus" />
            <PFText
              as="h2"
              id="talent-apply-step-basic"
              typo="form-section-title"
              color="black"
              className={styles.stepTitle}
            >
              {TALENT_APPLY_STEP_TITLES.basic}
            </PFText>
          </div>

          <div className={styles.fields}>
            <div className={styles.field}>
              <FieldLabel htmlFor="talent-apply-name" required>
                이름
              </FieldLabel>
              <PFTextInput
                id="talent-apply-name"
                className={styles.control}
                size="xlarge"
                width="100%"
                placeholder={PH.name}
                value={values.name}
                error={Boolean(errors.name)}
                onValueChange={value => patch('name', value)}
                autoComplete="name"
              />
            </div>

            <div className={styles.field}>
              <FieldLabel htmlFor="talent-apply-birth" required>
                생년월일
              </FieldLabel>
              <PFTextInput
                id="talent-apply-birth"
                className={styles.control}
                size="xlarge"
                width="100%"
                placeholder={PH.birthDate}
                inputMode="numeric"
                maxLength={10}
                autoComplete="bday"
                value={values.birthDate}
                error={Boolean(errors.birthDate) || Boolean(birthDateErrorMessage)}
                onValueChange={value => patch('birthDate', formatBirthDateInput(value))}
                aria-label="생년월일"
              />
              {birthDateErrorMessage ? (
                <PFText as="p" typo="bd-sm-rg" color="error" className={styles.fieldErrorText}>
                  {birthDateErrorMessage}
                </PFText>
              ) : null}
            </div>

            <div className={styles.field}>
              <FieldLabel required>성별</FieldLabel>
              <div className={styles.genderOptions} role="group" aria-label="성별">
                {GENDER_OPTIONS.map(option => (
                  <PFButton
                    key={option.value}
                    type="button"
                    size="xlarge"
                    variant="tertiary"
                    selected={values.gender === option.value}
                    width="100%"
                    onClick={() => patch('gender', option.value as TalentApplyGender)}
                  >
                    {option.label}
                  </PFButton>
                ))}
              </div>
              {errors.gender ? (
                <PFText as="p" typo="bd-sm-rg" color="error" className={styles.fieldErrorText}>
                  성별을 선택해 주세요
                </PFText>
              ) : null}
            </div>

            <div className={styles.field}>
              <FieldLabel htmlFor="talent-apply-phone" required>
                휴대폰 번호
              </FieldLabel>
              <PFTextInput
                id="talent-apply-phone"
                className={styles.control}
                size="xlarge"
                width="100%"
                placeholder={PH.phone}
                value={values.phone}
                error={Boolean(errors.phone) || Boolean(repeatedPhoneMessage)}
                onValueChange={handlePhoneChange}
                inputMode="tel"
                autoComplete="tel"
              />
              {repeatedPhoneMessage ? (
                <PFText as="p" typo="bd-sm-rg" color="error" className={styles.fieldErrorText}>
                  {repeatedPhoneMessage}
                </PFText>
              ) : null}
            </div>

            <div className={styles.field}>
              <FieldLabel htmlFor="talent-apply-email" required>
                이메일
              </FieldLabel>
              <PFTextInput
                id="talent-apply-email"
                className={styles.control}
                size="xlarge"
                width="100%"
                placeholder={PH.email}
                value={values.email}
                error={Boolean(errors.email)}
                onValueChange={value => patch('email', value)}
                inputMode="email"
                autoComplete="email"
              />
            </div>

            <div className={styles.field}>
              <FieldLabel htmlFor="talent-apply-affiliation" required>
                소속/학교명
              </FieldLabel>
              <PFTextInput
                id="talent-apply-affiliation"
                className={styles.control}
                size="xlarge"
                width="100%"
                placeholder={PH.affiliation}
                value={values.affiliation}
                error={Boolean(errors.affiliation)}
                onValueChange={value => patch('affiliation', value)}
              />
            </div>

            <div className={styles.field}>
              <FieldLabel required>자택 주소</FieldLabel>
              <div className={styles.regionRow}>
                <PFSelect
                  size="xlarge"
                  width="100%"
                  placeholder={PH.sido}
                  aria-label="시/도"
                  options={sidoOptions}
                  value={values.sido}
                  error={Boolean(errors.sido)}
                  onValueChange={handleSidoChange}
                />
                <PFSelect
                  size="xlarge"
                  width="100%"
                  placeholder={PH.sigungu}
                  aria-label="시/군/구"
                  options={sigunguOptions}
                  value={values.sigungu}
                  disabled={!values.sido}
                  error={Boolean(errors.sigungu)}
                  onValueChange={value => patch('sigungu', value)}
                />
              </div>
            </div>

            <div className={styles.field}>
              <FieldLabel required>재능기부 가능 기간</FieldLabel>
              <PFFormPeriodPair className={styles.periodPair}>
                <PFDateInput
                  size="xlarge"
                  width="100%"
                  picker="date"
                  placeholder={PH.periodStart}
                  value={values.periodStart}
                  error={Boolean(errors.periodStart) || periodLive.startInvalid}
                  onValueChange={value =>
                    patch('periodStart', value, ['periodStart', 'periodEnd'])
                  }
                  aria-label="재능기부 가능 시작일"
                />
                <PFFormPeriodTilde />
                <PFDateInput
                  size="xlarge"
                  width="100%"
                  picker="date"
                  placeholder={PH.periodEnd}
                  value={values.periodEnd}
                  error={Boolean(errors.periodEnd) || periodLive.endInvalid}
                  onValueChange={value =>
                    patch('periodEnd', value, ['periodStart', 'periodEnd'])
                  }
                  aria-label="재능기부 가능 종료일"
                />
              </PFFormPeriodPair>
              {periodErrorMessage ? (
                <PFText as="p" typo="bd-sm-rg" color="error" className={styles.fieldErrorText}>
                  {periodErrorMessage}
                </PFText>
              ) : null}
            </div>
          </div>
        </section>

        <section className={styles.step} aria-labelledby="talent-apply-step-talent">
          <div className={styles.stepHeader}>
            <PFDivider variant="focus" />
            <PFText
              as="h2"
              id="talent-apply-step-talent"
              typo="form-section-title"
              color="black"
              className={styles.stepTitle}
            >
              {TALENT_APPLY_STEP_TITLES.talent}
            </PFText>
          </div>

          <div className={styles.fields}>
            <TalentApplyLongTextField
              id="talent-apply-bio"
              label="간단한 약력 소개"
              value={values.bio}
              error={Boolean(errors.bio)}
              onChange={next => patch('bio', next)}
            />

            <TalentApplyLongTextField
              id="talent-apply-talent-intro"
              label="기부 가능한 재능 소개"
              value={values.talentIntro}
              error={Boolean(errors.talentIntro)}
              onChange={next => patch('talentIntro', next)}
            />

            <TalentApplyLongTextField
              id="talent-apply-motivation"
              label="참여 동기"
              value={values.motivation}
              error={Boolean(errors.motivation)}
              onChange={next => patch('motivation', next)}
            />

            <div className={styles.field}>
              <FieldLabel required>JA 프로그램 참여 이력</FieldLabel>
              <JaParticipationRadioGroup
                value={values.jaParticipation}
                error={Boolean(errors.jaParticipation)}
                onChange={value => patch('jaParticipation', value)}
              />
              {errors.jaParticipation ? (
                <PFText as="p" typo="bd-sm-rg" color="error" className={styles.fieldErrorText}>
                  JA 프로그램 참여 여부를 선택해 주세요
                </PFText>
              ) : null}
            </div>
          </div>
        </section>

        <section className={styles.step} aria-labelledby="talent-apply-step-files">
          <div className={styles.stepHeader}>
            <PFDivider variant="focus" />
            <PFText
              as="h2"
              id="talent-apply-step-files"
              typo="form-section-title"
              color="black"
              className={styles.stepTitle}
            >
              {TALENT_APPLY_STEP_TITLES.files}
            </PFText>
          </div>

          <div className={styles.fields}>
            <div className={styles.field}>
              <FieldLabel>첨부파일</FieldLabel>
              <div className={styles.fileUpload}>
                <PFButton
                  type="button"
                  size="xlarge"
                  variant="secondary"
                  width="100%"
                  onClick={handlePickFile}
                >
                  파일찾기
                </PFButton>
                {/* 시안 13279:85128 — 안내는 파일 유무와 관계없이 버튼 아래 점 목록으로 둔다 */}
                <ul className={styles.fileGuide}>
                  {TALENT_APPLY_FILE_GUIDE_LINES.map(line => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                {attachedFiles.length > 0 ? (
                  <PFAttachedFileList
                    className={styles.fileList}
                    files={attachedFiles.map(item => ({ id: item.id, name: item.file.name }))}
                    onRemove={id => setAttachedFiles(prev => prev.filter(item => item.id !== id))}
                  />
                ) : null}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={DOCUMENT_ATTACHMENT_ACCEPT}
                  className={styles.visuallyHiddenFile}
                  onChange={handleFileChange}
                />
              </div>
            </div>
          </div>
        </section>

        <section className={styles.step} aria-labelledby="talent-apply-step-privacy">
          <div className={styles.stepHeader}>
            <PFDivider variant="focus" />
            <PFText
              as="h2"
              id="talent-apply-step-privacy"
              typo="form-section-title"
              color="black"
              className={styles.stepTitle}
            >
              {TALENT_APPLY_STEP_TITLES.privacy}
            </PFText>
          </div>

          <div className={styles.fields}>
            <div className={styles.field}>
              <FieldLabel required>{TALENT_APPLY_PRIVACY_CONSENT_LABEL}</FieldLabel>
              <div className={styles.privacyContent}>
                <div className={styles.privacyBox}>
                  <PFText
                    as="p"
                    typo="bd-sm-sb"
                    color="neutral-cool-700"
                    className={styles.privacyParagraph}
                  >
                    {TALENT_APPLY_PRIVACY_CONSENT_INTRO}
                  </PFText>
                  {TALENT_APPLY_PRIVACY_CONSENT_SECTIONS.map(section => (
                    <div key={section.heading}>
                      <PFText
                        as="p"
                        typo="bd-sm-sb"
                        color="black"
                        className={styles.privacyHeading}
                      >
                        {section.heading}
                      </PFText>
                      {section.paragraphs.map(paragraph => (
                        <PFText
                          key={paragraph}
                          as="p"
                          typo="caption-rg"
                          color="neutral-cool-700"
                          className={styles.privacyParagraph}
                        >
                          {paragraph}
                        </PFText>
                      ))}
                    </div>
                  ))}
                </div>
                <div
                  className={[
                    styles.agreementBar,
                    values.privacyAgreed ? styles.agreementBarChecked : undefined,
                    errors.privacy ? styles.agreementError : undefined,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <PFToggle
                    variant="check-large"
                    checked={values.privacyAgreed}
                    onChange={checked => {
                      setValues(prev => ({ ...prev, privacyAgreed: checked }))
                      setErrors(prev => {
                        const updated = { ...prev }
                        delete updated.privacy
                        return updated
                      })
                    }}
                  >
                    <PFText
                      typo="bd-lg-sb"
                      color={values.privacyAgreed ? 'primary-600' : 'neutral-cool-700'}
                    >
                      동의함
                    </PFText>
                  </PFToggle>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className={styles.submit}>
          <PFButton
            type="submit"
            size="xlarge"
            width="100%"
            disabled={mutation.isPending || successOpen}
          >
            {mutation.isPending ? '접수 중' : TALENT_APPLY_SUBMIT_LABEL}
          </PFButton>
        </div>
      </form>

      <PFAlertModal
        open={alert != null}
        title={alert?.title ?? ''}
        description={alert?.description}
        onConfirm={() => setAlert(null)}
      />

      <PFRequiredMissingAlert copy={requiredMissing} onConfirm={() => setRequiredMissing(null)} />

      <PFAlertModal
        open={successOpen}
        title="신청 완료되었습니다"
        onConfirm={() => {
          setSuccessOpen(false)
          navigate(TALENT_DONATION_PATH)
        }}
      />
    </>
  )
}
