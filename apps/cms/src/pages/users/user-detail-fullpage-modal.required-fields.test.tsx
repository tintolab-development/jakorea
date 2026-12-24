// @vitest-environment jsdom
/**
 * 회원 상세 [정보 수정] — 필수 항목 저장 차단 (모든 회원 유형 × 모든 필수 항목).
 *
 * 판정 함수만 검사하면 「화면에 연결되지 않은 검사」를 놓친다(2026-12-24 교사 겸 강사 생년월일).
 * 그래서 실제 상세 창을 렌더링해 [정보 수정] → 비우기 → [저장]을 누르고, 저장 요청이 나갔는지로 확인한다.
 * 새 필수 항목(`*`)을 추가하면 마지막 테스트가 실패하므로 아래 목록에도 함께 추가한다.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from '@/types/user'
import type { UserBasicInfoEntrySource } from '@/features/user/detail/ui/user-basic-info-section'
import { useAuthStore } from '@/features/auth/model/auth-store'
import { useUserStore } from '@/features/user/shared/model/user-store'
import { setCmsAlertModalListener } from '@/shared/ui/cms-alert-modal-api'
import { REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE } from '@/shared/constants/messages'
import { UserDetailFullPageModal } from './user-detail-fullpage-modal'

vi.mock('@/shared/config/real-api-modules', async importOriginal => ({
  ...(await importOriginal<object>()),
  isRealApiModuleEnabled: () => false,
}))

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
)
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia

type DetailUser = Omit<User, 'password'>

const COMMON = {
  name: '김제이',
  gender: 'MALE',
  birthDate: '1990-09-15',
  phone: '010-1234-5678',
  createdAt: '2026-01-02T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  registeredByAdmin: true,
  identitySelfSignupCompletedAfterAdminRegistration: false,
}

const INDIVIDUAL = {
  ...COMMON,
  id: 'individual-1',
  memberId: 1,
  role: 'INDIVIDUAL',
  email: 'kim@example.com',
  affiliation: '제이고등학교 | 1학년',
  schoolEnrollmentStatus: 'ENROLLED',
  individualSchoolOrganizationId: 10,
  detailAddress: '서울 강서구 마곡중앙로 171',
  detailAddressDetail: '714호',
} as unknown as DetailUser

const ADMIN = {
  ...COMMON,
  id: 'admin-account-2',
  adminAccountId: 2,
  role: 'ADMIN',
  email: 'kim@jakorea.org',
  roleCode: 'PROGRAM_MANAGER',
  listMetrics: { adminPermissionVariant: 'partner' },
} as unknown as DetailUser

const CMS_PROFILE = {
  memberType: 'GENERAL',
  affiliation: { organizationNames: ['제이코리아'] },
  instructorCareerSummary: '3년',
  oneLineIntro: '안녕하세요',
  homeAddress: { line: '서울 강서구 마곡중앙로 171', detail: '714호' },
  education: {
    highestSchoolType: 'college4',
    highestStatus: 'graduated',
    detailKeys: ['college4'],
    college4: [
      { schoolName: '제이대학교', major: '교육학', admitYear: '2009-03', gradYear: '2013-02' },
    ],
  },
  career: {
    level: 'experienced',
    rows: [
      {
        companyName: '제이회사',
        roleName: '강의',
        periodStart: '2013-03',
        periodEnd: '2020-02',
        currentlyEmployed: false,
      },
    ],
  },
  jaKoreaActivities: [],
  licenses: [],
  awards: [],
  essays: {},
  defaultFeeGrade: '2',
}

const INSTRUCTOR = {
  ...COMMON,
  id: 'instructor-3',
  memberId: 3,
  role: 'INSTRUCTOR',
  roles: ['INSTRUCTOR'],
  email: 'kim@example.com',
  affiliation: '제이코리아',
  bio: '안녕하세요',
  detailAddress: '서울 강서구 마곡중앙로 171',
  detailAddressDetail: '714호',
  instructorInfo: { isBusinessIncome: false },
  listMetrics: { instructorCareerSummaryLabel: '3년', instructorFeeGradeLabel: '2급 강사비' },
  instructorCmsProfile: CMS_PROFILE,
} as unknown as DetailUser

const DUAL = {
  ...INSTRUCTOR,
  id: 'dual-4',
  memberId: 4,
  roles: ['SCHOOL_TEACHER', 'INSTRUCTOR'],
  affiliation: '제이고등학교',
  listMetrics: {
    instructorCareerSummaryLabel: '3년',
    instructorFeeGradeLabel: '2급 강사비',
    employmentStatusLabel: '재직',
  },
  instructorCmsProfile: {
    ...CMS_PROFILE,
    memberType: 'SCHOOL_TEACHER',
    affiliation: { schoolName: '제이고등학교', employmentStatus: 'EMPLOYED', organizationNames: [] },
  },
} as unknown as DetailUser

const patchUserBasicInfo = vi.fn()
const alertTitles: string[] = []

/** 화면에서 직접 비울 수 있는 칸 */
type ClearCase = readonly [label: string, find: () => HTMLElement, value?: string]
/** 화면에서 지울 수 없는 칸(라디오·검색·셀렉트) — 처음부터 비어 있는 회원 */
type MissingCase = readonly [label: string, patch: Record<string, unknown>]

/** 역할·이름 조회(ByRole)는 이 화면에서 한 번에 수 초가 걸려 글자로 직접 찾는다 */
function button(label: string): HTMLButtonElement | undefined {
  return [...document.querySelectorAll('button')]
    .filter(el => el.textContent?.replace(/\s/g, '') === label.replace(/\s/g, ''))
    .at(-1)
}
async function clickButton(label: string) {
  await waitFor(() => expect(button(label), `[${label}] 버튼`).toBeTruthy())
  fireEvent.click(button(label)!)
}

async function openEdit(user: DetailUser, entry: UserBasicInfoEntrySource) {
  cleanup()
  alertTitles.length = 0
  patchUserBasicInfo.mockClear()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/users/list']}>
        <UserDetailFullPageModal open user={user} basicInfoEntrySource={entry} onClose={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await clickButton('정보 수정')
  await screen.findByText('정보 수정 안내')
  await clickButton('정보 수정')
  await waitFor(() => expect(button('저장'), '[저장] 버튼').toBeTruthy())
}

/** [저장]을 눌러 막혔는지(안내만 뜸) / 저장됐는지(요청이 나감) 확인 */
async function save(): Promise<'blocked' | 'saved'> {
  alertTitles.length = 0
  await clickButton('저장')
  await waitFor(() => expect(alertTitles.length + patchUserBasicInfo.mock.calls.length).toBeGreaterThan(0))
  if (patchUserBasicInfo.mock.calls.length > 0) return 'saved'
  expect(alertTitles).toEqual([REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE])
  return 'blocked'
}

/** `라벨`이 붙은 입력 셀 */
function cell(label: string): HTMLElement {
  const th = [...document.querySelectorAll<HTMLElement>('.detail-info-form__field-label')].find(
    el => el.textContent?.replace('*', '').trim() === label
  )
  const field = th?.closest<HTMLElement>('.detail-info-form__field')
  if (!field) throw new Error(`「${label}」 칸이 화면에 없습니다`)
  return field
}
const input = (label: string, index = 0) => () => {
  const el = cell(label).querySelectorAll<HTMLElement>('input:not([type="radio"]):not([type="checkbox"])')[index]
  if (!el) throw new Error(`「${label}」 입력란이 화면에 없습니다`)
  return el
}
const byPlaceholder = (text: string) => () => screen.getAllByPlaceholderText(text)[0]!

const PERSON_CLEAR: ClearCase[] = [
  ['성명', input('성명')],
  ['생년월일', input('성별 및 생년월일')],
  ['생년월일 일부만 입력', input('성별 및 생년월일'), '1990.09'],
  ['연락처', input('연락처')],
  ['이메일', input('이메일')],
]
const RESUME_CLEAR: ClearCase[] = [
  ['학력 전공', byPlaceholder('전공')],
  ['경력 회사명', byPlaceholder('회사명')],
  ['경력 담당 업무', byPlaceholder('담당 업무')],
]
const INSTRUCTOR_CLEAR: ClearCase[] = [
  ...PERSON_CLEAR,
  ['강사 경력', input('강사 경력')],
  ['상세 주소', input('자택 주소지', 1)],
  ['한 줄 소개', input('한 줄 소개')],
  ...RESUME_CLEAR,
]
/** 학력·경력 행에서 칸 하나만 빈 회원 */
function resumeRowMissing(list: 'college4' | 'rows', section: string, keys: string[]): MissingCase[] {
  return keys.map(key => [
    `${section} ${key}`,
    {
      instructorCmsProfile:
        list === 'college4'
          ? {
              ...CMS_PROFILE,
              education: {
                ...CMS_PROFILE.education,
                college4: [{ ...CMS_PROFILE.education.college4[0], [key]: undefined }],
              },
            }
          : {
              ...CMS_PROFILE,
              career: {
                ...CMS_PROFILE.career,
                rows: [{ ...CMS_PROFILE.career.rows[0], [key]: undefined }],
              },
            },
    },
  ])
}
const INSTRUCTOR_MISSING: MissingCase[] = [
  ['성별', { gender: undefined }],
  ['자택 주소', { detailAddress: '', detailAddressDetail: '' }],
  ['사업소득자 여부', { instructorInfo: {} }],
  [
    '강사비 등급',
    {
      listMetrics: { instructorCareerSummaryLabel: '3년' },
      instructorCmsProfile: { ...CMS_PROFILE, defaultFeeGrade: null },
    },
  ],
  ['최종 학력', { instructorCmsProfile: { ...CMS_PROFILE, education: {} } }],
  ...resumeRowMissing('college4', '학력', ['schoolName', 'major', 'admitYear', 'gradYear']),
  ...resumeRowMissing('rows', '경력', ['companyName', 'roleName', 'periodStart', 'periodEnd']),
  ['경력 행', { instructorCmsProfile: { ...CMS_PROFILE, career: { level: 'experienced', rows: [] } } }],
]

const TYPES: ReadonlyArray<{
  type: string
  user: DetailUser
  entry: UserBasicInfoEntrySource
  clear: ClearCase[]
  missing: MissingCase[]
  /** 수정 화면에서 라벨에 `*`가 붙는 항목 전체 */
  markedLabels: string[]
  /** 수정 화면에서 섹션 제목에 `*`가 붙는 항목(클래스로 표시) */
  markedSections: string[]
}> = [
  {
    type: '개인',
    user: INDIVIDUAL,
    entry: 'all_users',
    clear: [...PERSON_CLEAR, ['상세 주소', input('자택 주소지', 1)]],
    missing: [
      ['성별', { gender: undefined }],
      ['재학 여부', { schoolEnrollmentStatus: undefined, affiliation: '' }],
      ['학교명', { affiliation: '' }],
      ['학년', { affiliation: '제이고등학교' }],
      ['자택 주소', { detailAddress: '', detailAddressDetail: '' }],
    ],
    markedLabels: [
      '성명',
      '성별 및 생년월일',
      '연락처',
      '이메일',
      '현재 학교 재학 여부',
      '소속',
      '자택 주소지',
    ],
    markedSections: [],
  },
  {
    type: '관리자',
    user: ADMIN,
    entry: 'admin',
    clear: PERSON_CLEAR,
    missing: [['성별', { gender: undefined }]],
    markedLabels: ['성명', '성별 및 생년월일', '연락처', '이메일'],
    markedSections: [],
  },
  {
    type: '강사',
    user: INSTRUCTOR,
    entry: 'instructor',
    clear: [...INSTRUCTOR_CLEAR, ['소속', input('소속')]],
    missing: INSTRUCTOR_MISSING,
    markedLabels: [],
    markedSections: ['기본 정보', '학력사항', '경력사항'],
  },
  {
    type: '교사 겸 강사',
    user: DUAL,
    entry: 'instructor',
    clear: INSTRUCTOR_CLEAR,
    missing: [
      ...INSTRUCTOR_MISSING,
      [
        '소속 학교',
        {
          affiliation: '',
          instructorCmsProfile: {
            ...CMS_PROFILE,
            memberType: 'SCHOOL_TEACHER',
            affiliation: { organizationNames: [] },
          },
        },
      ],
    ],
    markedLabels: [],
    markedSections: ['기본 정보', '학력사항', '경력사항'],
  },
]

beforeEach(() => {
  setCmsAlertModalListener({
    showAlert: options => alertTitles.push(options.title),
    closeAlert: () => {},
  })
  patchUserBasicInfo.mockReset()
  patchUserBasicInfo.mockImplementation(async (_id: string, patch: object) => ({
    ...INDIVIDUAL,
    ...patch,
  }))
  useUserStore.setState({ patchUserBasicInfo } as never)
  useAuthStore.setState({
    user: { id: 'master', role: 'ADMIN', roleCode: 'MASTER', adminLevel: 'MASTER' },
  } as never)
})
afterEach(() => {
  cleanup()
  setCmsAlertModalListener(null)
})

describe.each(TYPES)('회원 상세 정보 수정 필수 항목 — $type', spec => {
  it('모두 채워져 있으면 저장된다', async () => {
    await openEdit(spec.user, spec.entry)
    expect(await save()).toBe('saved')
  }, 30_000)

  it('필수 칸을 하나라도 지우면 저장을 막는다', async () => {
    const leaked: string[] = []
    await openEdit(spec.user, spec.entry)
    for (const [label, find, value = ''] of spec.clear) {
      const el = find() as HTMLInputElement
      const previous = el.value
      expect(previous, `「${label}」 처음 값`).not.toBe('')
      fireEvent.change(el, { target: { value } })
      if ((await save()) === 'saved') {
        leaked.push(label)
        await openEdit(spec.user, spec.entry)
      } else {
        fireEvent.change(find(), { target: { value: previous } })
      }
    }
    expect(leaked, '비웠는데도 저장된 항목').toEqual([])
    // 되돌린 뒤에는 저장된다 — 위 차단이 다른 칸 때문이 아니었음을 확인
    expect(await save()).toBe('saved')
  }, 60_000)

  it.each(spec.missing)('「%s」이(가) 비어 있으면 저장을 막는다', async (_label, patch) => {
    await openEdit({ ...spec.user, ...patch } as DetailUser, spec.entry)
    expect(await save()).toBe('blocked')
  }, 30_000)

  it('화면의 필수 표시(*)가 위 목록과 같다', async () => {
    await openEdit(spec.user, spec.entry)
    const marked = [...document.querySelectorAll('.detail-info-form__field-label')]
      .filter(el => el.querySelector('.detail-info-form__field-required'))
      .map(el => el.textContent?.replace('*', '').trim())
    expect(marked).toEqual(spec.markedLabels)
    const sections = [
      ...document.querySelectorAll(
        [
          '.user-basic-info-section--required-title',
          '.instructor-register-education',
          '.instructor-register-career',
        ]
          .map(selector => `${selector} > .detail-info-form__header .detail-info-form__title`)
          .join(',')
      ),
    ].map(el => el.textContent?.trim())
    expect(sections).toEqual(spec.markedSections)
  }, 30_000)
})
