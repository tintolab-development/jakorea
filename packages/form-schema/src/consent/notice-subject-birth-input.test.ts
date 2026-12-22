import assert from 'node:assert/strict'
import { applyConsentShortEssayItemInput } from '../../dist/consent/notice-subject-contact.js'

const BIRTH_ID = 'agreement-notice-subj-birth'

// 숫자 8자리 실제 날짜 → YYYY.MM.DD
assert.equal(applyConsentShortEssayItemInput(BIRTH_ID, '19980808'), '1998.08.08')
assert.equal(applyConsentShortEssayItemInput(BIRTH_ID, ' 20000915 '), '2000.09.15')

// 입력 중(8자리 전)·자유 입력 예시는 그대로 (QA 2026-11-14)
assert.equal(applyConsentShortEssayItemInput(BIRTH_ID, '1998'), '1998')
assert.equal(applyConsentShortEssayItemInput(BIRTH_ID, '000915'), '000915')
assert.equal(applyConsentShortEssayItemInput(BIRTH_ID, '2000.09.15'), '2000.09.15')
assert.equal(applyConsentShortEssayItemInput(BIRTH_ID, '2000년 9월 15일'), '2000년 9월 15일')

// 없는 날짜 8자리는 바꾸지 않는다
assert.equal(applyConsentShortEssayItemInput(BIRTH_ID, '19981345'), '19981345')

console.log('notice-subject-birth-input.test.ts: ok')
