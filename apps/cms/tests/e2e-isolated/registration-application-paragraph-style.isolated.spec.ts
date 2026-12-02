import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import {
  GeneralProgramRegistrationPage,
  REGISTRATION_CASES,
} from '../e2e/pages/general-program-registration.page'
import { UjatProgramRegistrationPage } from '../e2e/pages/ujat-program-registration.page'
import {
  ISOLATED_GENERAL_FIXTURE,
  assertIsolatedNetwork,
  installIsolatedRegistrationNetwork,
} from './install-isolated-network'

const CARD = '.paragraph-card--registration-application'
const DESCRIPTION = '.paragraph-card__description-block .paragraph-input--description'
const ACTIVE = /(?:^|\s)paragraph-card--active(?:\s|$)/

async function selectCard(card: Locator) {
  await card.scrollIntoViewIfNeeded()
  // Click the card's padding, never a drag handle, a locked cell or an input.
  await card.click({ position: { x: 8, y: 8 } })
  await expect(card).toHaveClass(ACTIVE)
}

function descriptionInput(card: Locator) {
  return card.locator(`${DESCRIPTION}.paragraph-input--edit .ant-input`)
}

async function snapshot(card: Locator, edit: boolean, filled: boolean) {
  return card.evaluate((element, { edit, filled, description }) => {
    const root = element as HTMLElement
    const desc = root.querySelector(description)
    const text = desc?.querySelector(
      edit ? '.ant-input' : filled ? '.paragraph-input__view-text' : '.paragraph-input__placeholder'
    )
    const row = desc?.querySelector('.paragraph-input__row')
    const header = root.querySelector('.paragraph-card__header')
    const body = root.querySelector('.paragraph-card__slot')
    const footer = root.querySelector('.paragraph-card__footer')
    if (!text || !row || !header || !body) throw new Error('Missing real paragraph geometry')
    const cardRect = root.getBoundingClientRect()
    const relative = (node: Element) => {
      const r = node.getBoundingClientRect()
      return { x: r.x - cardRect.x, y: r.y - cardRect.y, width: r.width, height: r.height }
    }
    const style = getComputedStyle(text, edit && !filled ? '::placeholder' : null)
    let opacity = Number(style.opacity)
    if (!edit || !filled) {
      let node: Element | null = edit ? text : text.parentElement
      while (node && node !== root) {
        opacity *= Number(getComputedStyle(node).opacity)
        node = node.parentElement
      }
    }
    const cardStyle = getComputedStyle(root)
    return {
      height: cardRect.height,
      width: cardRect.width,
      header: relative(header),
      row: relative(row),
      body: relative(body),
      footer: footer ? relative(footer) : null,
      color: style.color,
      textFillColor: style.webkitTextFillColor,
      opacity,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      // Chromium single-line input ::placeholder reports 'normal' even when the host
      // input has the same explicit line-height as the view text. Compare the real line box.
      lineHeight: getComputedStyle(text).lineHeight,
      stroke: cardStyle.borderTopColor,
      borderWidth: cardStyle.borderTopWidth,
      shadow: cardStyle.boxShadow,
    }
  }, { edit, filled, description: DESCRIPTION })
}

type Snapshot = Awaited<ReturnType<typeof snapshot>>

function expectSameLayout(before: Snapshot, after: Snapshot) {
  // Fractional device-pixel rounding is allowed; an actual 2px border or footer jump is not.
  for (const key of ['height', 'width'] as const) {
    expect(Math.abs(before[key] - after[key]), key).toBeLessThanOrEqual(1)
  }
  for (const key of ['header', 'row', 'body', 'footer'] as const) {
    const a = before[key]
    const b = after[key]
    if (!a || !b) {
      expect(a, key).toEqual(b)
      continue
    }
    for (const axis of ['x', 'y', 'width', 'height'] as const) {
      expect(Math.abs(a[axis] - b[axis]), `${key}.${axis}`).toBeLessThanOrEqual(1)
    }
  }
  expect(after.color).toBe(before.color)
  expect(after.textFillColor).toBe(before.textFillColor)
  expect(after.opacity).toBeCloseTo(before.opacity, 3)
  expect(after.fontSize).toBe(before.fontSize)
  expect(after.fontWeight).toBe(before.fontWeight)
  expect(after.lineHeight).toBe(before.lineHeight)
  expect(after.borderWidth).toBe(before.borderWidth)
}

async function checkParagraph(page: Page, prefix: string, hasFooter: boolean) {
  const card = page.locator(`${CARD}[data-paragraph-id="${prefix}-personal-info"]`)
  const other = page.locator(`${CARD}[data-paragraph-id="${prefix}-third-party"]`)
  await expect(card).toBeVisible()
  await expect(other).toBeVisible()
  await page.evaluate(async () => { await document.fonts.ready })

  await selectCard(card)
  const input = descriptionInput(card)
  await expect(input).toBeVisible()
  // Verify empty, filled and (where this real editor supports it) multiline values.
  const values = ['', '신청 안내 문구']
  if (await input.evaluate(node => node.tagName === 'TEXTAREA')) {
    values.push('신청 안내 문구\n두 번째 줄', '신청 안내 문구\n')
  }
  let emptyColor: string | undefined
  for (const value of values) {
    await selectCard(card)
    await input.fill(value)
    await selectCard(other)
    await expect(card).not.toHaveClass(ACTIVE)
    const view = card.locator(`${DESCRIPTION}.paragraph-input--view`)
    await expect(view).toBeVisible()
    if (value) {
      await expect(view.locator('.paragraph-input__view-text')).toHaveText(value)
    } else {
      await expect(view.locator('.paragraph-input__placeholder')).toBeVisible()
    }
    const footer = card.locator('.paragraph-card__footer')
    if (hasFooter) {
      await expect(footer).toHaveAttribute('inert', '')
      await expect(footer).toHaveCSS('visibility', 'hidden')
    } else {
      await expect(footer).toHaveCount(0)
    }
    const disclaimer = card.locator('.form-editor-horizontal-table__bottom-input')
    await expect(disclaimer).toHaveClass(/paragraph-input--view/)
    await expect(disclaimer.locator('input, textarea')).toHaveCount(0)
    const disclaimerBefore = await disclaimer.evaluate(node => {
      const text = node.querySelector('.paragraph-input__view-text')
      if (!text) throw new Error('Missing disclaimer view')
      const style = getComputedStyle(text)
      return {
        text: text.textContent,
        height: node.getBoundingClientRect().height,
        color: style.color,
        fontSize: style.fontSize,
        lineHeight: style.lineHeight,
      }
    })
    const before = await snapshot(card, false, Boolean(value))
    if (!value) {
      emptyColor = before.color
    } else {
      expect(before.color).not.toBe(emptyColor)
    }
    await selectCard(card)
    await expect(other).not.toHaveClass(ACTIVE)
    await expect(input).toHaveValue(value)
    await input.focus()
    const after = await snapshot(card, true, Boolean(value))
    expectSameLayout(before, after)
    await expect(disclaimer).toHaveClass(/paragraph-input--edit/)
    const disclaimerInput = disclaimer.locator('.ant-input')
    await expect(disclaimerInput).toHaveValue(disclaimerBefore.text ?? '')
    const disclaimerAfter = await disclaimer.evaluate(node => {
      const text = node.querySelector('.ant-input')
      if (!text) throw new Error('Missing disclaimer edit')
      const style = getComputedStyle(text)
      return {
        height: node.getBoundingClientRect().height,
        color: style.color,
        fontSize: style.fontSize,
        lineHeight: style.lineHeight,
      }
    })
    expect(Math.abs(disclaimerBefore.height - disclaimerAfter.height)).toBeLessThanOrEqual(1)
    expect(disclaimerAfter.color).toBe(disclaimerBefore.color)
    expect(disclaimerAfter.fontSize).toBe(disclaimerBefore.fontSize)
    expect(disclaimerAfter.lineHeight).toBe(disclaimerBefore.lineHeight)
    expect(after.stroke).not.toBe(before.stroke)
    expect(after.shadow).not.toBe(before.shadow)
    expect(after.shadow).not.toBe('none')
    if (hasFooter) {
      await expect(footer).not.toHaveAttribute('inert', '')
      await expect(footer).toHaveCSS('visibility', 'visible')
    }
    console.log('APPLICATION_PARAGRAPH_STYLE|' + JSON.stringify({
      prefix, filled: Boolean(value), multiline: value.includes('\n'), before, after,
    }))
  }
}

test('일반 신규 등록 신청 정보: UJAT 전용 스타일 미적용', async ({ page }) => {
  test.setTimeout(360_000)
  const log = await installIsolatedRegistrationNetwork(page)
  const regCase = REGISTRATION_CASES.find(
    row => row.audience === 'organization' && row.structure === 'curriculum' && row.session === 'single'
  )
  if (!regCase) throw new Error('기관 커리큘럼 케이스 없음')
  // A cold Vite graph on a Windows runner can exceed the default 45s load timeout.
  // DOMContentLoaded + the actual registration button gate avoids waiting for unrelated assets.
  const response = await page.goto('/programs/general', { waitUntil: 'domcontentloaded', timeout: 120_000 })
  expect(response?.ok()).toBe(true)
  await expect(page.getByRole('button', { name: /신규 등록/ })).toBeVisible({ timeout: 120_000 })
  const registration = new GeneralProgramRegistrationPage(page, regCase, {
    skipOptionalUploads: true,
    safeWagePaymentItems: true,
    detailedProgramLabel: ISOLATED_GENERAL_FIXTURE.detailedProgramName,
    sponsorLabel: ISOLATED_GENERAL_FIXTURE.sponsorName,
    sponsorManagerLabel: ISOLATED_GENERAL_FIXTURE.contactName,
    paymentItemLabel: ISOLATED_GENERAL_FIXTURE.paymentItemName,
  })
  // The general wizard derives the next phase from selected participant types.
  // Do not wait for a recruitment action before the common-info fields are set.
  await page.getByRole('button', { name: /^(프로그램 )?신규 등록$/ }).click()
  await expect(page).toHaveURL(/\/programs\/general\?.*new=1/)
  await expect(page.getByText('일반 프로그램 등록', { exact: true })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: '학교/기관' }).first()).toBeVisible({ timeout: 45_000 })
  await registration.fillCommonInfo()
  await expect(page.getByRole('button', { name: '모집 정보 작성하기' })).toBeVisible({ timeout: 30_000 })
  await expect(page.locator(CARD)).toHaveCount(0)
  await registration.goToRecruitment()
  await registration.fillRecruitmentInfo()
  await expect(page.locator(CARD)).toHaveCount(0)
  await registration.goToApplication()
  await expect(page.locator('.paragraph-card[data-paragraph-id="program-application-institution-seed-personal-info"]')).toBeVisible()
  await expect(page.locator(CARD)).toHaveCount(0)
  assertIsolatedNetwork(log)
  expect(log.createProgram).toBeNull()
})

test('UJAT 신규 등록 신청 정보: 기존 액션 유지와 선택 강조·높이·색상 안정화', async ({ page }) => {
  test.setTimeout(360_000)
  const log = await installIsolatedRegistrationNetwork(page)
  const response = await page.goto('/programs/ujat', { waitUntil: 'domcontentloaded', timeout: 120_000 })
  expect(response?.ok()).toBe(true)
  await expect(page.getByRole('button', { name: /신규 등록/ })).toBeVisible({ timeout: 120_000 })
  const registration = new UjatProgramRegistrationPage(page)
  await registration.openNewRegistration()
  await expect(page.locator(CARD)).toHaveCount(0)
  await registration.goToRecruitment()
  await expect(page.locator(CARD)).toHaveCount(0)
  await registration.goToApplication()
  await checkParagraph(page, 'ujat-program-application-institution-seed', true)
  assertIsolatedNetwork(log)
  expect(log.createProgram).toBeNull()
})


/** Fast browser-only regression: load the actual source CSS, without an application or API fixture. */
test('신청 정보 CSS: 단행·다행·마무리·표 안내 44개 레이아웃 조합', async ({ page }) => {
  test.setTimeout(60_000)
  await page.route('**/*', route => route.abort())
  const styles = [
    '../../src/features/template/ui/shared/paragraph-input.css',
    '../../src/features/template/ui/paragraph/shared/paragraph-card.css',
    '../../src/features/template/ui/form-editor/form-editor-core.css',
    '../../src/features/template/ui/form-editor/form-editor-horizontal-table.css',
    '../../src/features/template/ui/form-set/payment-statement-issuance/editor.css',
    '../../src/features/template/ui/shared/form-required-incomplete.css',
    '../../src/features/template/ui/form-editor/form-editor-registration-application.css',
  ].map(file => readFileSync(new URL(file, import.meta.url), 'utf8').replace(/^@import.*$/gm, ''))
  const css = [
    '* { box-sizing: border-box; } body { margin: 0; padding: 20px; }',
    ':root { --ht-font: Pretendard, sans-serif; --ht-font-size: 16px; --ht-line-height: 150%; }',
    ...styles,
  ].join('\n')
  const escapeHtml = (value: string) =>
    value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
  const field = (
    kind: 'title' | 'description',
    value: string,
    edit: boolean,
    extra: string,
    multiline: boolean
  ) => {
    const classes = [
      'paragraph-input',
      'paragraph-input--' + kind,
      edit ? 'paragraph-input--edit' : 'paragraph-input--view',
      value.trim() && 'paragraph-input--filled',
      multiline && 'paragraph-input--description-multiline',
      extra,
    ].filter(Boolean).join(' ')
    const escaped = escapeHtml(value)
    const input = multiline
      ? '<textarea rows="1" class="ant-input" placeholder="Guide">' + escaped + '</textarea>'
      : '<input class="ant-input" placeholder="Guide" value="' + escaped + '">'
    const contents = edit
      ? '<div class="paragraph-input__shell paragraph-input__shell--focused">' + input + '</div>'
      : '<span class="paragraph-input__view-text">' +
        (value.trim() ? escaped : '<span class="paragraph-input__placeholder">Guide</span>') +
        '</span>'
    return '<div class="' + classes + '"><div class="paragraph-input__row">' +
      '<span class="paragraph-input__main">' + contents + '</span></div></div>'
  }
  const shapes = [
    { name: 'header', kind: 'description', extra: '', multiline: true },
    { name: 'single-header', kind: 'description', extra: 'paragraph-input-explanation-title', multiline: false },
    { name: 'disclaimer', kind: 'description', extra: 'form-editor-horizontal-table__bottom-input', multiline: true },
    { name: 'body', kind: 'description', extra: 'paragraph-input--explanation-body paragraph-input--explanation-body-multiline', multiline: true },
    { name: 'closing', kind: 'title', extra: 'paragraph-input--closing-body', multiline: false },
  ] as const
  let count = 0
  for (const shape of shapes) {
    const values = shape.multiline
      ? ['', 'Filled guide text', 'Long description line for wrapping. '.repeat(10),
        'First line\nSecond line', 'Final line\n', 'Final line\n\n']
      : ['', 'Filled guide text']
    for (const value of values) {
      for (const width of [360, 580]) {
        const card = (edit: boolean) => {
          const text = field(shape.kind, value, edit, shape.extra, shape.multiline)
          const header = shape.name === 'disclaimer'
            ? field('title', 'Section title', edit, '', false)
            : text
          const body = shape.name === 'disclaimer' ? text : '<div style="height:52px">Body</div>'
          return '<section class="paragraph-card form-editor-card paragraph-card--registration-application' +
            (edit ? ' paragraph-card--active' : '') + '" style="width:' + width + 'px">' +
            '<div class="paragraph-card__header">' + header + '</div>' +
            '<div class="paragraph-card__slot">' + body + '</div>' +
            '<footer class="paragraph-card__footer" ' +
            (edit ? '' : 'inert aria-hidden="true" style="visibility:hidden"') +
            '><button>Action</button></footer></section>'
        }
        await page.setContent('<style>' + css + '</style>' + card(false) + card(true))
        const pair = await page.locator('section').evaluateAll((nodes, { name, filled }) =>
          nodes.map((node, index) => {
            const root = node.querySelector(name === 'disclaimer'
              ? '.form-editor-horizontal-table__bottom-input'
              : '.paragraph-card__header .paragraph-input')
            const target = root?.querySelector(index
              ? '.ant-input'
              : filled ? '.paragraph-input__view-text' : '.paragraph-input__placeholder')
            if (!root || !target) throw new Error('Missing browser fixture')
            const style = getComputedStyle(target, index && !filled ? '::placeholder' : null)
            const cardStyle = getComputedStyle(node)
            return {
              height: node.getBoundingClientRect().height,
              fieldHeight: root.getBoundingClientRect().height,
              color: style.color,
              fill: style.webkitTextFillColor,
              opacity: style.opacity,
              font: style.fontSize,
              weight: style.fontWeight,
              line: getComputedStyle(target).lineHeight,
              stroke: cardStyle.borderTopColor,
              shadow: cardStyle.boxShadow,
            }
          }), { name: shape.name, filled: Boolean(value.trim()) })
        const [before, after] = pair
        const label = shape.name + ' / ' + width + ' / ' + JSON.stringify(value)
        expect(Math.abs(before.height - after.height), label).toBeLessThanOrEqual(1)
        expect(Math.abs(before.fieldHeight - after.fieldHeight), label).toBeLessThanOrEqual(1)
        for (const key of ['color', 'fill', 'opacity', 'font', 'weight', 'line'] as const) {
          expect(after[key], label + ' / ' + key).toBe(before[key])
        }
        expect(after.stroke, label).not.toBe(before.stroke)
        expect(after.shadow, label).not.toBe(before.shadow)
        count += 1
      }
    }
  }
  expect(count).toBe(44)
  await page.locator('section').last().evaluate(node => node.classList.add('paragraph-card--required-incomplete'))
  await expect(page.locator('section').last()).toHaveCSS('border-top-color', 'rgb(195, 47, 74)')
  console.log('APPLICATION_PARAGRAPH_CSS_MATRIX=PASS|CASES=' + count)
})
