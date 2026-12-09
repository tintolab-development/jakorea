/**
 * 홈 실제 컴포넌트의 수정 전/후 화면 비교. 격리된 로컬 CI에서만 실행한다.
 * 동일 공개 API fixture, 동일 브라우저/뷰포트/폰트/모션 조건을 사용한다.
 * 외부 요청은 차단하며 QA·운영 데이터나 인증을 사용하지 않는다.
 */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const platformDir = fileURLToPath(new URL('../', import.meta.url))
const requireCms = createRequire(path.resolve(platformDir, '../cms/package.json'))
const { chromium } = requireCms('@playwright/test')
const phase = process.argv[2]
assert.ok(phase === 'baseline' || phase === 'candidate', 'baseline 또는 candidate 지정')
assert.ok(process.env.HOME_TEXT_VISUAL_DIR, '격리된 결과 디렉터리 필요')
const output = path.resolve(process.env.HOME_TEXT_VISUAL_DIR)
const origin = 'http://127.0.0.1:4179'
process.chdir(platformDir)
Object.assign(process.env, {
  VITE_API_BASE_URL: origin,
  VITE_HOMEPAGE_API_BASE_URL: origin,
  VITE_API_SERVER: 'http://127.0.0.1:1',
  VITE_HOMEPAGE_API_SERVER: 'http://127.0.0.1:1',
  VITE_OAUTH_BACKEND_ORIGIN: origin,
  VITE_PLATFORM_PUBLIC_ORIGIN: origin,
})
await mkdir(path.join(output, phase), { recursive: true })

const defaultBottom = '학생들이 스스로 미래를 설계하도록\n전국 200여개 지역의 JA 네트워크가 함께합니다'
const fourLineBottom = '학생들이\n스스로 미래를 설계하도록\n전국 200여개 지역의\nJA 네트워크가 함께합니다'
const customBottom = '첫 번째 줄\n두 번째 줄\n세 번째 줄\n네 번째 줄\n다섯 번째 줄'
const normalHero = {
  id: 101,
  displayOrder: 1,
  topText: 'JA KOREA',
  mainTitle: '청소년의 가능성이\n더 넓은 세상과 만납니다',
  bottomText: '학생들이 멘토와 연결되어 미래를 설계합니다.',
  linkUrl: 'https://example.invalid/hero',
}
const fixture = {
  heroes: [normalHero],
  stripBanners: [{ id: 1, displayOrder: 1, bannerText: '경제교육 봉사자 모집 중' }],
  popups: [],
  socialLinks: [],
  sponsors: [],
  education: { title: '교육 프로그램' },
  impact: { title: '임팩트 스토리' },
  performance: {
    title: '실적 및 성과 회귀 검증',
    networkDistributionCount: 200,
    partnerOrganizationCount: 1000,
    educatorCount: 3000,
    youthBeneficiaryCount: 90000,
    bottomText: defaultBottom,
  },
}
const stableCases = [
  { name: 'default', data: fixture, bottom: defaultBottom, emphasized: 2 },
  { name: 'custom', data: { ...fixture, performance: { ...fixture.performance, bottomText: customBottom } }, bottom: customBottom, emphasized: 0 },
  { name: 'fallback', data: null, bottom: defaultBottom, emphasized: 2 },
]
const changedCases = [
  { name: 'empty-hero', data: { ...fixture, heroes: [{ ...normalHero, topText: null, mainTitle: ' ', bottomText: '' }] }, bottom: defaultBottom, emphasized: 2, hero: 'empty' },
  { name: 'partial-hero', data: { ...fixture, heroes: [{ ...normalHero, topText: '', bottomText: null }] }, bottom: defaultBottom, emphasized: 2, hero: 'partial' },
  { name: 'four-lines', data: { ...fixture, performance: { ...fixture.performance, bottomText: fourLineBottom } }, bottom: fourLineBottom, emphasized: 2 },
]
const viewports = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 900 },
  { width: 1600, height: 1000 },
  { width: 1920, height: 1080 },
]

async function captureStable(locator, file) {
  let previous = await locator.screenshot({ animations: 'disabled', caret: 'hide', timeout: 30000 })
  for (let i = 0; i < 3; i++) {
    const current = await locator.screenshot({ animations: 'disabled', caret: 'hide', timeout: 30000 })
    if (current.equals(previous)) {
      await writeFile(file, current)
      return current
    }
    previous = current
  }
  throw new Error('화면 캡처가 안정화되지 않음: ' + file)
}

async function verifyCase(browser, viewport, testCase, compare) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, reducedMotion: 'reduce',
    locale: 'ko-KR', timezoneId: 'Asia/Seoul', serviceWorkers: 'block',
  })
  try {
    const page = await context.newPage()
    let mainRequests = 0
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.origin === origin && url.pathname === '/api/public/main') {
        mainRequests++
        if (testCase.data) {
          return route.fulfill({ status: 200, json: testCase.data })
        }
        return route.fulfill({ status: 503, json: { message: 'isolated fallback fixture' } })
      }
      if (url.origin === origin && !url.pathname.startsWith('/api/')) return route.continue()
      if (url.origin === origin) return route.fulfill({ status: 503, json: { message: 'isolated' } })
      return route.abort('blockedbyclient')
    })
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 90000 })
    const hero = page.locator('[data-home-hero]')
    const performanceTitle = testCase.data?.performance.title ?? '함께 만들어온 배움의 여정'
    const section = page.getByRole('heading', { name: performanceTitle, exact: true })
      .locator('xpath=ancestor::section[1]')
    await section.waitFor({ state: 'visible', timeout: 90000 })
    await hero.locator('img').first().waitFor({ state: 'visible', timeout: 90000 })
    await page.waitForFunction(() => {
      const image = document.querySelector('[data-home-hero] img')
      return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0
    }, undefined, { timeout: 60000 })
    await page.evaluate(async () => { await document.fonts.ready })
    await section.getByText('90,000', { exact: true }).waitFor({ state: 'visible', timeout: 30000 })
    assert.ok(mainRequests > 0, '실제 홈 공개 API 요청 확인 필요')

    const copy = section.locator('p').last()
    assert.equal(await copy.innerText(), testCase.bottom, '관리자 문구와 줄바꿈')
    assert.equal(await copy.locator('strong').count(), testCase.emphasized, '기존 강조 요소 수')
    if (testCase.hero === 'empty') {
      assert.equal(await hero.locator('h1, p').count(), 0, '빈 문구 요소 비노출')
      assert.equal(await hero.getByRole('link', { name: '배너 바로가기', exact: true }).count(), 1)
    } else {
      assert.equal(await hero.locator('h1').innerText(), normalHero.mainTitle)
      if (testCase.hero === 'partial') {
        assert.equal(await hero.locator('p').count(), 0, '부분 미입력 요소 비노출')
      } else {
        assert.equal(await hero.locator('p').count(), 2)
      }
    }

    const button = hero.getByRole('button', { name: '배너 자동 재생 일시정지', exact: true })
    await button.waitFor({ state: 'visible' })
    const heroBox = await hero.boundingBox()
    const buttonBox = await button.boundingBox()
    assert.ok(heroBox && buttonBox && buttonBox.y >= heroBox.y && buttonBox.y + buttonBox.height <= heroBox.y + heroBox.height, '재생 버튼이 히어로 밖으로 밀리지 않아야 함')
    const key = testCase.name + '-' + viewport.width
    for (const [name, locator] of [['hero', hero], ['achievement', section]]) {
      const file = key + '-' + name + '.png'
      const image = await captureStable(locator, path.join(output, phase, file))
      if (compare) {
        const baseline = await readFile(path.join(output, 'baseline', file))
        assert.ok(image.equals(baseline), '정상 화면 픽셀 변경: ' + file)
      }
    }
    console.log('HOME_TEXT_VISUAL=PASS|' + phase + '|' + key + '|UNCHANGED=' + compare)
  } finally {
    await context.close()
  }
}

let server
let browser
try {
  server = await createServer({
    root: platformDir,
    configFile: path.join(platformDir, 'vite.config.ts'),
    server: { host: '127.0.0.1', port: 4179, strictPort: true },
    clearScreen: false,
  })
  await server.listen()
  browser = await chromium.launch({ headless: true })
  for (const viewport of viewports) {
    for (const testCase of stableCases) {
      await verifyCase(browser, viewport, testCase, phase === 'candidate')
    }
    if (phase === 'candidate') {
      for (const testCase of changedCases) await verifyCase(browser, viewport, testCase, false)
    }
  }
  console.log('HOME_TEXT_VISUAL_PHASE=PASS|' + phase)
} finally {
  await browser?.close()
  await server?.close()
}
