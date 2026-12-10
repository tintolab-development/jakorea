import assert from 'node:assert/strict'
import {
  parsePublicEducationOverviewPayload,
  PublicEducationOverviewParseError,
} from './parse-public-education-overview.ts'

assert.deepEqual(
  parsePublicEducationOverviewPayload({
    introText: '소개',
    businessFields: [
      {
        fieldCode: 'CAREER_EMPLOYMENT',
        displayName: '진로',
        displayOrder: 1,
        description: null,
      },
    ],
    targets: [{ targetCode: 'ADULT', targetName: '성인', displayOrder: 2 }],
  }).targets?.[0]?.targetName,
  '성인',
)

assert.deepEqual(
  parsePublicEducationOverviewPayload({
    introText: null,
    businessFields: [],
    targets: [],
  }).businessFields,
  [],
)

assert.throws(
  () =>
    parsePublicEducationOverviewPayload({
      introText: null,
      businessFields: [],
      targets: [null],
    }),
  PublicEducationOverviewParseError,
)

assert.throws(
  () =>
    parsePublicEducationOverviewPayload({
      introText: null,
      businessFields: ['bad'],
      targets: [],
    }),
  PublicEducationOverviewParseError,
)

assert.throws(
  () =>
    parsePublicEducationOverviewPayload({
      introText: null,
      businessFields: [],
      targets: [{ targetCode: 'ADULT', targetName: 1 }],
    }),
  PublicEducationOverviewParseError,
)

assert.throws(
  () =>
    parsePublicEducationOverviewPayload({
      introText: null,
      businessFields: [{ fieldCode: 'X', displayName: 'Y', description: 1 }],
      targets: [],
    }),
  PublicEducationOverviewParseError,
)

assert.throws(
  () => parsePublicEducationOverviewPayload({ introText: 'x', targets: [] }),
  PublicEducationOverviewParseError,
)

assert.throws(() => parsePublicEducationOverviewPayload(null), PublicEducationOverviewParseError)


assert.throws(
  () =>
    parsePublicEducationOverviewPayload({
      introText: null,
      businessFields: [{ fieldCode: 'X', displayName: 'Y', displayOrder: 1 }],
      targets: [],
    }),
  PublicEducationOverviewParseError,
)
assert.throws(
  () =>
    parsePublicEducationOverviewPayload({
      introText: null,
      businessFields: [],
      targets: [{ targetCode: 'ADULT', targetName: '성인' }],
    }),
  PublicEducationOverviewParseError,
)

console.log('parse-public-education-overview selfcheck: ok')
