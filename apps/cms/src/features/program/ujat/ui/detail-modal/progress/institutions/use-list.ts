import { useCallback, useEffect, useMemo, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useNotifyProgramApiUnavailableOnce } from '@/features/program/shared/lib/program-api-unavailable'
import type { EducationProgressHalfKey } from '../tabs'
import { UJAT_EDU_PROGRESS_INSTITUTION_FILTER_ALL } from './filter-fields'
import { buildUjatEducationProgressInstitutionColumns } from './columns'
import {
  EMPTY_UJAT_EDU_PROGRESS_INSTITUTION_FILTERS,
  UJAT_EDU_PROGRESS_INSTITUTION_GRADE_LABELS,
  type UjatEducationProgressInstitutionFilters,
  type UjatEducationProgressInstitutionRow,
} from './types'
import {
  listUjatInstitutionApplicationsPage,
  type UjatInstitutionApplicationsPage,
} from '@/features/program/ujat/api/applications-service'
import type { UjatApplicationsListQuery } from '@/features/program/ujat/api/ujat-applications-contract'
import { shouldUseUjatApplicationsRemoteApi } from '@/features/program/ujat/api/applications-remote-capabilities'
import { queryKeys as ujatQueryKeys } from '@/features/program/ujat/api/query-keys'
import { toUjatRecruitHalfApi } from '@/features/program/ujat/api/ujat-recruit-half'
import { getUjatEducationRegionLabel } from '@/features/program/ujat/lib/ujat-education-regions'
import { formatScheduleColumnTitle } from '@/features/program/ujat/ui/detail-modal/application-institution/education-schedule'
import type { UjatInstitutionApplicationRow } from '@/features/program/ujat/ui/detail-modal/application-institution/list/types'
import type { UjatInstitutionEducationSemesterKey } from '@/features/program/ujat/ui/detail-modal/application-institution/education-schedule'
import { useUjatProgramScheduleDates } from '@/features/program/ujat/ui/detail-modal/application-institution/use-program-schedule-dates'

/**
 * 상·하반기에 걸친 기관은 두 탭에 모두 나온다. 교육 진행 일정 칸은 탭 반기에 속한 날짜만 보인다.
 * 반기는 프로그램 일정의 반기 값(교육 진행 일정 설정)으로 정하며, 반기를 모르는 날짜는 숨기지 않는다.
 */
function isoDatesInHalf(
  isoDates: readonly string[],
  half: EducationProgressHalfKey,
  semesterByIsoDate: ReadonlyMap<string, UjatInstitutionEducationSemesterKey | null>
): string[] {
  return isoDates.filter(iso => {
    const semester = semesterByIsoDate.get(iso)
    return semester == null || semester === half
  })
}

/**
 * 받은 페이지를 한 목록으로 믿어도 되는지 본다.
 * 0번부터 빠짐없이 이어지고, 총건수가 페이지마다 같고, 신청 ID가 겹치지 않아야 한다.
 * 마지막 페이지까지 받았다면 행 수가 총건수와 같아야 한다.
 * 페이지를 받는 사이 승인·취소로 목록이 바뀌면 여기서 걸리고, 일부만 받은 목록을 다 받은 것처럼 쓰지 않는다.
 */
export function areUjatInstitutionPagesConsistent(
  pages: readonly UjatInstitutionApplicationsPage[],
  pageParams: readonly unknown[]
): boolean {
  if (pages.length === 0) return true
  const totalElements = pages[0].totalElements
  const seenIds = new Set<string>()
  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index]
    if (page.page !== index || pageParams[index] !== index) return false
    if (page.totalElements !== totalElements) return false
    for (const row of page.rows) {
      if (seenIds.has(row.id)) return false
      seenIds.add(row.id)
    }
  }
  const lastPage = pages[pages.length - 1]
  if (!lastPage.hasMore && seenIds.size !== totalElements) return false
  return true
}

export type UjatEducationProgressInstitutionListStatus = 'loading' | 'complete' | 'error'

function mapOrgRowToProgressInstitution(
  row: UjatInstitutionApplicationRow,
  index: number,
  half: EducationProgressHalfKey,
  semesterByIsoDate: ReadonlyMap<string, UjatInstitutionEducationSemesterKey | null>
): UjatEducationProgressInstitutionRow {
  const gradeClassCounts = Object.fromEntries(
    UJAT_EDU_PROGRESS_INSTITUTION_GRADE_LABELS.map(label => [label, 0])
  ) as UjatEducationProgressInstitutionRow['gradeClassCounts']

  for (const grade of row.gradeClassCounts) {
    const key = grade.gradeLabel as (typeof UJAT_EDU_PROGRESS_INSTITUTION_GRADE_LABELS)[number]
    if (key in gradeClassCounts) {
      gradeClassCounts[key] = grade.classCount ?? 0
    }
  }

  const educationScheduleIsoDates = isoDatesInHalf(row.sessionIsoDates, half, semesterByIsoDate).sort()

  return {
    id: row.id,
    sourceInstitutionId: row.id,
    regionKey: row.regionKey,
    no: index + 1,
    institutionName: row.institutionName,
    educationRegion: row.regionKey
      ? getUjatEducationRegionLabel(row.regionKey, row.regionKey)
      : '-',
    educationScheduleDisplay: educationScheduleIsoDates.length
      ? educationScheduleIsoDates.map(formatScheduleColumnTitle).join(', ')
      : '-',
    educationScheduleIsoDates,
    gradeClassCounts,
    totalEducationClassCount: row.totalClassCount ?? 0,
    teacherName: row.teacherName,
    half,
  }
}

export function useUjatEducationProgressInstitutions(
  programId: string,
  half: EducationProgressHalfKey
) {
  const remoteEnabled = shouldUseUjatApplicationsRemoteApi() && Boolean(programId)
  useNotifyProgramApiUnavailableOnce(
    !remoteEnabled,
    'ujat-progress-institutions',
    'UJAT 진행 현황 · 참여 기관'
  )

  const [pendingFilters, setPendingFilters] = useState<UjatEducationProgressInstitutionFilters>(
    () => ({ ...EMPTY_UJAT_EDU_PROGRESS_INSTITUTION_FILTERS })
  )
  const [appliedFilters, setAppliedFilters] = useState<UjatEducationProgressInstitutionFilters>(
    () => ({ ...EMPTY_UJAT_EDU_PROGRESS_INSTITUTION_FILTERS })
  )
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table')
  const { dates: scheduleDates } = useUjatProgramScheduleDates(programId)
  const semesterByIsoDate = useMemo(
    () => new Map(scheduleDates.map(entry => [entry.isoDate, entry.semester] as const)),
    [scheduleDates]
  )

  const listQuery = useMemo((): UjatApplicationsListQuery => {
    const organizationName = appliedFilters.institutionName.trim()
    const teacherName = appliedFilters.teacherName.trim()
    const educationRegionCode =
      appliedFilters.educationRegion !== UJAT_EDU_PROGRESS_INSTITUTION_FILTER_ALL
        ? appliedFilters.educationRegion
        : ''
    const selectedScheduleDates = appliedFilters.educationScheduleIsoDates
    const scheduleDate = selectedScheduleDates.length === 1 ? selectedScheduleDates[0] : ''
    return {
      status: 'APPROVED',
      recruitHalf: toUjatRecruitHalfApi(half),
      ...(organizationName ? { organizationName } : {}),
      ...(teacherName ? { teacherName } : {}),
      ...(educationRegionCode ? { educationRegionCode } : {}),
      ...(scheduleDate ? { scheduleDate } : {}),
    }
  }, [appliedFilters, half])

  const queryKey = useMemo(
    () =>
      [
        ...ujatQueryKeys.organizationApplications(programId, listQuery),
        'edu-progress',
        half,
      ] as const,
    [half, listQuery, programId]
  )

  const remoteQuery = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) =>
      listUjatInstitutionApplicationsPage(programId, pageParam, listQuery),
    initialPageParam: 0,
    getNextPageParam: lastPage => (lastPage.hasMore ? lastPage.page + 1 : undefined),
    enabled: remoteEnabled,
    staleTime: 30_000,
    retry: false,
  })

  const { data, hasNextPage, isFetching, isError, isFetchNextPageError, fetchNextPage, refetch } =
    remoteQuery
  const pagesConsistent = useMemo(
    () => (data ? areUjatInstitutionPagesConsistent(data.pages, data.pageParams) : true),
    [data]
  )

  /**
   * 목록·건수·캘린더·엑셀이 같은 승인 기관 전체를 쓰도록 마지막 페이지까지 차례로 받는다.
   * 표는 페이지 나눔이 없어 다음 페이지를 부를 곳이 따로 없다.
   * 한 번에 한 요청만 보낸다. 실패하거나 페이지가 어긋나면 멈추고, 조회 버튼으로 다시 시도할 때까지 기다린다.
   */
  useEffect(() => {
    if (!remoteEnabled || !data || isError || isFetching) return
    if (!hasNextPage || !pagesConsistent) return
    void fetchNextPage({ cancelRefetch: false })
  }, [data, fetchNextPage, hasNextPage, isError, isFetching, pagesConsistent, remoteEnabled])

  const listStatus: UjatEducationProgressInstitutionListStatus = !remoteEnabled
    ? 'complete'
    : isError || !pagesConsistent
      ? 'error'
      : data && !hasNextPage
        ? 'complete'
        : 'loading'

  const retryList = useCallback(() => {
    if (data && pagesConsistent && isFetchNextPageError) {
      void fetchNextPage({ cancelRefetch: false })
      return
    }
    void refetch()
  }, [data, fetchNextPage, isFetchNextPageError, pagesConsistent, refetch])

  const allRows = useMemo<UjatEducationProgressInstitutionRow[]>(() => {
    const source = remoteQuery.data?.pages.flatMap(page => page.rows) ?? []
    return source.map((row, index) =>
      mapOrgRowToProgressInstitution(row, index, half, semesterByIsoDate)
    )
  }, [half, remoteQuery.data, semesterByIsoDate])

  const tableData = useMemo(() => {
    const selected = appliedFilters.educationScheduleIsoDates
    if (selected.length <= 1) return allRows
    const selectedSet = new Set(selected)
    return allRows.filter(row => row.educationScheduleIsoDates.some(iso => selectedSet.has(iso)))
  }, [allRows, appliedFilters.educationScheduleIsoDates])

  /**
   * 캘린더는 행이 바뀔 때마다 처음 보이는 달·선택한 날을 다시 잡는다.
   * 승인 뒤 다시 받는 동안 페이지가 하나씩 더해지며 여러 번 되돌아가지 않게,
   * 같은 조회 조건에서 마지막으로 다 받은 행을 들고 있다가 그것을 넘긴다.
   */
  const scopeKey = useMemo(() => JSON.stringify(queryKey), [queryKey])
  const [completedSnapshot, setCompletedSnapshot] = useState<{
    scopeKey: string
    rows: UjatEducationProgressInstitutionRow[]
  } | null>(null)
  if (
    listStatus === 'complete' &&
    (completedSnapshot?.scopeKey !== scopeKey || completedSnapshot.rows !== tableData)
  ) {
    setCompletedSnapshot({ scopeKey, rows: tableData })
  }
  const calendarRows =
    listStatus === 'complete'
      ? tableData
      : completedSnapshot?.scopeKey === scopeKey
        ? completedSnapshot.rows
        : listStatus === 'error'
          ? tableData
          : null

  const columns = useMemo(() => buildUjatEducationProgressInstitutionColumns(), [])

  const handleFilterChange = useCallback((key: string, value: unknown) => {
    if (key === 'educationScheduleIsoDates') {
      setPendingFilters(prev => ({
        ...prev,
        educationScheduleIsoDates: Array.isArray(value) ? value.map(String) : [],
      }))
      return
    }
    setPendingFilters(prev => ({ ...prev, [key]: String(value ?? '') }))
  }, [])

  /** 조건을 그대로 두고 조회를 다시 누르면, 받다 멈춘 목록을 다시 받는다. */
  const handleSearch = useCallback(() => {
    if (
      listStatus === 'error' &&
      JSON.stringify(pendingFilters) === JSON.stringify(appliedFilters)
    ) {
      retryList()
      return
    }
    setAppliedFilters({ ...pendingFilters })
  }, [appliedFilters, listStatus, pendingFilters, retryList])

  const resetHalfState = useCallback(() => {
    setPendingFilters({ ...EMPTY_UJAT_EDU_PROGRESS_INSTITUTION_FILTERS })
    setAppliedFilters({ ...EMPTY_UJAT_EDU_PROGRESS_INSTITUTION_FILTERS })
    setViewMode('table')
  }, [])

  return {
    pendingFilters,
    handleFilterChange,
    handleSearch,
    tableData,
    calendarRows,
    listStatus,
    /** 다 받은 목록을 다시 받는 중(승인 뒤 갱신 등). 이때도 엑셀은 막는다. */
    isRefreshing: listStatus === 'complete' && isFetching,
    columns,
    viewMode,
    setViewMode,
    resetHalfState,
    scheduleDates,
  }
}
