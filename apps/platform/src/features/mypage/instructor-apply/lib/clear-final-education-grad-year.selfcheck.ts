/**
 * Run: node --experimental-strip-types --experimental-transform-types src/features/mypage/instructor-apply/lib/clear-final-education-grad-year.selfcheck.ts
 */
import assert from 'node:assert/strict'
import { INITIAL_INSTRUCTOR_SHARED_PROFILE_VALUES } from '@jakorea/domain/instructor/profile-form-values'
import { clearFinalEducationGradYear } from './clear-final-education-grad-year.ts'

const row = { admitYear: '2010', gradYear: '2014', schoolName: '한국대학교', major: '경영' }
const base = {
  ...INITIAL_INSTRUCTOR_SHARED_PROFILE_VALUES,
  eduSchoolType: 'college4',
  highSchool: { ...row, schoolName: '한국고등학교' },
  college4Rows: [row, row],
}

for (const eduStatus of ['enrolled', 'on_leave', 'dropped_out']) {
  const next = clearFinalEducationGradYear({ ...base, eduStatus })
  assert.deepEqual(next.college4Rows.map(item => item.gradYear), [null, null])
  assert.equal(next.college4Rows[0]?.admitYear, '2010')
  // 최종 학력이 아닌 학교의 졸업년도는 유지한다
  assert.equal(next.highSchool.gradYear, '2014')
}

for (const eduStatus of ['graduated', 'completed', '']) {
  const values = { ...base, eduStatus }
  assert.equal(clearFinalEducationGradYear(values), values)
}
