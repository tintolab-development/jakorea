// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Id1365View } from './shared'

describe('Id1365View — 회원 상세 1365 ID', () => {
  afterEach(cleanup)

  it('1365 ID가 없어도 「-」 옆에 [1365 바로가기]를 보인다', () => {
    const { container } = render(<Id1365View personalInfoRevealed id1365={null} />)
    expect(container.textContent).toBe('-1365 바로가기')
  })

  it('1365 ID가 있으면 ID 옆에 [1365 바로가기]를 보인다', () => {
    const { container } = render(<Id1365View personalInfoRevealed id1365="ja1365" />)
    expect(container.textContent).toContain('1365 바로가기')
  })
})
