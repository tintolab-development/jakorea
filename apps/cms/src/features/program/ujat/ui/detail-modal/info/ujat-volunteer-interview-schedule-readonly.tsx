import type { ReactNode } from 'react'
import type {
  UjatVolunteerInterviewScheduleCommon,
  UjatVolunteerInterviewScheduleData,
  UjatVolunteerInterviewScheduleException,
} from '@/features/program/ujat/model/ujat-volunteer-interview-schedule'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import './ujat-volunteer-interview-schedule-readonly.css'
function displayDatePart(value: string): string {
  const trimmed = value.trim()
  return trimmed === '' || trimmed === '-' ? '' : trimmed
}

function UnavailableDatesCell({
  recurring,
  specific }: {
  recurring: string
  specific: string
}) {
  const recurringLabel = displayDatePart(recurring)
  const specificLabel = displayDatePart(specific)
  if (!recurringLabel && !specificLabel) return <>-</>
  if (!specificLabel) return <>{recurringLabel}</>
  if (!recurringLabel) return <>{specificLabel}</>
  return (
    <span className="ujat-volunteer-interview-schedule-readonly__inline">
      <span>{recurringLabel}</span>
      <DetailInfoForm.InputsSeparator />
      <span>{specificLabel}</span>
    </span>
  )
}
/** 위 「상세 정보」 표와 같은 공용 DetailInfoForm(항목명·값 14px, 항목명 칸 200px)으로 그린다. */
function ScheduleTable({
  label,
  rows }: {
  label: string
  rows: ReadonlyArray<{ label: string; value: ReactNode }>
}) {
  return (
    <DetailInfoForm title={label} hideHeader mode="view">
      {rows.map(row => (
        <DetailInfoForm.Row key={row.label} type="single">
          <DetailInfoForm.Field label={row.label} labelWidth={200} fullRow view={row.value} />
        </DetailInfoForm.Row>
      ))}
    </DetailInfoForm>
  )
}
function CommonScheduleBlock({ common }: { common: UjatVolunteerInterviewScheduleCommon }) {
  return (
    <section className="ujat-volunteer-interview-schedule-readonly__block">
      <h3 className="ujat-volunteer-interview-schedule-readonly__block-title">■ 공통 진행 일정</h3>
      <ScheduleTable
        label="공통 진행 일정"
        rows={[
          {
            label: '면접 진행 불가일',
            value: (
              <UnavailableDatesCell
                recurring={common.recurringUnavailable}
                specific={common.specificUnavailableDates}
              />
            ) },
          {
            label: '면접 진행 가능 시간',
            value: common.availableTimeSlots || '-' },
        ]}
      />
    </section>
  )
}
function ExceptionScheduleBlock({
  title,
  exception }: {
  title: string
  exception: UjatVolunteerInterviewScheduleException
}) {
  return (
    <section className="ujat-volunteer-interview-schedule-readonly__block">
      <h3 className="ujat-volunteer-interview-schedule-readonly__block-title">{title}</h3>
      <ScheduleTable
        label={title}
        rows={[
          { label: '예외 진행 일정', value: exception.exceptionDate || '-' },
          {
            label: '면접 진행 가능 시간',
            value: exception.availableTimeSlots || '-' },
        ]}
      />
    </section>
  )
}
export function UjatVolunteerInterviewScheduleReadonly({
  data }: {
  data: UjatVolunteerInterviewScheduleData
}) {
  return (
    <div className="ujat-volunteer-interview-schedule-readonly">
      <CommonScheduleBlock common={data.common} />
      {data.exceptions.map((ex, index) => (
        <ExceptionScheduleBlock
          key={`${ex.exceptionDate}-${index}`}
          title={`■ 예외 일정 ${String(index + 1).padStart(2, '0')}`}
          exception={ex}
        />
      ))}
    </div>
  )
}