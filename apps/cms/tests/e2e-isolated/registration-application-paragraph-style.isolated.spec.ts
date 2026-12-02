import { expect, test, type Locator, type Page } from '@playwright/test'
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
      lineHeight: style.lineHeight,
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

test('일반 신규 등록 신청 정보: 선택 강조·높이·색상·푸터·입력값 유지', async ({ page }) => {
  test.setTimeout(360_000)
  const log = await installIsolatedRegistrationNetwork(page)
  const regCase = REGISTRATION_CASES.find(
    row => row.audience === 'organization' && row.structure === 'curriculum' && row.session === 'single'
  )
  if (!regCase) throw new Error('기관 커리큘럼 케이스 없음')
  await page.goto('/programs/general')
  await expect(page.getByRole('button', { name: /신규 등록/ })).toBeVisible({ timeout: 45_000 })
  const registration = new GeneralProgramRegistrationPage(page, regCase, {
    skipOptionalUploads: true,
    safeWagePaymentItems: true,
    detailedProgramLabel: ISOLATED_GENERAL_FIXTURE.detailedProgramName,
    sponsorLabel: ISOLATED_GENERAL_FIXTURE.sponsorName,
    sponsorManagerLabel: ISOLATED_GENERAL_FIXTURE.contactName,
    paymentItemLabel: ISOLATED_GENERAL_FIXTURE.paymentItemName,
  })
  await registration.openNewRegistration()
  await registration.fillCommonInfo()
  await expect(page.locator(CARD)).toHaveCount(0)
  await registration.goToRecruitment()
  await registration.fillRecruitmentInfo()
  await expect(page.locator(CARD)).toHaveCount(0)
  await registration.goToApplication()
  await checkParagraph(page, 'program-application-institution-seed', true)
  assertIsolatedNetwork(log)
  expect(log.createProgram).toBeNull()
})

test('UJAT 신규 등록 신청 정보: 숨겨진 기존 액션은 유지하고 선택 강조 복원', async ({ page }) => {
  test.setTimeout(360_000)
  const log = await installIsolatedRegistrationNetwork(page)
  await page.goto('/programs/ujat')
  await expect(page.getByRole('button', { name: /신규 등록/ })).toBeVisible({ timeout: 45_000 })
  const registration = new UjatProgramRegistrationPage(page)
  await registration.openNewRegistration()
  await expect(page.locator(CARD)).toHaveCount(0)
  await registration.goToRecruitment()
  await expect(page.locator(CARD)).toHaveCount(0)
  await registration.goToApplication()
  await checkParagraph(page, 'ujat-program-application-institution-seed', false)
  assertIsolatedNetwork(log)
  expect(log.createProgram).toBeNull()
})
