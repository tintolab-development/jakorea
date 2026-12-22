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
        id: 10,
        fieldCode: 'CAREER_EMPLOYMENT',
        displayName: '진로',
        displayOrder: 1,
        description: null,
      },
    ],
    targets: [{ id: 2, targetCode: 'ADULT', targetName: '성인', displayOrder: 2 }],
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
      targets: [{ id: 1, targetCode: 'ADULT', targetName: 1, displayOrder: 1 }],
    }),
  PublicEducationOverviewParseError,
)

assert.throws(
  () =>
    parsePublicEducationOverviewPayload({
      introText: null,
      businessFields: [{ id: 1, fieldCode: 'X', displayName: 'Y', displayOrder: 1, description: 1 }],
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
      targets: [{ id: 1, targetCode: 'ADULT', targetName: '성인' }],
    }),
  PublicEducationOverviewParseError,
)

assert.throws(
  () =>
    parsePublicEducationOverviewPayload({
      introText: null,
      businessFields: [{ id: 0, fieldCode: 'X', displayName: 'Y', displayOrder: 1 }],
      targets: [],
    }),
  PublicEducationOverviewParseError,
)
assert.throws(
  () =>
    parsePublicEducationOverviewPayload({
      introText: null,
      businessFields: [{ id: null, fieldCode: 'X', displayName: 'Y', displayOrder: 1 }],
      targets: [],
    }),
  PublicEducationOverviewParseError,
)
assert.throws(
  () =>
    parsePublicEducationOverviewPayload({
      introText: null,
      businessFields: [],
      targets: [{ id: null, targetCode: 'ADULT', targetName: '성인', displayOrder: 1 }],
    }),
  PublicEducationOverviewParseError,
)
assert.throws(
  () =>
    parsePublicEducationOverviewPayload({
      introText: null,
      businessFields: [],
      targets: [{ id: 1, targetCode: 'ADULT', targetName: '성인', displayOrder: 1.5 }],
    }),
  PublicEducationOverviewParseError,
)

console.log('parse-public-education-overview selfcheck: ok')
