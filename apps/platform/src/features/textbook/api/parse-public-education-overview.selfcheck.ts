import assert from 'node:assert/strict'
import {
  parsePublicEducationOverviewPayload,
  PublicEducationOverviewParseError,
} from './parse-public-education-overview.ts'

assert.deepEqual(
  parsePublicEducationOverviewPayload({
    introText: '소개',
    businessFields: [],
    targets: [],
  }),
  { introText: '소개', businessFields: [], targets: [] },
)

assert.throws(
  () => parsePublicEducationOverviewPayload({ introText: 'x', targets: [] }),
  PublicEducationOverviewParseError,
)

assert.throws(() => parsePublicEducationOverviewPayload(null), PublicEducationOverviewParseError)

console.log('parse-public-education-overview selfcheck: ok')
