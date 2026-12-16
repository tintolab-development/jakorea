// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { IndividualApplicantId1365Cell } from './individual-screening-sections'

describe('IndividualApplicantId1365Cell — 일반 프로그램 신청자 1365 ID', () => {
  afterEach(cleanup)

  it('1365 ID가 없어도 「-」 옆에 [1365 바로가기]를 보인다', () => {
    const { container } = render(<IndividualApplicantId1365Cell id1365="" />)
    expect(container.textContent).toBe('-1365 바로가기')
  })

  it('1365 ID가 있으면 ID 옆에 [1365 바로가기]를 보인다', () => {
    const { container } = render(<IndividualApplicantId1365Cell id1365="ja1365" />)
    expect(container.textContent).toBe('ja13651365 바로가기')
  })
})
