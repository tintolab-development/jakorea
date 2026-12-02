import { expect, test, type Page, type Route } from '@playwright/test'
import { installIsolatedRegistrationNetwork } from './install-isolated-network'
import { deepMerge } from './general-detail-mock'

/**
 * STEP 4.2 PHASE 2 — Gemini 모집 저장은 전용 Hook(`updateGeminiRecruitmentRemote`)을 쓴다.
 * 일반 프로그램 overlay 제거 경로를 타지 않아야 한다.
 */
const PROGRAM_ID = 88001
const LIST_PATH = '/programs/gemini/visiting-training'
const DETAIL_PATH = `${LIST_PATH}?recruitmentId=${PROGRAM_ID}`
const API_PREFIX = '/api/admin/gemini/trainings/recruitments'

function parseJson(v: unknown): Record<string, any> {
  if (v == null) return {}
  if (typeof v === 'string') {
    try {
      const parsed = JSON.parse(v)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch {
      return {}
    }
  }
  return typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : {}
}

function seedDetail() {
  return {
    programId: PROGRAM_ID,
    programCode: 'GEMINI-ISO-88001',
    programType: 'GEMINI_TRAINING',
    draftStatus: 'PUBLISHED',
    id: PROGRAM_ID,
    title: '격리 Gemini 모집',
    nameKo: '격리 Gemini 모집',
    description: '기존 프로그램 설명',
    applicationStartDate: '2027-03-01',
    applicationEndDate: '2027-03-31',
    trainingRequestStartDate: '2027-04-01',
    trainingRequestEndDate: '2027-04-30',
    businessStartDate: '2027-03-01',
    businessEndDate: '2027-04-30',
    minimumParticipantCount: 20,
    targetLevels: ['adult'],
    recruitmentTargetDetail: '기존 상세 대상',
    educationForm: 'offline',
    educationStructure: 'SCHEDULE',
    contactName: '연수팀',
    contactPhone: '02-0000-0000',
    contactEmail: 'gemini-iso@jakorea.org',
    remarks: '기존 비고',
    otherMatters: '기존 비고',
    recruitmentGuide: '기존 모집 안내',
    applicationMethod: '온라인 신청',
    learningSupportContent: '기존 학습 지원',
    additionalContentHtml: '기존 추가',
    attachmentFileNames: [],
    createdAt: '2027-01-01T00:00:00.000Z',
    createdByName: '격리 E2E 관리자',
    updatedAt: '2027-01-02T00:00:00.000Z',
    updatedByName: '격리 E2E 관리자',
  }
}

async function installGeminiRecruitMock(page: Page) {
  const detail = seedDetail()
  let sidecar = {
    geminiRecruitment: {
      title: detail.nameKo,
      notes: detail.remarks,
      educationForm: detail.educationForm,
      educationTargetDetail: detail.recruitmentTargetDetail,
      keepUnknown: 'sidecar-keep',
    },
  }
  const mutations: Array<{ method: string; path: string; body: any }> = []

  await page.route(`**/api/admin/gemini/trainings/**`, async (route: Route) => {
    const req = route.request()
    const url = new URL(req.url())
    const method = req.method()
    const pathname = url.pathname
    if (method === 'GET' && pathname === API_PREFIX) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          content: [
            {
              programId: PROGRAM_ID,
              programType: 'GEMINI_TRAINING',
              nameKo: detail.nameKo,
              draftStatus: detail.draftStatus,
              applicationStartDate: detail.applicationStartDate,
              applicationEndDate: detail.applicationEndDate,
              trainingRequestStartDate: detail.trainingRequestStartDate,
              trainingRequestEndDate: detail.trainingRequestEndDate,
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
        }),
      })
      return
    }
    if (method === 'GET' && pathname === `${API_PREFIX}/${PROGRAM_ID}`) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(detail),
      })
      return
    }
    if (method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ content: [], items: [], page: 0, size: 20, totalElements: 0 }),
      })
      return
    }
    let body: any = null
    try {
      body = req.postDataJSON()
    } catch {
      body = req.postData()
    }
    mutations.push({ method, path: pathname, body })
    if (method === 'PATCH' && pathname === `${API_PREFIX}/${PROGRAM_ID}/info` && body && typeof body === 'object') {
      sidecar = deepMerge(sidecar, parseJson(body.serviceDetailJson))
      const persist = parseJson(body.serviceDetailJson).geminiRecruitment ?? {}
      if (typeof body.title === 'string') detail.nameKo = body.title
      if (body.recruitmentTargetDetail !== undefined || persist.educationTargetDetail !== undefined) {
        detail.recruitmentTargetDetail = body.recruitmentTargetDetail ?? persist.educationTargetDetail
      }
      if (body.educationForm !== undefined) detail.educationForm = body.educationForm
      if (body.applicationStartDate !== undefined) detail.applicationStartDate = body.applicationStartDate
      if (body.applicationEndDate !== undefined) detail.applicationEndDate = body.applicationEndDate
      if (body.description !== undefined) detail.description = body.description
      if (body.otherMatters !== undefined) {
        detail.otherMatters = body.otherMatters
        detail.remarks = body.otherMatters
      }
      detail.updatedAt = new Date().toISOString()
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id: PROGRAM_ID, title: detail.nameKo, programType: 'GEMINI_TRAINING' }),
    })
  })

  return {
    mutations,
    getDetail: () => detail,
    getSidecar: () => sidecar,
  }
}

/** Record startup evidence without logging credentials, headers or request bodies. */
function collectGeminiBrowserDiagnostics(page: Page) {
  const failures: string[] = []
  const pageErrors: string[] = []
  let localResponses = 0
  page.on('response', response => {
    const url = new URL(response.url())
    if (url.hostname !== '127.0.0.1') return
    localResponses += 1
    if (response.status() >= 400) failures.push(`HTTP ${response.status()} ${url.pathname}`)
  })
  page.on('requestfailed', request => {
    const url = new URL(request.url())
    if (url.hostname === '127.0.0.1') failures.push(`${request.failure()?.errorText ?? 'failed'} ${url.pathname}`)
  })
  page.on('pageerror', error => pageErrors.push(error.name))
  return (phase: string) => {
    console.log('JA45_BROWSER_DIAGNOSTICS|' + JSON.stringify({
      phase, pathname: new URL(page.url()).pathname, localResponses,
      failures: failures.slice(-30), pageErrors: pageErrors.slice(-15),
    }))
  }
}

// Gate cold startup separately from the timed feature assertions. The same route and
// mock fixtures must render successfully in a disposable context before testing.
// No feature-test retry, skip or shared browser state is introduced.
test.beforeAll(async ({ browser }, testInfo) => {
  testInfo.setTimeout(270_000)
  const baseURL = testInfo.project.use.baseURL
  if (!baseURL || !/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL)) {
    throw new Error('JA-45 browser warmup requires the isolated loopback server')
  }
  const context = await browser.newContext({ baseURL, serviceWorkers: 'block' })
  try {
    const page = await context.newPage()
    const report = collectGeminiBrowserDiagnostics(page)
    try {
      await page.clock.setFixedTime(new Date('2027-02-01T12:00:00+09:00'))
      await installIsolatedRegistrationNetwork(page)
      const { mutations } = await installGeminiRecruitMock(page)
      const response = await page.goto(DETAIL_PATH, { waitUntil: 'commit', timeout: 45_000 })
      expect(response?.ok(), 'isolated CMS document response').toBe(true)
      await expect(page.getByRole('navigation', { name: '찾아가는 연수 상세 메뉴' })).toBeVisible({ timeout: 170_000 })
      await expect(page.getByText('기존 상세 대상').first()).toBeVisible({ timeout: 20_000 })
      expect(mutations).toEqual([])
      console.log('JA45_BROWSER_COLD_START=PASS|TARGET=LOCAL_MOCK|WRITES=0')
    } catch (error) {
      report('cold-start')
      throw error
    }
  } finally {
    await context.close()
  }
})

const browserReports = new WeakMap<Page, (phase: string) => void>()

test.beforeEach(async ({ page }) => {
  browserReports.set(page, collectGeminiBrowserDiagnostics(page))
})

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) browserReports.get(page)?.('functional')
})

async function dismissSaved(page: Page) {
  const saved = page.getByRole('dialog').filter({ hasText: /수정 완료|수정되었습니다/ })
  if (await saved.first().isVisible().catch(() => false)) {
    await saved.getByRole('button', { name: '확인' }).first().click()
  }
}

test('Gemini 모집정보 1필드 수정 저장: 전용 PATCH·sidecar 유지·기간/교육형태 유지', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-02-01T12:00:00+09:00'))
  await installIsolatedRegistrationNetwork(page)
  const { mutations, getDetail, getSidecar } = await installGeminiRecruitMock(page)
  await page.goto(DETAIL_PATH, { waitUntil: 'commit' })
  await expect(page.getByRole('navigation', { name: '찾아가는 연수 상세 메뉴' })).toBeVisible({
    timeout: 45_000,
  })
  await expect(page.getByText('기존 상세 대상').first()).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: '정보 수정' }).first().click()
  await expect(page).toHaveURL(/edit=info/, { timeout: 15_000 })
  const input = page.getByPlaceholder('상세 교육 대상을 입력해 주세요').first()
  await input.fill('GEMINI 상세 대상 수정')
  await expect(input).toHaveValue('GEMINI 상세 대상 수정')
  const before = mutations.length
  await page.getByRole('button', { name: '저장', exact: true }).first().click()
  await expect
    .poll(() => mutations.slice(before).some(m => m.method === 'PATCH'), { timeout: 30_000 })
    .toBeTruthy()
  await dismissSaved(page)

  const patches = mutations.slice(before).filter(m => m.method === 'PATCH')
  expect(patches.map(p => p.path)).toEqual([`${API_PREFIX}/${PROGRAM_ID}/info`])
  const body = patches[0].body as Record<string, any>
  expect(JSON.stringify(body)).toContain('GEMINI 상세 대상 수정')
  expect(body.educationForm, '교육 형태 불필요 변경 없음').toBe('offline')
  expect(String(body.applicationStartDate ?? '')).toContain('2027-03-01')
  expect(String(body.applicationEndDate ?? '')).toContain('2027-03-31')
  const sdj = parseJson(body.serviceDetailJson)
  expect(sdj.geminiRecruitment, 'geminiRecruitment sidecar 전송').toBeTruthy()
  expect(sdj.registration?.overlay, '일반 overlay 제거 경로를 Gemini에 적용하지 않음').toBeUndefined()

  const after = getDetail()
  expect(after.recruitmentTargetDetail).toBe('GEMINI 상세 대상 수정')
  expect(after.educationForm).toBe('offline')
  expect(after.applicationStartDate).toBe('2027-03-01')
  expect(after.description).toBe('기존 프로그램 설명')
  expect(getSidecar().geminiRecruitment.keepUnknown).toBe('sidecar-keep')

  await page.goto(DETAIL_PATH)
  await expect(page.getByText('GEMINI 상세 대상 수정').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('기존 프로그램 설명').first()).toBeVisible()
})

test('JA-45 Gemini 연수 시작일 정보 수정 버튼 차단 및 API 미호출', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-04-01T00:00:00+09:00'))
  await installIsolatedRegistrationNetwork(page)
  const { mutations } = await installGeminiRecruitMock(page)
  const writes: string[] = []
  page.on('request', request => {
    const pathname = new URL(request.url()).pathname
    if (['PATCH', 'PUT', 'DELETE'].includes(request.method()) &&
        (pathname.startsWith(API_PREFIX) || pathname.startsWith('/api/admin/programs/'))) {
      writes.push(request.method() + ' ' + pathname)
    }
  })
  await page.goto(DETAIL_PATH)
  await expect(page.getByRole('navigation', { name: '찾아가는 연수 상세 메뉴' })).toBeVisible()
  await expect(page.getByText('기존 상세 대상').first()).toBeVisible()
  await page.getByRole('button', { name: '정보 수정' }).first().click()
  await expect(page.getByText('모집 정보 수정 불가 안내', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('모집 시작 이후에는 모집 정보를 수정할 수 없습니다.', { exact: true }).first()).toBeVisible()
  await expect(page).not.toHaveURL(/edit=info/)
  expect(mutations).toEqual([])
  expect(writes).toEqual([])
})

test('JA-45 Gemini 직접 수정 URL 접근도 시작일 이후 읽기 전용', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-04-02T12:00:00+09:00'))
  await installIsolatedRegistrationNetwork(page)
  const { mutations } = await installGeminiRecruitMock(page)
  await page.goto(DETAIL_PATH + '&edit=info')
  await expect(page.getByRole('navigation', { name: '찾아가는 연수 상세 메뉴' })).toBeVisible()
  await expect(page.getByText('기존 상세 대상').first()).toBeVisible()
  await expect(page.getByPlaceholder('상세 교육 대상을 입력해 주세요')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '저장', exact: true })).toHaveCount(0)
  expect(mutations).toEqual([])
})
