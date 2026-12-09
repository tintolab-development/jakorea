import { describe, expect, it } from 'vitest'
import type { GlobalValue } from '@/entities/global-value/model/types'
import { createGlobalValueEditSession } from '@/features/global-value/api/global-value-edit-session'
import {
  buildGlobalValueSameFieldConflictAlertContent,
  buildGlobalValueUserEditFingerprint,
  buildGlobalValueVersionDriftFingerprint,
  isGlobalValueSaveReconfirmArmed,
} from './global-value-edit-conflict-flow'

function row(id: number, version: number): GlobalValue {
  const key = `value_${id}` as GlobalValue['key']
  return {
    id: String(id),
    key,
    sortOrder: id,
    isActive: true,
    mainText: `M${id}`,
    subText: `S${id}`,
    iconKey: key,
    updatedAt: '',
    version,
  }
}

describe('global-value save reconfirm fingerprint', () => {
  it('동일 필드 충돌 알림에 서버·입력 문구를 포함한다', () => {
    const rows = [row(1, 2)]
    const content = buildGlobalValueSameFieldConflictAlertContent(
      [{ id: '1', fields: ['mainText'] }],
      { '1': { mainText: 'LOCAL', subText: 'S1' } },
      [{ ...rows[0]!, mainText: 'REMOTE', subText: 'S1' }],
    )
    expect(content).toContain('REMOTE')
    expect(content).toContain('LOCAL')
    expect(content).toContain('메인 텍스트')
  })

  it('확인한 서버·draft指紋이 일치할 때만 재확인이 유효하다', () => {
    const rows = Array.from({ length: 6 }, (_, i) => row(i + 1, 2))
    const session = createGlobalValueEditSession(rows.map(r => ({ ...r, version: 1 })))
    const draftTexts = { '1': { mainText: 'CHANGED', subText: 'S1' } }
    const serverFp = buildGlobalValueVersionDriftFingerprint(rows)
    const userFp = buildGlobalValueUserEditFingerprint(session, draftTexts)
    expect(isGlobalValueSaveReconfirmArmed(serverFp, serverFp, userFp, userFp)).toBe(true)
    const rowsV3 = rows.map(r => ({ ...r, version: 3 }))
    const serverFpV3 = buildGlobalValueVersionDriftFingerprint(rowsV3)
    expect(isGlobalValueSaveReconfirmArmed(serverFpV3, serverFp, userFp, userFp)).toBe(false)
  })
})