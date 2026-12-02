import assert from 'node:assert/strict'
import { readScopedApplicationTypeFromRoute, resolveEducationIncomingDeeplinkBouncePath } from './education-application-route.ts'

assert.equal(
  resolveEducationIncomingDeeplinkBouncePath('INSTRUCTOR', '1694798'),
  '/mypage/lectures/INSTRUCTOR/1694798',
)
assert.equal(
  resolveEducationIncomingDeeplinkBouncePath('VOLUNTEER', '1691660'),
  '/mypage/volunteer/VOLUNTEER/1691660',
)
assert.equal(resolveEducationIncomingDeeplinkBouncePath('INDIVIDUAL', '1694740'), null)
assert.equal(resolveEducationIncomingDeeplinkBouncePath('ORGANIZATION', '100'), null)

for (const scope of ['VOLUNTEER', 'INSTRUCTOR'] as const) {
  assert.equal(readScopedApplicationTypeFromRoute(undefined, scope), scope)
  assert.equal(readScopedApplicationTypeFromRoute(scope, scope), scope)
  assert.equal(readScopedApplicationTypeFromRoute('INDIVIDUAL', scope), null)
  assert.equal(readScopedApplicationTypeFromRoute('ORGANIZATION', scope), null)
  assert.equal(readScopedApplicationTypeFromRoute('UNKNOWN', scope), null)
  assert.equal(readScopedApplicationTypeFromRoute('', scope), null)
}
assert.equal(readScopedApplicationTypeFromRoute('VOLUNTEER', 'INSTRUCTOR'), null)
assert.equal(readScopedApplicationTypeFromRoute('INSTRUCTOR', 'VOLUNTEER'), null)

console.log('education-incoming-deeplink-bounce.selfcheck ok')
