import { useEffect, useState } from 'react'
import { DetailInfoForm } from '@jakorea/form-template-runtime'
import '@jakorea/form-template-runtime/detail-info-form.css'
import {
  EXPENSE_CATEGORY_LABEL,
  type ExpenseCategory,
  type FinanceItemCreateInput,
  type FinanceSection,
  type FinanceViewKind,
} from '@/entities/income-expense/model/types'
import {
  parseAmountInput,
  parseRatioInput,
  sanitizeRatioInput,
} from '@/features/income-expense/lib/format'
import { handleThousandsInputEvent } from '@/shared/lib/thousands-input'
import {
  REQUIRED_FIELDS_INCOMPLETE_ALERT,
  CmsButton,
  CmsInput,
  CmsRadio,
  CmsRadioGroup,
  ContentModal,
  useCmsAlert,
} from '@/shared/ui'

import './item-form-modal.css'

const MODAL_TITLE: Record<FinanceSection, Record<FinanceViewKind, string>> = {
  income: {
    graph: '수익총계 그래프 항목 등록',
    table: '수익총계 테이블 항목 등록',
  },
  expense: {
    graph: '지출총계 그래프 항목 등록',
    table: '지출총계 테이블 항목 등록',
  },
}

const MODAL_DESCRIPTION: Record<FinanceSection, Record<FinanceViewKind, string>> = {
  income: {
    graph: '수익총계 그래프에 신규 등록할 항목의 항목명, 비율 및 금액을 설정해 주세요.',
    table: '수익총계 테이블에 신규 등록할 항목의 항목명, 비율 및 금액을 설정해 주세요.',
  },
  expense: {
    graph: '지출총계 그래프에 신규 등록할 항목의 항목명, 비율 및 금액을 설정해 주세요.',
    table: '지출총계 테이블에 신규 등록할 항목의 항목명, 비율 및 금액을 설정해 주세요.',
  },
}

type ItemFormModalProps = {
  open: boolean
  section: FinanceSection
  view: FinanceViewKind
  confirmLoading?: boolean
  onCancel: () => void
  onSubmit: (values: FinanceItemCreateInput) => void
}

export function ItemFormModal({
  open,
  section,
  view,
  confirmLoading,
  onCancel,
  onSubmit,
}: ItemFormModalProps) {
  const { showAlert } = useCmsAlert()
  const showCategory = section === 'expense' && view === 'table'

  // 구분은 기본 비선택 — 사용자가 직접 고른다 (null: 제어 상태로 두되 어느 라디오도 선택하지 않음)
  const [category, setCategory] = useState<ExpenseCategory | null>(null)
  const [name, setName] = useState('')
  const [ratio, setRatio] = useState('')
  const [amount, setAmount] = useState('')

  useEffect(() => {
    if (!open) return
    setCategory(null)
    setName('')
    setRatio('')
    setAmount('')
  }, [open, section, view])

  const handleSubmit = () => {
    const trimmed = name.trim()
    // 빈 필수 칸은 숫자 형식 안내보다 먼저 필수 미입력 안내 (수정 모드 저장과 같은 순서)
    if (!trimmed || !ratio.trim() || !amount.trim() || (showCategory && !category)) {
      showAlert(REQUIRED_FIELDS_INCOMPLETE_ALERT)
      return
    }
    const ratioNum = parseRatioInput(ratio)
    if (ratioNum === null) {
      showAlert({ title: '입력 확인', content: '비율을 숫자로 입력해 주세요.' })
      return
    }
    const amountNum = parseAmountInput(amount)
    if (amountNum === null) {
      showAlert({ title: '입력 확인', content: '금액을 숫자로 입력해 주세요.' })
      return
    }
    onSubmit({
      name: trimmed,
      ratio: ratioNum,
      amount: amountNum,
      ...(showCategory && category ? { category } : {}),
    })
  }

  const title = MODAL_TITLE[section][view]

  return (
    <ContentModal
      open={open}
      onCancel={onCancel}
      title={title}
      description={MODAL_DESCRIPTION[section][view]}
      width={600}
      className="income-expense-item-form-modal"
      footer={
        <>
          <CmsButton
            variant="secondary"
            size="medium"
            type="button"
            disabled={confirmLoading}
            onClick={onCancel}
          >
            취소
          </CmsButton>
          <CmsButton
            variant="primary"
            size="medium"
            type="button"
            loading={confirmLoading}
            disabled={confirmLoading}
            onClick={handleSubmit}
          >
            등록
          </CmsButton>
        </>
      }
    >
      <DetailInfoForm
        title={title}
        hideHeader
        mode="edit"
        className="income-expense-item-form-modal__form"
      >
        {showCategory ? (
          <DetailInfoForm.Row type="single">
            <DetailInfoForm.Field
              label="구분"
              required
              view={null}
              edit={
                <CmsRadioGroup
                  size="medium"
                  value={category}
                  onChange={e => setCategory(e.target.value as ExpenseCategory)}
                >
                  <CmsRadio size="medium" value="direct">
                    {EXPENSE_CATEGORY_LABEL.direct}
                  </CmsRadio>
                  <CmsRadio size="medium" value="indirect">
                    {EXPENSE_CATEGORY_LABEL.indirect}
                  </CmsRadio>
                </CmsRadioGroup>
              }
            />
          </DetailInfoForm.Row>
        ) : null}

        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="항목명"
            required
            view={null}
            edit={
              <CmsInput
                inputSize="large"
                width="100%"
                placeholder="항목명을 입력해 주세요"
                value={name}
                onChange={e => setName(e.target.value)}
              />
            }
          />
        </DetailInfoForm.Row>

        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="비율"
            required
            view={null}
            edit={
              <div className="income-expense-item-form-modal__with-suffix">
                <CmsInput
                  inputSize="large"
                  width="100%"
                  placeholder="비율을 입력해 주세요"
                  value={ratio}
                  onChange={e => {
                    // 숫자·소수점만, 0~100 · 소수 4자리
                    const next = sanitizeRatioInput(e.target.value)
                    if (next !== null) setRatio(next)
                  }}
                  inputMode="decimal"
                />
                <span className="income-expense-item-form-modal__suffix">%</span>
              </div>
            }
          />
        </DetailInfoForm.Row>

        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="금액"
            required
            view={null}
            edit={
              <div className="income-expense-item-form-modal__with-suffix">
                <CmsInput
                  inputSize="large"
                  width="100%"
                  placeholder="금액을 입력해 주세요"
                  value={amount}
                  onChange={e => {
                    // 숫자만, 입력 즉시 세 자리 콤마
                    const result = handleThousandsInputEvent(e)
                    if (!result) return
                    setAmount(result.formatted)
                  }}
                  inputMode="numeric"
                />
                <span className="income-expense-item-form-modal__suffix">원</span>
              </div>
            }
          />
        </DetailInfoForm.Row>
      </DetailInfoForm>
    </ContentModal>
  )
}
