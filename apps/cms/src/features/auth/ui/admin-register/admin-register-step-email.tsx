import { Form } from 'antd'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { CmsButton } from '@/shared/ui'

import { checkAdminRegisterEmailAvailability } from '@/features/auth/api/admin-register-service'
import { classifyAdminSignupError } from '@/features/auth/lib/admin-signup-error'
import { SOCIAL_ACCOUNT_LINK_ENABLED } from '@/features/auth/lib/social-account-link-enabled'
import {
  buildJakoreaEmail,
  isValidJakoreaEmailLocalPart,
  JAKOREA_EMAIL_DOMAIN,
} from '@/features/auth/lib/jakorea-email'
import { showRateLimitedAlert } from '@/shared/ui/show-rate-limited-alert'
import type { AdminRegisterStep4Data, AdminRegisterWizardData } from '@/types/admin-register'

import { RegisterJakoreaEmailField } from './register-jakorea-email-field'
import { RegisterStepHeader } from './register-step-header'

type EmailDuplicateStatus = 'idle' | 'checking' | 'available' | 'unavailable'

const EMAIL_AVAILABLE_MESSAGE = '사용할 수 있는 이메일입니다.'
const EMAIL_TAKEN_MESSAGE = '이미 가입된 이메일입니다.'

/** `email_taken`이면 이 단계에 머물며 입력칸 아래에 안내한다 */
export type EmailStepNextResult = 'email_taken' | void

interface RegisterJakoreaEmailFormItemProps {
  value?: string
  onChange?: (value: string) => void
  onLocalPartChange?: () => void
  onCheckDuplicate?: () => void
  label?: ReactNode
  required?: boolean
  message?: ReactNode
  checking?: boolean
  disabled?: boolean
  hasError?: boolean
}

function RegisterJakoreaEmailFormItem({
  value,
  onChange,
  onLocalPartChange,
  onCheckDuplicate,
  label,
  required,
  message,
  checking,
  disabled,
  hasError,
}: RegisterJakoreaEmailFormItemProps) {
  return (
    <RegisterJakoreaEmailField
      label={label}
      required={required}
      message={message}
      value={value}
      onChange={nextValue => {
        onChange?.(nextValue)
        onLocalPartChange?.()
      }}
      onCheckDuplicate={onCheckDuplicate}
      checking={checking}
      disabled={disabled}
      hasError={hasError}
    />
  )
}

interface AdminRegisterStepEmailProps {
  initialValues?: Pick<AdminRegisterWizardData, 'emailLocalPart' | 'email'>
  /** 가입 제출이 거절한 이메일. 이 이메일로 돌아오면 「사용 가능」 대신 중복 안내를 보여 준다 */
  rejectedEmail?: string | null
  onNext: (values: AdminRegisterStep4Data) => Promise<EmailStepNextResult>
  onBack: () => void
}

export function AdminRegisterStepEmail({
  initialValues,
  rejectedEmail,
  onNext,
  onBack,
}: AdminRegisterStepEmailProps) {
  const [form] = Form.useForm<{ emailLocalPart: string }>()
  const [verifiedEmail, setVerifiedEmail] = useState('')
  const [duplicateStatus, setDuplicateStatus] = useState<EmailDuplicateStatus>('idle')
  const [duplicateMessage, setDuplicateMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    form.setFieldsValue({
      emailLocalPart: initialValues?.emailLocalPart ?? '',
    })
    if (initialValues?.email && initialValues.emailLocalPart) {
      if (initialValues.email === rejectedEmail) {
        setVerifiedEmail('')
        setDuplicateStatus('unavailable')
        setDuplicateMessage(EMAIL_TAKEN_MESSAGE)
        return
      }
      setVerifiedEmail(initialValues.email)
      setDuplicateStatus('available')
      setDuplicateMessage(EMAIL_AVAILABLE_MESSAGE)
    }
  }, [form, initialValues?.email, initialValues?.emailLocalPart, rejectedEmail])

  const markEmailTaken = () => {
    setDuplicateStatus('unavailable')
    setDuplicateMessage(EMAIL_TAKEN_MESSAGE)
    setVerifiedEmail('')
  }

  const resetDuplicateCheck = () => {
    setDuplicateStatus('idle')
    setDuplicateMessage(null)
    setVerifiedEmail('')
  }

  const handleDuplicateCheck = async () => {
    const localPart = form.getFieldValue('emailLocalPart')?.trim() ?? ''
    if (!isValidJakoreaEmailLocalPart(localPart)) {
      return
    }

    setDuplicateStatus('checking')
    setDuplicateMessage(null)

    // 확인하는 동안 입력값을 바꿨으면 이전 이메일의 결과를 쓰지 않는다
    const isStale = () => (form.getFieldValue('emailLocalPart')?.trim() ?? '') !== localPart

    try {
      const email = buildJakoreaEmail(localPart)
      const isAvailable = await checkAdminRegisterEmailAvailability(email)
      if (isStale()) return

      if (isAvailable) {
        setDuplicateStatus('available')
        setDuplicateMessage(EMAIL_AVAILABLE_MESSAGE)
        setVerifiedEmail(email)
        return
      }

      markEmailTaken()
    } catch (error) {
      if (isStale()) return
      setDuplicateStatus('idle')
      if (classifyAdminSignupError(error).kind === 'rate_limited') {
        setVerifiedEmail('')
        showRateLimitedAlert()
        return
      }
      setDuplicateMessage('중복 확인에 실패했습니다. 다시 시도해 주세요.')
      setVerifiedEmail('')
    }
  }

  const handleFinish = async (values: { emailLocalPart: string }) => {
    if (submitting || duplicateStatus !== 'available' || !verifiedEmail) {
      return
    }
    setSubmitting(true)
    try {
      const result = await onNext({
        emailLocalPart: values.emailLocalPart.trim(),
        email: verifiedEmail,
      })
      if (result === 'email_taken') markEmailTaken()
    } finally {
      setSubmitting(false)
    }
  }

  const canProceed = duplicateStatus === 'available'

  return (
    <div>
      <RegisterStepHeader
        title={
          <>
            로그인에 사용할
            <br />
            이메일을 입력해 주세요.
          </>
        }
        description={
          <>
            {JAKOREA_EMAIL_DOMAIN} 이메일만 사용 가능합니다.
            <br />
            가입 신청 후에는 관리자 승인이 완료된 후에 이용할 수 있습니다.
            {SOCIAL_ACCOUNT_LINK_ENABLED ? (
              <>
                <br />
                소셜 계정은 가입을 마친 뒤 연결할 수 있습니다.
              </>
            ) : null}
          </>
        }
      />

      <Form
        style={{ marginTop: '40px' }}
        form={form}
        layout="vertical"
        requiredMark={false}
        className="auth-form"
        onFinish={handleFinish}
      >
        <Form.Item
          name="emailLocalPart"
          rules={[
            { required: true, message: '이메일을 입력해 주세요.' },
            {
              validator: async (_, value: string | undefined) => {
                if (!value || isValidJakoreaEmailLocalPart(value)) {
                  return
                }
                throw new Error('영문, 숫자, ., _, - 만 입력할 수 있습니다.')
              },
            },
          ]}
        >
          <RegisterJakoreaEmailFormItem
            label="이메일"
            required
            message={
              duplicateStatus === 'available' && duplicateMessage ? (
                <span className="register-email-field__message--success">{duplicateMessage}</span>
              ) : (
                duplicateMessage
              )
            }
            onLocalPartChange={resetDuplicateCheck}
            onCheckDuplicate={handleDuplicateCheck}
            checking={duplicateStatus === 'checking'}
            disabled={submitting}
            hasError={duplicateStatus === 'unavailable'}
          />
        </Form.Item>

        <div className="auth-actions" style={{ marginTop: '40px' }}>
          <CmsButton
            variant="primary"
            size="h52"
            type="submit"
            loading={submitting}
            disabled={!canProceed}
          >
            다음
          </CmsButton>
          <CmsButton variant="default" size="h52" disabled={submitting} onClick={onBack}>
            이전으로
          </CmsButton>
        </div>
      </Form>
    </div>
  )
}
