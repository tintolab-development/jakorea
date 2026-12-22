import assert from 'node:assert/strict'
import {
  checkTalentApplyPeriod,
  checkTalentApplyPeriodLive,
  isTalentApplyPhoneRepeatedDigits,
} from './talent-apply-input-rules.ts'

const kstToday = new Date('2026-12-11T12:00:00+09:00')

const todayLive = checkTalentApplyPeriodLive('2026-12-11', '2026-12-11', kstToday)
assert.equal(todayLive.startInvalid, false)
assert.equal(todayLive.endInvalid, false)

const yesterdayLive = checkTalentApplyPeriodLive('2026-12-10', '2026-12-11', kstToday)
assert.equal(yesterdayLive.startInvalid, true)
assert.equal(yesterdayLive.message, '오늘 이전 날짜는 선택할 수 없습니다.')

const reversedLive = checkTalentApplyPeriodLive('2026-12-12', '2026-12-11', kstToday)
assert.equal(reversedLive.endInvalid, true)

const emptySubmit = checkTalentApplyPeriod('', '', kstToday)
assert.equal(emptySubmit.startInvalid, true)
assert.equal(emptySubmit.endInvalid, true)

assert.equal(isTalentApplyPhoneRepeatedDigits('0000-0000-0000'), true)
assert.equal(isTalentApplyPhoneRepeatedDigits('111-1111-1111'), true)
assert.equal(isTalentApplyPhoneRepeatedDigits('010-1234-5678'), false)
assert.equal(isTalentApplyPhoneRepeatedDigits(''), false)

console.log('talent-apply-input-rules.selfcheck: ok')