import assert from 'node:assert/strict'
import { splitAuthoritativePublicTextLines, splitPublicTextLines } from './public-text.ts'

const seed = ['미래인재', '양성']
assert.deepEqual(splitAuthoritativePublicTextLines('미래 인재 양성', seed), ['미래 인재 양성'])
assert.deepEqual(splitAuthoritativePublicTextLines('미래  인재\n양성', seed), ['미래  인재', '양성'])
assert.deepEqual(splitAuthoritativePublicTextLines('미래 인재\r\n양성', seed), ['미래 인재', '양성'])
assert.deepEqual(splitAuthoritativePublicTextLines('', seed), seed)
assert.deepEqual(splitPublicTextLines('미래 인재 양성', seed), seed)
console.log('PUBLIC_METRIC_TITLE_WHITESPACE=PASS')
