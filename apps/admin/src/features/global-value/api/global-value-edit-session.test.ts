import { describe, expect, it } from 'vitest'
import type { GlobalValue } from '@/entities/global-value/model/types'
import {
  areGlobalValueSaveIntentApplied,
  buildChangedGlobalValueTextPatches,
  createGlobalValueEditSession,
  detectSameFieldTextConflicts,
} from './global-value-edit-session'

function row(
  id: number,
  version: number,
  mainText: string,
  subText: string,
): GlobalValue {
  const key = `value_${id}` as GlobalValue['key']
  return {
    id: String(id),
    key,
    sortOrder: id,
    isActive: true,
    mainText,
    subText,
    iconKey: key,
    updatedAt: '',
    version,
  }
}

describe('global-value edit session field merge', () => {
  it('같은 필드 동시 수정을 감지한다', () => {
    const baseline = [row(1, 1, 'MAIN', 'SUB')]
    const session = createGlobalValueEditSession(baseline)
    const server = [row(1, 2, 'REMOTE-MAIN', 'SUB')]
    const conflicts = detectSameFieldTextConflicts(
      session,
      { '1': { mainText: 'LOCAL-MAIN', subText: 'SUB' } },
      server,
    )
    expect(conflicts).toEqual([{ id: '1', fields: ['mainText'] }])
  })

  it('메인·서브 분리 수정 시 병합 PATCH를 만든다', () => {
    const baseline = [row(1, 1, 'MAIN', 'SUB')]
    const session = createGlobalValueEditSession(baseline)
    const server = [row(1, 2, 'MAIN', 'SUB-B')]
    const patches = buildChangedGlobalValueTextPatches(
      session,
      { '1': { mainText: 'MAIN-A', subText: 'SUB' } },
      server,
    )
    expect(patches).toEqual([{ id: '1', mainText: 'MAIN-A', subText: 'SUB-B' }])
  })

  it('trim된 draft와 서버 문구를 PUT 규칙으로 비교한다', () => {
    const baseline = [row(1, 1, 'MAIN', 'SUB')]
    const session = createGlobalValueEditSession(baseline)
    const draftTexts = { '1': { mainText: '  MAIN-A  ', subText: 'SUB' } }
    const serverApplied = [row(1, 1, 'MAIN-A', 'SUB')]
    expect(areGlobalValueSaveIntentApplied(session, draftTexts, serverApplied)).toBe(true)
  })

  it('저장 의도가 서버에 반영되었는지 판별한다', () => {
    const baseline = [row(1, 1, 'MAIN', 'SUB')]
    const session = createGlobalValueEditSession(baseline)
    const draftTexts = { '1': { mainText: 'MAIN-A', subText: 'SUB' } }
    const serverApplied = [row(1, 2, 'MAIN-A', 'SUB-B')]
    expect(areGlobalValueSaveIntentApplied(session, draftTexts, serverApplied)).toBe(true)
    const serverPending = [row(1, 2, 'MAIN', 'SUB-B')]
    expect(areGlobalValueSaveIntentApplied(session, draftTexts, serverPending)).toBe(false)
  })
})