import assert from 'node:assert/strict'
import {
  dismissPasswordExpiredNotice,
  getPasswordExpiredNoticePending,
  markPasswordExpiredNoticeFromLogin,
  subscribePasswordExpiredNotice,
} from './notice.ts'

let notified = 0
const unsubscribe = subscribePasswordExpiredNotice(() => {
  notified += 1
})

// 90일 경과 → 띄운다
markPasswordExpiredNoticeFromLogin({ passwordExpired: true })
assert.equal(getPasswordExpiredNoticePending(), true)
assert.equal(notified, 1)

// 닫기·로그아웃 → 닫는다
dismissPasswordExpiredNotice()
assert.equal(getPasswordExpiredNoticePending(), false)
assert.equal(notified, 2)

// 관리자 발급 임시 비밀번호 변경이 먼저 → 띄우지 않는다
markPasswordExpiredNoticeFromLogin({ passwordExpired: true, passwordChangeRequired: true })
assert.equal(getPasswordExpiredNoticePending(), false)

// 값이 없거나 false → 띄우지 않고, 이전 안내도 덮어쓴다
markPasswordExpiredNoticeFromLogin({ passwordExpired: true })
markPasswordExpiredNoticeFromLogin({})
assert.equal(getPasswordExpiredNoticePending(), false)

unsubscribe()
console.log('password-expired notice selfcheck OK')
