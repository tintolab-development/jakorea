// @vitest-environment jsdom
/**
 * 회원 신규 등록 창 — 필수 항목 제출 차단 (회원·관리자·강사·교사·학교 × 모든 필수 항목).
 *
 * 검사 함수가 아니라 실제 등록 창의 [신규 등록] 버튼을 눌러 등록 요청이 나가는지로 확인한다.
 * 검색 창·날짜 선택처럼 팝업으로만 고르는 값이 있어, 입력은 화면에 연결된 폼에 직접 넣는다.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { Form, type FormInstance } from 'antd'
import dayjs from 'dayjs'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SchoolRegisterModal } from '@/features/school/ui/school-register-modal'
import { AdminRegisterModal } from '@/features/user/shared/ui/admin-register-modal'
import { InstructorRegisterModal } from '@/features/user/shared/ui/instructor-register-modal'
import { MemberRegisterModal } from '@/features/user/shared/ui/member-register-modal'
import { REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE } from '@/shared/constants/messages'
import { setCmsAlertModalListener } from '@/shared/ui/cms-alert-modal-api'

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

type Values = Record<string, unknown>
type Submit = (...args: unknown[]) => Promise<void>

const PERSON = {
  name: '김제이',
  gender: 'male',
  birthDate: '1990.09.15',
  contact: '010-1234-5678',
}
const PERSON_BLANK: Values = { name: '', gender: undefined, birthDate: '', contact: '', email: '' }

const MEMBER: Values = {
  ...PERSON,
  email: 'kim@example.com',
  schoolEnrollmentStatus: 'enrolled',
  schoolName: '제이고등학교',
  schoolProvider: 'NEIS',
  schoolExternalCode: '7010001',
  schoolEducationOfficeCode: 'B10',
  schoolRegionSido: '서울',
  grade: '1학년',
  address: '서울 강서구 마곡중앙로 171',
  detailAddress: '714호',
  consentTermsOfService: 'agree',
  consentPersonalInfo: 'agree',
}
const ADMIN: Values = {
  ...PERSON,
  email: 'kim@jakorea.org',
  permissionType: 'partner',
  consentTermsOfService: 'agree',
  consentPersonalInfo: 'agree',
  consentMfaSetup: 'agree',
}
const EDUCATION_ROW = {
  schoolName: '제이대학교',
  major: '교육학',
  admitYear: dayjs('2009-03-01'),
  gradYear: dayjs('2013-02-01'),
}
const CAREER_ROW = {
  companyName: '제이회사',
  roleName: '강의',
  periodStart: dayjs('2013-03-01'),
  periodEnd: dayjs('2020-02-01'),
  currentlyEmployed: false,
}
const INSTRUCTOR: Values = {
  ...PERSON,
  email: 'kim@example.com',
  memberType: 'general',
  affiliationName: '제이코리아',
  affiliationNone: false,
  instructorCareer: '3년',
  isBusinessIncome: 'no',
  homeAddress: '서울 강서구 마곡중앙로 171',
  homeAddressDetail: '714호',
  oneLineIntro: '안녕하세요',
  consentTermsOfService: 'agree',
  consentPersonal: 'agree',
  eduSchoolType: 'college4',
  eduStatus: 'graduated',
  educationDetailKeys: ['college4'],
  college4Rows: [EDUCATION_ROW],
  careerLevel: 'experienced',
  careers: [CAREER_ROW],
}
const TEACHER: Values = {
  ...INSTRUCTOR,
  memberType: 'school_teacher',
  schoolName: '제이고등학교',
  employmentStatus: 'ACTIVE',
  consentTeacherInfo: 'agree',
}
const SCHOOL: Values = {
  institutionName: '제이고등학교',
  roadAddress: '서울 강서구 마곡중앙로 171',
  detailAddress: '본관',
}

const each = (values: Values) =>
  Object.entries(values).map(([key, blank]) => [key, { [key]: blank }] as const)
const row = (listKey: string, base: Values, blanks: Values) =>
  Object.entries(blanks).map(
    ([key, blank]) => [`${listKey}.${key}`, { [listKey]: [{ ...base, [key]: blank }] }] as const
  )
const INSTRUCTOR_COMMON_BLANKS = [
  ...each({
    ...PERSON_BLANK,
    memberType: undefined,
    instructorCareer: '',
    isBusinessIncome: undefined,
    homeAddress: '',
    homeAddressDetail: '',
    oneLineIntro: '',
    consentTermsOfService: undefined,
    consentPersonal: undefined,
    eduSchoolType: '',
    eduStatus: '',
    careerLevel: undefined,
  }),
  ...row('college4Rows', EDUCATION_ROW, { schoolName: '', major: '', admitYear: null, gradYear: null }),
  ...row('careers', CAREER_ROW, { companyName: '', roleName: '', periodStart: null, periodEnd: null }),
]

const TYPES: ReadonlyArray<{
  type: string
  modal: (onSubmit: Submit) => ReactElement
  complete: Values
  blanks: ReadonlyArray<readonly [string, Values]>
}> = [
  {
    type: '회원',
    modal: onSubmit => <MemberRegisterModal open onClose={() => {}} onSubmit={onSubmit} />,
    complete: MEMBER,
    blanks: each({
      ...PERSON_BLANK,
      schoolEnrollmentStatus: undefined,
      schoolName: '',
      grade: '',
      address: '',
      detailAddress: '',
      consentTermsOfService: undefined,
      consentPersonalInfo: undefined,
    }),
  },
  {
    type: '관리자',
    modal: onSubmit => <AdminRegisterModal open onClose={() => {}} onSubmit={onSubmit} />,
    complete: ADMIN,
    blanks: each({
      ...PERSON_BLANK,
      permissionType: undefined,
      consentTermsOfService: undefined,
      consentPersonalInfo: undefined,
      consentMfaSetup: undefined,
    }),
  },
  {
    type: '강사',
    modal: onSubmit => <InstructorRegisterModal open onClose={() => {}} onSubmit={onSubmit} />,
    complete: INSTRUCTOR,
    blanks: [...INSTRUCTOR_COMMON_BLANKS, ...each({ affiliationName: '' })],
  },
  {
    type: '교사',
    modal: onSubmit => <InstructorRegisterModal open onClose={() => {}} onSubmit={onSubmit} />,
    complete: TEACHER,
    blanks: [
      ...INSTRUCTOR_COMMON_BLANKS,
      ...each({ schoolName: '', employmentStatus: '', consentTeacherInfo: undefined }),
    ],
  },
  {
    type: '학교',
    modal: onSubmit => <SchoolRegisterModal open onClose={() => {}} onSubmit={onSubmit} />,
    complete: SCHOOL,
    blanks: each({ institutionName: '', roadAddress: '' }),
  },
]

const alertTitles: string[] = []
let forms: FormInstance[] = []
const originalUseForm = Form.useForm

beforeEach(() => {
  forms = []
  vi.spyOn(Form, 'useForm').mockImplementation(((instance?: FormInstance) => {
    const result = originalUseForm(instance)
    if (!forms.includes(result[0])) forms.push(result[0])
    return result
  }) as typeof Form.useForm)
  setCmsAlertModalListener({
    showAlert: options => alertTitles.push(options.title),
    closeAlert: () => {},
  })
})
afterEach(() => {
  cleanup()
  setCmsAlertModalListener(null)
  vi.restoreAllMocks()
})

/** 화면에 실제로 연결된 등록 폼 */
function registerForm(key: string): FormInstance {
  const form = forms.filter(item => key in (item.getFieldsValue() as Values)).at(-1)
  if (!form) throw new Error('등록 폼이 화면에 없습니다')
  return form
}

async function fill(key: string, values: Values) {
  // 재학 여부·회원 유형·경력 구분을 바꾸면 딸린 칸이 새로 나오며 초기화되므로 한 번 더 채운다
  for (let i = 0; i < 2; i += 1) {
    await act(async () => registerForm(key).setFieldsValue(values))
  }
}

describe.each(TYPES)('신규 등록 필수 항목 — $type', spec => {
  it('하나라도 비면 등록을 막고, 모두 채우면 등록된다', async () => {
    const onSubmit = vi.fn<Submit>(async () => {})
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>{spec.modal(onSubmit)}</MemoryRouter>
      </QueryClientProvider>
    )
    const firstKey = Object.keys(spec.complete)[0]!
    const submit = async () => {
      alertTitles.length = 0
      onSubmit.mockClear()
      const button = [...document.querySelectorAll('button')].find(
        el => el.textContent === '신규 등록'
      )!
      fireEvent.click(button)
      await waitFor(() =>
        expect(alertTitles.length + onSubmit.mock.calls.length).toBeGreaterThan(0)
      )
      return onSubmit.mock.calls.length > 0 ? '등록됨' : alertTitles[0]
    }

    const wrong: string[] = []
    for (const [label, blank] of spec.blanks) {
      await fill(firstKey, spec.complete)
      await act(async () => registerForm(firstKey).setFieldsValue(blank))
      const result = await submit()
      if (result !== REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE) wrong.push(`${label}: ${result}`)
    }
    expect(wrong, '비웠는데 필수 안내로 막히지 않은 항목').toEqual([])

    await fill(firstKey, spec.complete)
    expect(await submit()).toBe('등록됨')
  }, 60_000)
})
