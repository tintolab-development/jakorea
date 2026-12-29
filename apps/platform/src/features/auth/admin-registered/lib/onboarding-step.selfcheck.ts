import assert from 'node:assert/strict'
import {
  normalizeAdminProvisionedOnboardingStep,
  resolveAdminProvisionedOnboardingEntryPath,
  resolveAdminProvisionedOnboardingPath,
  resolveAdminProvisionedNoticeCta,
  resolveAdminProvisionedStepFromPathname,
  shouldContinueAdminProvisionedOnboarding,
  shouldRedirectAdminProvisionedOnboardingStep,
  shouldShowAdminProvisionedNoticeFirst,
} from './onboarding-step.ts'

assert.equal(normalizeAdminProvisionedOnboardingStep('profile_review'), 'PROFILE_REVIEW')
assert.equal(normalizeAdminProvisionedOnboardingStep(null), null)
assert.equal(normalizeAdminProvisionedOnboardingStep(''), null)
assert.equal(resolveAdminProvisionedOnboardingPath('IDENTITY'), '/auth/admin-registered/identity')
assert.equal(
  resolveAdminProvisionedStepFromPathname('/auth/admin-registered/edit'),
  'PROFILE_REVIEW',
)

const qaRosterFlags = {
  passwordChangeRequired: false,
  adminProvisionedOnboardingRequired: false,
  adminProvisionedOnboardingStep: null,
  registeredByAdmin: true,
  identitySelfSignupCompletedAfterAdminRegistration: false,
}

assert.equal(shouldContinueAdminProvisionedOnboarding(qaRosterFlags), false)
assert.equal(resolveAdminProvisionedOnboardingEntryPath(qaRosterFlags), null)
assert.equal(
  shouldRedirectAdminProvisionedOnboardingStep({
    pathname: '/auth/admin-registered/birth',
    flags: qaRosterFlags,
  }),
  '/',
)

assert.equal(resolveAdminProvisionedOnboardingEntryPath({ registeredByAdmin: true }), null)
assert.equal(
  resolveAdminProvisionedOnboardingEntryPath({
    identitySelfSignupCompletedAfterAdminRegistration: false,
  }),
  null,
)
assert.equal(
  resolveAdminProvisionedOnboardingEntryPath({
    adminProvisionedOnboardingRequired: true,
    adminProvisionedOnboardingStep: 'PASSWORD',
    passwordChangeRequired: false,
  }),
  null,
)

assert.equal(
  resolveAdminProvisionedOnboardingEntryPath({
    adminProvisionedOnboardingRequired: true,
    adminProvisionedOnboardingStep: 'PROFILE',
    registeredByAdmin: true,
    identitySelfSignupCompletedAfterAdminRegistration: false,
  }),
  '/auth/admin-registered/notice',
)

assert.equal(
  resolveAdminProvisionedOnboardingEntryPath({
    adminProvisionedOnboardingRequired: true,
    adminProvisionedOnboardingStep: 'PROFILE_REVIEW',
    identitySelfSignupCompletedAfterAdminRegistration: false,
  }),
  '/auth/admin-registered/confirm',
)

assert.equal(
  shouldRedirectAdminProvisionedOnboardingStep({
    pathname: '/auth/admin-registered/birth',
    flags: {
      adminProvisionedOnboardingRequired: true,
      adminProvisionedOnboardingStep: 'PASSWORD',
      passwordChangeRequired: true,
      identitySelfSignupCompletedAfterAdminRegistration: false,
    },
  }),
  '/auth/admin-registered/change-password',
)

assert.equal(
  resolveAdminProvisionedNoticeCta({
    adminProvisionedOnboardingRequired: true,
    adminProvisionedOnboardingStep: 'PASSWORD',
    passwordChangeRequired: true,
    identitySelfSignupCompletedAfterAdminRegistration: false,
  })?.path,
  '/auth/admin-registered/change-password',
)

assert.equal(
  resolveAdminProvisionedNoticeCta({
    adminProvisionedOnboardingRequired: true,
    adminProvisionedOnboardingStep: 'PASSWORD',
    passwordChangeRequired: true,
    identitySelfSignupCompletedAfterAdminRegistration: false,
  })?.buttonLabel,
  '비밀번호 변경하기',
)

assert.equal(
  resolveAdminProvisionedNoticeCta({
    adminProvisionedOnboardingRequired: true,
    adminProvisionedOnboardingStep: 'IDENTITY',
    identitySelfSignupCompletedAfterAdminRegistration: false,
  })?.path,
  '/auth/admin-registered/identity',
)

assert.equal(
  resolveAdminProvisionedNoticeCta({
    registeredByAdmin: true,
    identitySelfSignupCompletedAfterAdminRegistration: true,
  }),
  null,
)

// 첫 단계(PROFILE)는 안내 화면을 먼저 보여 주고, 버튼은 그 단계 화면으로 간다.
const profileStepFlags = {
  registeredByAdmin: true,
  adminProvisionedOnboardingRequired: true,
  adminProvisionedOnboardingStep: 'PROFILE',
  identitySelfSignupCompletedAfterAdminRegistration: false,
  passwordChangeRequired: true,
}
assert.equal(shouldShowAdminProvisionedNoticeFirst(profileStepFlags), true)
assert.equal(
  resolveAdminProvisionedOnboardingEntryPath(profileStepFlags),
  '/auth/admin-registered/notice',
)
assert.equal(
  resolveAdminProvisionedNoticeCta(profileStepFlags)?.path,
  '/auth/admin-registered/birth',
)

// 이미 진행 중인 단계는 안내 없이 하던 화면으로 간다.
const identityStepFlags = { ...profileStepFlags, adminProvisionedOnboardingStep: 'IDENTITY' }
assert.equal(shouldShowAdminProvisionedNoticeFirst(identityStepFlags), false)
assert.equal(
  resolveAdminProvisionedOnboardingEntryPath(identityStepFlags),
  '/auth/admin-registered/identity',
)

// 온보딩 대상이 아니면 안내도 띄우지 않는다.
assert.equal(shouldShowAdminProvisionedNoticeFirst({ registeredByAdmin: true }), false)

console.log('onboarding-step.selfcheck: ok')
