import { describe, expect, it } from 'vitest'
import {
  buildUjatInstitutionApplicationsListQuery,
  buildUjatVolunteerDoc1ListQuery,
  buildUjatVolunteerDocPassedListQuery,
  buildUjatVolunteerInterview2ListQuery,
} from './applications-list-query'
import { DEFAULT_UJAT_VOLUNTEER_DOC_SCREENING_FILTERS } from '@/features/program/ujat/ui/detail-modal/application-volunteer/screening/doc-screening/filter-fields'
import { DEFAULT_UJAT_VOLUNTEER_DOC_PASSED_FILTERS } from '@/features/program/ujat/ui/detail-modal/application-volunteer/screening/doc-passed/filter-fields'
import { DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS } from '@/features/program/ujat/ui/detail-modal/application-volunteer/screening/interview2/filter-fields'
import { EMPTY_UJAT_INSTITUTION_APPLICATION_FILTERS } from '@/features/program/ujat/ui/detail-modal/application-institution/list/types'

describe('buildUjatVolunteerDoc1ListQuery', () => {
  it('maps searchable filters to OpenAPI query params', () => {
    expect(
      buildUjatVolunteerDoc1ListQuery(
        {
          ...DEFAULT_UJAT_VOLUNTEER_DOC_SCREENING_FILTERS,
          volunteerName: ' 김봉사 ',
          documentScreeningStatus: 'pass',
          managerAEvaluation: 'neutral',
          applicationType: 'ujat-graduate',
        },
        'h1'
      )
    ).toEqual({
      excludeAdminRegistered: true,
      keyword: '김봉사',
      documentStatus: 'PASS',
      managerAEvaluation: 'NEUTRAL',
      isReparticipation: true,
      recruitHalf: 'FIRST_HALF',
    })
  })

  it('omits empty / ALL filters but always excludes admin-registered volunteers', () => {
    expect(buildUjatVolunteerDoc1ListQuery(DEFAULT_UJAT_VOLUNTEER_DOC_SCREENING_FILTERS)).toEqual({
      excludeAdminRegistered: true,
    })
  })

  it('maps h2 to SECOND_HALF', () => {
    expect(
      buildUjatVolunteerDoc1ListQuery(DEFAULT_UJAT_VOLUNTEER_DOC_SCREENING_FILTERS, 'h2')
    ).toEqual({ excludeAdminRegistered: true, recruitHalf: 'SECOND_HALF' })
  })

  it('does not send excludeAdminRegistered from other volunteer / institution builders', () => {
    const others = [
      buildUjatVolunteerDocPassedListQuery(DEFAULT_UJAT_VOLUNTEER_DOC_PASSED_FILTERS, 'h1'),
      buildUjatVolunteerInterview2ListQuery(DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS, 'h1'),
      buildUjatInstitutionApplicationsListQuery(EMPTY_UJAT_INSTITUTION_APPLICATION_FILTERS, 'h1'),
    ]
    for (const query of others) {
      expect(query).not.toHaveProperty('excludeAdminRegistered')
    }
  })
})

describe('buildUjatVolunteerDocPassedListQuery', () => {
  it('always requests document PASS and optional interview status', () => {
    expect(
      buildUjatVolunteerDocPassedListQuery({
        ...DEFAULT_UJAT_VOLUNTEER_DOC_PASSED_FILTERS,
        volunteerName: '이봉사',
        interviewAssignmentStatus: 'assigned',
      })
    ).toEqual({
      documentStatus: 'PASS',
      keyword: '이봉사',
      interviewStatus: 'ASSIGNED',
    })
  })
})

describe('buildUjatVolunteerInterview2ListQuery', () => {
  it('sends interviewStage SECOND_ROUND with documentStatus PASS', () => {
    expect(
      buildUjatVolunteerInterview2ListQuery({
        ...DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS,
      })
    ).toEqual({
      documentStatus: 'PASS',
      interviewStage: 'SECOND_ROUND',
    })
  })

  it('maps waiting to effectiveSecondInterviewStatus', () => {
    expect(
      buildUjatVolunteerInterview2ListQuery({
        ...DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS,
        secondInterviewScreeningStatus: 'waiting',
      })
    ).toEqual({
      documentStatus: 'PASS',
      interviewStage: 'SECOND_ROUND',
      effectiveSecondInterviewStatus: 'WAITING',
    })
  })

  it('maps final result and withdrawn interview status', () => {
    expect(
      buildUjatVolunteerInterview2ListQuery({
        ...DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS,
        secondInterviewScreeningStatus: 'reserve2',
      })
    ).toEqual({
      documentStatus: 'PASS',
      interviewStage: 'SECOND_ROUND',
      finalResultStatus: 'RESERVE',
    })

    expect(
      buildUjatVolunteerInterview2ListQuery({
        ...DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS,
        secondInterviewScreeningStatus: 'withdrawn',
      })
    ).toEqual({
      documentStatus: 'PASS',
      interviewStatus: 'WITHDRAWN',
    })
  })
})

describe('buildUjatInstitutionApplicationsListQuery', () => {
  it('maps institution name and temp assignment status', () => {
    expect(
      buildUjatInstitutionApplicationsListQuery({
        ...EMPTY_UJAT_INSTITUTION_APPLICATION_FILTERS,
        institutionName: '서울초',
        tempAssignmentStatus: 'temp_assigned',
      })
    ).toEqual({
      organizationName: '서울초',
      temporaryAssignmentStatus: 'TEMP_ASSIGNED',
    })
  })

  it('sends teacher, class count and education region code', () => {
    expect(
      buildUjatInstitutionApplicationsListQuery(
        {
          ...EMPTY_UJAT_INSTITUTION_APPLICATION_FILTERS,
          teacherName: ' 김교사 ',
          totalClassCount: '3',
        },
        null,
        { educationRegionCode: 'GYEONGGI_SOUTH' }
      )
    ).toEqual({
      teacherName: '김교사',
      requestedClassCount: 3,
      educationRegionCode: 'GYEONGGI_SOUTH',
    })
  })

  it('지역 탭 코드를 목록 query에 포함한다', () => {
    expect(
      buildUjatInstitutionApplicationsListQuery(EMPTY_UJAT_INSTITUTION_APPLICATION_FILTERS, null, {
        educationRegionCode: 'DAEGU',
      })
    ).toEqual({ educationRegionCode: 'DAEGU' })
  })
})

describe('volunteer server filters', () => {
  it('maps grade / region / education experience on doc1', () => {
    expect(
      buildUjatVolunteerDoc1ListQuery({
        ...DEFAULT_UJAT_VOLUNTEER_DOC_SCREENING_FILTERS,
        grade: '휴학생',
        preferredRegion: 'SEOUL',
        educationExperience: 'no',
      })
    ).toEqual({
      excludeAdminRegistered: true,
      grade: '휴학',
      preferredRegion: 'SEOUL',
      hasEducationExperience: false,
    })
  })
})
