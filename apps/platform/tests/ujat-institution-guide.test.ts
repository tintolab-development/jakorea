import { describe, expect, it } from 'vitest'
import {
  buildUjatInstitutionGuideRows,
  hasUjatInstitutionGuideValues,
  type UjatInstitutionGuideValues,
} from '@/features/mypage/education/applications/lib/ujat-institution-guide'
import { mapPortalUjatInstitutionGuides } from '@/features/mypage/volunteer/notices/api/ujat-institution-guides'

const EMPTY: UjatInstitutionGuideValues = {
  searchDevice: '',
  waitingPlace: '',
  textbookDisposalPlace: '',
  otherNotes: '',
  snackAvailability: '',
}

describe('UJAT 기관 안내 표', () => {
  it('UJAT 양식 라벨 4개와 간식 행을 순서대로 만든다', () => {
    const rows = buildUjatInstitutionGuideRows({
      searchDevice: '조별 노트북',
      waitingPlace: '본관 2층',
      textbookDisposalPlace: '대기실 쓰레기통',
      otherNotes: '주차 불가',
      snackAvailability: 'possible',
    })
    expect(rows.map(row => [row.label, row.value])).toEqual([
      ['검색 기기 사용 가능 여부 (6학년)', '조별 노트북'],
      ['대기 장소 안내', '본관 2층'],
      ['잔여교재 배출 장소', '대기실 쓰레기통'],
      ['기타 특이사항 (주차, 전달사항 등)', '주차 불가'],
      ['간식 제공 가능 여부(ABC초콜릿)', '가능'],
    ])
  })

  it('빈 값은 대시, 간식 불가는 불가로 보여 준다', () => {
    const rows = buildUjatInstitutionGuideRows({ ...EMPTY, snackAvailability: 'impossible' })
    expect(rows.map(row => row.value)).toEqual(['-', '-', '-', '-', '불가'])
  })

  it('아무것도 작성하지 않았으면 표를 숨길 수 있게 false를 준다', () => {
    expect(hasUjatInstitutionGuideValues(EMPTY)).toBe(false)
    expect(hasUjatInstitutionGuideValues({ ...EMPTY, snackAvailability: 'unknown' })).toBe(false)
    expect(hasUjatInstitutionGuideValues({ ...EMPTY, otherNotes: ' 주차 ' })).toBe(true)
  })

  it('봉사자 배정 기관 안내 응답을 기관별 값으로 바꾸고 기관명 없는 행은 뺀다', () => {
    const guides = mapPortalUjatInstitutionGuides({
      items: [
        {
          organizationApplicationId: 12,
          organizationName: '강서초등학교',
          computerInRoom: '1대',
          waitingRoomLocation: null,
          leftoverTextbookDisposal: '1층',
          parkingInfo: '',
          snackAvailability: 'impossible',
        },
        { organizationApplicationId: 13, organizationName: '  ' },
      ],
    })
    expect(guides).toEqual([
      {
        key: '12',
        institutionName: '강서초등학교',
        values: {
          searchDevice: '1대',
          waitingPlace: '',
          textbookDisposalPlace: '1층',
          otherNotes: '',
          snackAvailability: 'impossible',
        },
      },
    ])
    expect(mapPortalUjatInstitutionGuides(undefined)).toEqual([])
  })

  it('서버 순서를 그대로 쓰고 줄바꿈 값을 보존한다', () => {
    const guides = mapPortalUjatInstitutionGuides({
      items: [
        { organizationApplicationId: 1188, organizationName: '계남초등학교' },
        {
          organizationApplicationId: 1203,
          organizationName: '강서초등학교',
          waitingRoomLocation: '후관 2층\n강사대기실',
          snackAvailability: 'possible',
        },
      ],
    })
    expect(guides.map(guide => guide.key)).toEqual(['1188', '1203'])
    const rows = buildUjatInstitutionGuideRows(guides[1]!.values)
    expect(rows[1]!.value).toBe('후관 2층\n강사대기실')
    expect(rows[4]!.value).toBe('가능')
    expect(buildUjatInstitutionGuideRows(guides[0]!.values).every(row => row.value === '-')).toBe(
      true,
    )
  })
})
