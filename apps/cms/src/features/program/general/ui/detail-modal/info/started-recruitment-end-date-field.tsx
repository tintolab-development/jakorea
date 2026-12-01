import dayjs from 'dayjs'
import { Controller, type UseFormReturn } from 'react-hook-form'
import { ParagraphDatePicker } from '@/features/template/ui/shared/paragraph-date-picker'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'

/** Existing start instant stays immutable; only the inclusive KST end date is editable. */
export function StartedRecruitmentEndDateField({ form, name, periodLabel }: {
  form: UseFormReturn<ProgramDetailEditFormValues>
  name: 'applicationEndDate' | 'instructorApplicationEndDate' | 'volunteerApplicationEndDate'
  periodLabel: string
}) {
  return (
    <div>
      <div>{periodLabel}</div>
      <Controller
        name={name}
        control={form.control}
        render={({ field }) => (
          <ParagraphDatePicker
            inputSize="small"
            mode="single"
            presetMode="date"
            showTimeToggle={false}
            showPeriodToggle={false}
            suppressAutoTodayWhenEmpty
            value={field.value ? dayjs(field.value) : null}
            onChange={date => field.onChange(date ? date.format('YYYY-MM-DD') : '')}
            placeholder="모집 종료일"
            width="100%"
          />
        )}
      />
    </div>
  )
}
