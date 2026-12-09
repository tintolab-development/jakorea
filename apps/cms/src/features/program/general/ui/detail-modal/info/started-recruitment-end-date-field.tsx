import dayjs from 'dayjs'
import type { UseFormReturn } from 'react-hook-form'
import { ParagraphDatePicker } from '@/features/template/ui/shared/paragraph-date-picker'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'

type StartName = 'applicationStartDate' | 'instructorApplicationStartDate' | 'volunteerApplicationStartDate'
type EndName = 'applicationEndDate' | 'instructorApplicationEndDate' | 'volunteerApplicationEndDate'

function toDayjs(value: unknown) {
  if (value == null || value === '') return null
  const d = dayjs(value as string | Date)
  return d.isValid() ? d : null
}

/**
 * 모집 시작 뒤 모집 기간 — 시작 전과 같은 기간 칸 하나.
 * 시작일은 피커 안에서만 잠그고(`lockedRangeEdge="start"`), 종료일(KST 포함일)만 폼에 쓴다.
 */
export function StartedRecruitmentEndDateField({ form, startName, name }: {
  form: UseFormReturn<ProgramDetailEditFormValues>
  startName: StartName
  name: EndName
}) {
  const start = toDayjs(form.watch(startName))
  const end = toDayjs(form.watch(name))
  return (
    <ParagraphDatePicker
      inputSize="small"
      mode="range"
      showTimeToggle={false}
      value={[start, end]}
      lockedRangeEdge={start != null && end != null ? 'start' : undefined}
      onChange={([, nextEnd]) => {
        form.setValue(name, nextEnd ? nextEnd.format('YYYY-MM-DD') : '', { shouldDirty: true })
      }}
      placeholder={['모집 시작일', '모집 종료일']}
      width="100%"
      style={{ width: '100%' }}
    />
  )
}
