import { formatLocalTimeHms } from '@/features/recruit-posting/api/career-posting-local-time-wire'

export type PostingScheduleWireMode = 'create' | 'edit'

/** BE 응답에 해당 LocalTime 필드가 있었는지(00:00 포함). 생략은 false. */
export type PostingScheduleWireContext = {
  mode: PostingScheduleWireMode
  apiHadPublishedTime: boolean
  publishedClockConfirmed: boolean
  apiHadRecruitTimePair: boolean
  recruitStartClockConfirmed: boolean
  recruitEndClockConfirmed: boolean
}

export function resolvePublishedTimeForWire(
  parts: { hour: number; minute: number },
  context: Pick<
    PostingScheduleWireContext,
    'mode' | 'apiHadPublishedTime' | 'publishedClockConfirmed'
  >,
): string | undefined {
  if (
    context.mode === 'create' ||
    context.apiHadPublishedTime ||
    context.publishedClockConfirmed
  ) {
    return formatLocalTimeHms(parts)
  }
  return undefined
}

export function resolveRecruitTimesForWire(
  start: { hour: number; minute: number },
  end: { hour: number; minute: number },
  context: Pick<
    PostingScheduleWireContext,
    | 'mode'
    | 'apiHadRecruitTimePair'
    | 'recruitStartClockConfirmed'
    | 'recruitEndClockConfirmed'
  >,
): { recruitStartTime?: string; recruitEndTime?: string } {
  if (context.mode === 'create') {
    return {
      recruitStartTime: formatLocalTimeHms(start),
      recruitEndTime: formatLocalTimeHms(end),
    }
  }
  const bothConfirmed =
    context.recruitStartClockConfirmed && context.recruitEndClockConfirmed
  if (!bothConfirmed) return {}
  return {
    recruitStartTime: formatLocalTimeHms(start),
    recruitEndTime: formatLocalTimeHms(end),
  }
}

export function isRecruitClockConfirmMismatch(context: Pick<
  PostingScheduleWireContext,
  'recruitStartClockConfirmed' | 'recruitEndClockConfirmed'
>): boolean {
  return context.recruitStartClockConfirmed !== context.recruitEndClockConfirmed
}

/** 기존 23:59 등 BE 데이터 제목만 수정 시 분(00/30) 검증을 피한다. */
export function shouldEnforceMinuteStep(
  mode: PostingScheduleWireMode,
  apiHadTime: boolean,
  clockConfirmed: boolean,
  unchangedFromSeed: boolean,
): boolean {
  if (mode === 'create') return true
  if (unchangedFromSeed) return false
  if (apiHadTime || clockConfirmed) return true
  return false
}

export type RecruitScheduleEndpoint = 'start' | 'end'

/** 모집 시작·종료 각각: 수정하지 않은 23:59 등은 00/30 검증에서 제외 */
export function shouldEnforceRecruitEndpointMinuteStep(
  mode: PostingScheduleWireMode,
  apiHadRecruitTimePair: boolean,
  endpointClockConfirmed: boolean,
  unchangedFromSeed: boolean,
): boolean {
  if (mode === 'create') return true
  if (unchangedFromSeed) return false
  if (apiHadRecruitTimePair || endpointClockConfirmed) return true
  return false
}

export function readApiHadRecruitTimePair(input: {
  recruitStartTime?: string
  recruitEndTime?: string
}): boolean {
  return input.recruitStartTime !== undefined && input.recruitEndTime !== undefined
}