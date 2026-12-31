import { Radio } from 'antd'

export type ApplyFormRadioOption = {
  value: string
  label: string
}

type ApplyFormRadioGroupProps = {
  name: string
  value: string
  options: readonly ApplyFormRadioOption[]
  onChange: (next: string) => void
  /**
   * 가이드 Radio Pattern 크기 — small(원 20 · 16px, 표 안·제출 요청 등 기본) / large(원 24 · 18px).
   * 값은 `pages/programs/apply/page.module.css`에서 준다.
   */
  size?: 'small' | 'large'
}

/** 신청 양식 슬롯 라디오 — `MultipleChoiceFill`(form-template-runtime)과 동일 마크업 */
export function ApplyFormRadioGroup({
  name,
  value,
  options,
  onChange,
  size = 'small',
}: ApplyFormRadioGroupProps) {
  return (
    <Radio.Group
      className={[
        'form-template-fill-multiple-choice__radios app-radio-group app-radio-group--large',
        size === 'small' ? 'apply-form-radio--small' : undefined,
      ]
        .filter(Boolean)
        .join(' ')}
      size="large"
      name={name}
      value={value || undefined}
      aria-label={name}
      onChange={event => onChange(String(event.target.value))}
    >
      {options.map(option => (
        <Radio key={option.value} value={option.value}>
          {option.label}
        </Radio>
      ))}
    </Radio.Group>
  )
}
