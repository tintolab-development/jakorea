import { useEffect, useState } from 'react'
import {
  MOCK_ADMIN_REGISTERED_BIRTH_DATE,
  MOCK_ADMIN_REGISTERED_EMAIL,
  MOCK_ADMIN_REGISTERED_PROFILE,
} from '@/features/auth/admin-registered'
import { MYPAGE_PATH } from '@/features/mypage'
import type { PlatformMemberProfile } from '@/features/mypage'
import {
  AddressSearchModal,
  MOCK_DUPLICATE_EMAIL,
  MOCK_VERIFIED_NAME,
  MOCK_VERIFIED_PHONE,
  SchoolSearchModal,
} from '@/features/auth/sign-up'
import { NewsletterSubscribeModal } from '@/features/impact-story'
import {
  SOCIAL_CONNECT_CONSENT_MODAL_TITLE,
  SocialConnectConsentModal,
  TERMS_VIEW_TITLES,
  TermsViewModal,
  type TermsViewType,
} from '@/features/auth'
import { PfRichTextEditor, RichTextViewer, useRichTextEditor } from '@/shared/rich-text'
import {
  GoogleSocialLoginIcon,
  KakaoSocialLoginIcon,
  NaverSocialLoginIcon,
  PFCategoryBadge,
  PFAlertModal,
  PFArrowButton,
  PFCarouselButton,
  PFChevronButton,
  PFCircleIconButton,
  PFPageButton,
  PFButton,
  PFCheckbox,
  PFDivider,
  PFFormField,
  PFFormFieldRow,
  PFFormFieldTable,
  PFDataTable,
  PFInfoReview,
  PFAttachmentDropdown,
  PFFileDownload,
  PFModal,
  PFElectronicSignatureEditConfirm,
  PFElectronicSignatureModal,
  PFMetaBadge,
  PFPagination,
  PFSearchFilter,
  PFSearchDateFilter,
  PFSearchInput,
  PFStateBadge,
  PFStepProgress,
  PFTabs,
  PFToggle,
  PFText,
  PFTextInput,
  PFTextarea,
  PFDateInput,
  PFSelect,
  PFSort,
  ScrollRevealYoutubeVideo,
} from '@/shared/ui'
import { HOME_YOUTUBE_URL } from '@/features/home'
import searchMintIconUrl from '@/shared/assets/icons/search-mint.svg'
import { SearchListLayout } from '@/widgets/search-list-layout'
import {
  DEV_MEMBER_PROFILE_OPTIONS,
  EDUCATION_LEVEL_BORDER_FALLBACK_HEX,
  EDUCATION_LEVEL_CSS_VARS,
  EDUCATION_LEVEL_HEX,
  EDUCATION_LEVEL_KEYS,
  EDUCATION_LEVEL_LABELS,
  getDevMemberProfile,
  getEducationLevelColor,
  platformBreakpoints,
  setDevMemberProfile,
} from '@/shared/lib'
import {
  educationTargetFilterOptions,
  mockOrgFilterOptions,
  recruitmentStatusFilterOptions,
} from '@/shared/lib/filter-options'
import { DATE_INPUT_MIN_YEAR, getDateInputMaxYear } from '@/shared/ui/pf-date-input/date-utils'
import styles from './page.module.css'
import { ContentListSections, ContentNavigationSections } from './content-sections'
import { ActionButtonSections, EmploymentBadgeSection, PickerSections } from './control-sections'
import { FeedbackSections } from './feedback-sections'
import { FormComposeSections } from './form-compose-sections'
import { FormTemplateSmokeDemo } from '@/features/form-template/form-template-smoke-demo'

const tabItems: { key: string; label: string; badge: string }[] = [
  { key: 'tab-1', label: 'tab title', badge: '00' },
  { key: 'tab-2', label: 'tab title', badge: '00' },
  { key: 'tab-3', label: 'tab title', badge: '00' },
]

const pillItems: { key: string; label: string }[] = [
  { key: 'pill-1', label: 'tab title' },
  { key: 'pill-2', label: 'tab title' },
  { key: 'pill-3', label: 'tab title' },
]

const TERMS_VIEW_TYPES = Object.keys(TERMS_VIEW_TITLES) as TermsViewType[]

const layoutSortOptions = [
  { key: 'latest', label: '최신순' },
  { key: 'name', label: '이름순' },
  { key: 'deadline', label: '마감일 가까운순' },
] as const

const typographyTokenSpecs = [
  {
    token: 'typo-page-title',
    pfText: 'page-title' as const,
    figma: 'Pagetitle/Large',
    size: '60px',
    weight: '700',
    lineHeight: '140%',
    letterSpacing: '-0.6px',
  },
  {
    token: 'typo-page-title-md',
    pfText: 'page-title-md' as const,
    figma: 'Pagetitle/Medium',
    size: '48px',
    weight: '700',
    lineHeight: '140%',
    letterSpacing: '-0.48px',
  },
  {
    token: 'typo-page-title-sm',
    pfText: 'page-title-sm' as const,
    figma: 'pageTitle/small',
    size: '44px',
    weight: '600',
    lineHeight: '140%',
    letterSpacing: '-0.44px',
  },
  {
    token: 'typo-hd-lg',
    pfText: 'hd-lg',
    figma: 'Heading/Large',
    size: '38px',
    weight: '700',
    lineHeight: '144%',
    letterSpacing: '-0.76px',
  },
  {
    token: 'typo-hd-md',
    pfText: 'hd-md',
    figma: 'Heading/Medium',
    size: '34px',
    weight: '700',
    lineHeight: '144%',
    letterSpacing: '-0.68px',
  },
  {
    token: 'typo-hd-sm',
    pfText: 'hd-sm',
    figma: 'Heading/Small',
    size: '30px',
    weight: '700',
    lineHeight: '144%',
    letterSpacing: '0',
  },
  {
    token: 'typo-hl-lg',
    pfText: 'hl-lg',
    figma: 'Headline/Large',
    size: '24px',
    weight: '600',
    lineHeight: '150%',
    letterSpacing: '-0.24px',
  },
  {
    token: 'typo-hl-lg-md',
    pfText: 'hl-lg-md',
    figma: 'Headline/Large/medium',
    size: '24px',
    weight: '500',
    lineHeight: '150%',
    letterSpacing: '-0.24px',
  },
  {
    token: 'typo-hl-sm',
    pfText: 'hl-sm',
    figma: 'Headline/Small',
    size: '20px',
    weight: '600',
    lineHeight: '150%',
    letterSpacing: '-0.2px',
  },
  {
    token: 'typo-form-section-title',
    pfText: 'form-section-title' as const,
    figma: 'Form/SectionTitle',
    size: '20px',
    weight: '600',
    lineHeight: '150%',
    letterSpacing: '-0.2px',
  },
  {
    token: 'typo-form-field-label',
    pfText: 'form-field-label' as const,
    figma: 'Form/FieldLabel',
    size: '16px',
    weight: '700',
    lineHeight: '140%',
    letterSpacing: '0',
  },
  {
    token: 'typo-bd-lg-rg',
    pfText: 'bd-lg-rg',
    figma: 'Body/Large/regular',
    size: '18px',
    weight: '400',
    lineHeight: '150%',
    letterSpacing: '-0.18px',
  },
  {
    token: 'typo-bd-lg-md',
    pfText: 'bd-lg-md',
    figma: 'Body/Large/medium',
    size: '18px',
    weight: '500',
    lineHeight: '150%',
    letterSpacing: '0',
  },
  {
    token: 'typo-bd-lg-sb',
    pfText: 'bd-lg-sb',
    figma: 'Body/Large/semibold',
    size: '18px',
    weight: '600',
    lineHeight: '150%',
    letterSpacing: '-0.18px',
  },
  {
    token: 'typo-bd-md-rg',
    pfText: 'bd-md-rg',
    figma: 'Body/Medium/regular',
    size: '16px',
    weight: '400',
    lineHeight: '150%',
    letterSpacing: '-0.16px',
  },
  {
    token: 'typo-bd-md-md',
    pfText: 'bd-md-md',
    figma: 'Body/Medium/medium',
    size: '16px',
    weight: '500',
    lineHeight: '150%',
    letterSpacing: '-0.16px',
    note: '참여하기 리스트 운영 일정',
  },
  {
    token: 'typo-bd-md-sb',
    pfText: 'bd-md-sb',
    figma: 'Body/Medium/semibold',
    size: '16px',
    weight: '600',
    lineHeight: '150%',
    letterSpacing: '-0.16px',
  },
  {
    token: 'typo-bd-md-bd',
    pfText: 'bd-md-bd',
    figma: 'Body/Medium/bold',
    size: '16px',
    weight: '700',
    lineHeight: '150%',
    letterSpacing: '-0.16px',
  },
  {
    token: 'typo-bd-sm-rg',
    pfText: 'bd-sm-rg',
    figma: 'Body/Small/regular',
    size: '14px',
    weight: '400',
    lineHeight: '160%',
    letterSpacing: '0',
  },
  {
    token: 'typo-bd-sm-md',
    pfText: 'bd-sm-md',
    figma: 'Body/Small/medium',
    size: '14px',
    weight: '500',
    lineHeight: '160%',
    letterSpacing: '0',
  },
  {
    token: 'typo-bd-sm-sb',
    pfText: 'bd-sm-sb',
    figma: 'Body/Small/semibold',
    size: '14px',
    weight: '600',
    lineHeight: '160%',
    letterSpacing: '0',
  },
  {
    token: 'typo-label-md',
    pfText: 'label-md',
    figma: 'Label/Medium',
    size: '13px',
    weight: '500',
    lineHeight: '140%',
    letterSpacing: '0',
  },
  {
    token: 'typo-caption-rg',
    pfText: 'caption-rg',
    figma: 'Caption/regular',
    size: '12px',
    weight: '400',
    lineHeight: '140%',
    letterSpacing: '0',
  },
  {
    token: 'typo-caption-sb',
    pfText: 'caption-sb',
    figma: 'Caption/semibold',
    size: '12px',
    weight: '600',
    lineHeight: '140%',
    letterSpacing: '0',
  },
] as const

const colorTokenGroups = [
  {
    id: 'primary',
    label: 'Primary',
    tokens: [
      { cssVar: '--color-primary-100', hex: '#CDF4F7' },
      { cssVar: '--color-primary-200', hex: '#95E8F0' },
      { cssVar: '--color-primary-300', hex: '#4CD9E5' },
      { cssVar: '--color-primary-400', hex: '#0CBDCC' },
      {
        cssVar: '--color-primary-500',
        hex: '#01A1AF',
        figma: 'Color/primary/500 · resilient_turquoise',
        pfText: 'primary-500',
        note: '참여하기 리스트 운영 일정',
      },
      { cssVar: '--color-primary-600', hex: '#337791' },
      { cssVar: '--color-primary-700', hex: '#285F74', pfText: 'primary-700' },
      { cssVar: '--color-primary-800', hex: '#22404D', pfText: 'primary-800' },
    ],
  },
  {
    id: 'neutral',
    label: 'Neutral',
    tokens: [
      { cssVar: '--color-neutral-black', hex: '#3D3D3D', pfText: 'black' },
      {
        cssVar: '--color-neutral-black-30',
        hex: 'rgba(35, 35, 35, 0.40)',
        figma: 'Color/netural-black-30',
        note: '카테고리 탭 비활성 텍스트',
      },
      {
        cssVar: '--color-neutral-black-50',
        hex: 'rgba(61, 61, 61, 0.50)',
        figma: 'Divider',
        note: 'PFDivider default border',
      },
      {
        cssVar: '--color-border-focus',
        hex: '#01A1AF',
        figma: 'Color/border-focus',
        note: 'PFDivider focus (결과 확인)',
      },
      { cssVar: '--color-neutral-white', hex: '#FFFFFF', pfText: 'white' },
      { cssVar: '--color-neutral-cool-50', hex: '#F5F7F7' },
      { cssVar: '--color-neutral-cool-80', hex: '#EEF3F4' },
      { cssVar: '--color-neutral-cool-100', hex: '#E6E9EB' },
      { cssVar: '--color-neutral-cool-200', hex: '#D0D9DB' },
      { cssVar: '--color-neutral-cool-300', hex: '#BBC4C7' },
      { cssVar: '--color-neutral-cool-400', hex: '#9FAFB5' },
      { cssVar: '--color-neutral-cool-500', hex: '#85969D', pfText: 'neutral-cool-500' },
      { cssVar: '--color-neutral-cool-600', hex: '#667278', pfText: 'neutral-cool-600' },
      { cssVar: '--color-neutral-cool-700', hex: '#41494D' },
      { cssVar: '--color-neutral-warm-80', hex: '#F7F7F7' },
      { cssVar: '--color-neutral-warm-100', hex: '#F0F1F2' },
      { cssVar: '--color-neutral-warm-200', hex: '#E8E8E8' },
      { cssVar: '--color-neutral-warm-300', hex: '#D1D1D1' },
      { cssVar: '--color-neutral-warm-400', hex: '#BDBDBD' },
      { cssVar: '--color-neutral-warm-500', hex: '#999999', pfText: 'neutral-warm-500' },
      { cssVar: '--color-neutral-warm-600', hex: '#7A7A7A', pfText: 'neutral-warm-600' },
      { cssVar: '--color-neutral-warm-700', hex: '#525252' },
    ],
  },
  {
    id: 'status',
    label: 'Status',
    tokens: [
      { cssVar: '--color-status-error-default', hex: '#C31D20', pfText: 'error' },
      { cssVar: '--color-status-error-light', hex: '#ED4A4C' },
      { cssVar: '--color-status-error-strong', hex: '#850D0F' },
      { cssVar: '--color-status-success-default', hex: '#1D5CC2', pfText: 'success' },
      { cssVar: '--color-status-success-light', hex: '#4A88ED' },
      { cssVar: '--color-status-success-strong', hex: '#0D3B85' },
    ],
  },
  {
    id: 'education-level',
    label: 'Education Level',
    tokens: [
      ...EDUCATION_LEVEL_KEYS.map(key => ({
        cssVar: EDUCATION_LEVEL_CSS_VARS[key],
        hex: EDUCATION_LEVEL_HEX[key],
        note: EDUCATION_LEVEL_LABELS[key],
      })),
      {
        cssVar: '--color-education-level-border-fallback',
        hex: EDUCATION_LEVEL_BORDER_FALLBACK_HEX,
        note: '리스트 아이템 기본 보더 fallback',
      },
    ],
  },
  {
    id: 'palette',
    label: 'Palette',
    tokens: [
      { cssVar: '--color-palette-cream', hex: '#F3F2B3' },
      { cssVar: '--color-palette-yellow', hex: '#E3E24F' },
      { cssVar: '--color-palette-green', hex: '#BBD153' },
      { cssVar: '--color-palette-ice', hex: '#C2EDF0' },
      { cssVar: '--color-palette-red', hex: '#F65F4E' },
      { cssVar: '--color-palette-jade', hex: '#46B17B' },
      { cssVar: '--color-palette-forest', hex: '#00763D' },
    ],
  },
  {
    id: 'gradient',
    label: 'Gradient',
    tokens: [
      {
        cssVar: '--color-gradient-primary-01',
        hex: '90deg #285F74 → #00A0AF',
        isGradient: true,
        figma: 'Primary_GR_01',
        pfText: 'gradient-primary-01' as const,
        utility: 'text-gradient-primary-01',
      },
      {
        cssVar: '--color-gradient-primary-02',
        hex: '101deg #2EAAFD → #0D81CF',
        isGradient: true,
        figma: 'Primary_GR_02',
        pfText: 'gradient-primary-02' as const,
        utility: 'text-gradient-primary-02',
      },
      {
        cssVar: '--color-gradient-primary-03',
        hex: '93deg #46B17B → #BBD153',
        isGradient: true,
        figma: 'Primary_GR_03',
        pfText: 'gradient-primary-03' as const,
        utility: 'text-gradient-primary-03',
      },
    ],
  },
] as const

const spacingTokenSpecs = [
  { cssVar: '--spacing-2', value: '2px' },
  { cssVar: '--spacing-4', value: '4px' },
  { cssVar: '--spacing-6', value: '6px' },
  { cssVar: '--spacing-8', value: '8px' },
  { cssVar: '--spacing-12', value: '12px' },
  { cssVar: '--spacing-16', value: '16px' },
  { cssVar: '--spacing-20', value: '20px' },
  { cssVar: '--spacing-24', value: '24px' },
  { cssVar: '--spacing-28', value: '28px' },
  { cssVar: '--spacing-32', value: '32px' },
  { cssVar: '--spacing-36', value: '36px' },
  { cssVar: '--spacing-40', value: '40px' },
  { cssVar: '--spacing-44', value: '44px' },
  { cssVar: '--spacing-48', value: '48px' },
  { cssVar: '--spacing-52', value: '52px' },
  { cssVar: '--spacing-56', value: '56px' },
  { cssVar: '--spacing-60', value: '60px' },
  { cssVar: '--spacing-64', value: '64px' },
  { cssVar: '--spacing-68', value: '68px' },
  { cssVar: '--spacing-72', value: '72px' },
  { cssVar: '--spacing-74', value: '74px' },
  { cssVar: '--spacing-76', value: '76px' },
  { cssVar: '--spacing-80', value: '80px' },
  { cssVar: '--spacing-84', value: '84px' },
  { cssVar: '--spacing-88', value: '88px' },
  { cssVar: '--spacing-92', value: '92px' },
  { cssVar: '--spacing-96', value: '96px' },
  { cssVar: '--spacing-100', value: '100px' },
  { cssVar: '--spacing-104', value: '104px' },
  { cssVar: '--spacing-108', value: '108px' },
  { cssVar: '--spacing-112', value: '112px' },
  { cssVar: '--spacing-116', value: '116px' },
  {
    cssVar: '--spacing-120',
    value: '120px',
    note: '교재 히어로 ↔ 리스트',
  },
  {
    cssVar: '--spacing-150',
    value: '150px',
    note: '함께하는 사람들 조직도 ↔ 인원 목록',
  },
  {
    cssVar: '--spacing-200',
    value: '200px',
    note: '교재 디렉터리 ↔ 카테고리 영역',
  },
] as const

const designSystemNav = [
  { id: 'breakpoints', label: 'Breakpoints' },
  { id: 'typography', label: 'Typography' },
  { id: 'color', label: 'Color' },
  { id: 'spacing', label: 'Spacing' },
  { id: 'buttons', label: 'Buttons' },
  { id: 'badges', label: 'Badges' },
  { id: 'forms', label: 'Forms' },
  { id: 'form-compose', label: 'Form Compose' },
  { id: 'navigation', label: 'Navigation' },
  { id: 'layout', label: 'Layout' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'modals', label: 'Modals' },
  { id: 'electronic-signature', label: '전자서명' },
  { id: 'address-search-modal', label: '주소 검색' },
  { id: 'school-search-modal', label: '학교 검색' },
  { id: 'icons', label: 'Social Icons' },
  { id: 'youtube-reveal', label: 'YouTube Reveal' },
  { id: 'rich-text', label: 'Rich Text' },
  { id: 'form-template', label: 'FormTemplate' },
  { id: 'dev-tools', label: 'Dev Tools' },
] as const

const BREAKPOINT_RULES = [
  {
    key: 'mobile',
    label: 'Mobile',
    range: '~1079',
    media: '--bp-below-pc',
    query: 'max-width: 1079px',
    description: '모바일 UI · 햄버거 헤더 · 타이트 페이지 패딩',
  },
  {
    key: 'pc-compact',
    label: 'PC compact',
    range: '1080~1599',
    media: '--bp-pc-compact',
    query: 'min-width: 1080px and max-width: 1599px',
    description: 'PC UI · 타이트 마진 · compact 헤더 간격',
  },
  {
    key: 'pc-full',
    label: 'PC full',
    range: '1600~',
    media: '--bp-pc-full-up',
    query: 'min-width: 1600px',
    description: 'PC UI · wide shell 마진 · full 레이아웃',
  },
] as const

/**
 * Platform 반응형 룰 프리셋 (breakpoints.css / breakpoints.ts 와 동기)
 * Mobile · ~1079 · PC compact · 1080~1599 · PC full · 1600~
 */
const VIEWPORT_PRESETS = [
  {
    key: 'mobile',
    label: 'Mobile',
    rangeLabel: `mobile · ≤${platformBreakpoints.belowPcMax}`,
    description: '모바일 UI · 햄버거 헤더',
    width: platformBreakpoints.layoutMinWidth + 15, // 390
  },
  {
    key: 'pc-compact',
    label: 'PC compact',
    rangeLabel: `PC compact · ${platformBreakpoints.pcMin}–${platformBreakpoints.pcCompactMax}`,
    description: 'PC UI · 타이트 마진',
    width: 1280,
  },
  {
    key: 'pc-full',
    label: 'PC full',
    rangeLabel: `PC full · ≥${platformBreakpoints.pcFullMin}`,
    description: 'PC UI · wide shell 마진',
    width: platformBreakpoints.pcFullMin,
  },
  {
    key: 'live',
    label: 'Live',
    rangeLabel: '현재 브라우저 폭',
    description: '뷰포트 리사이즈 없이 실제 창 크기',
    width: null,
  },
] as const

type ViewportPresetKey = (typeof VIEWPORT_PRESETS)[number]['key']

const VIEWPORT_PREVIEW_QUERY = 'viewport-preview'

function isViewportPreviewEmbed() {
  return new URLSearchParams(window.location.search).get(VIEWPORT_PREVIEW_QUERY) === '1'
}

const viewportTabItems = VIEWPORT_PRESETS.map(preset => ({
  key: preset.key,
  label: preset.label,
}))

const arrowButtonSizes = ['large', 'medium'] as const
const arrowButtonVariants = ['primary', 'secondary'] as const
const badgeSizes = ['large', 'small'] as const
const categoryBadgeVariants = ['primary', 'secondary', 'closed'] as const
const categoryBadgeIconVariants = ['primary', 'secondary'] as const
const stateBadgeTones = ['progress', 'success', 'error', 'disabled'] as const
const buttonSizes = ['small', 'medium', 'large', 'xlarge'] as const
const buttonVariants = ['primary', 'secondary', 'tertiary', 'text'] as const
const inputSizes = ['medium', 'large', 'xlarge', 'mobile'] as const

const selectDemoOptions = [
  { value: 'edit', label: '수정하기' },
  { value: 'delete', label: '삭제하기' },
]
const paginationSizes = ['large', 'small'] as const

const authMockDataRows = [
  { label: '본인인증 이름', value: MOCK_VERIFIED_NAME },
  { label: '본인인증 휴대폰', value: MOCK_VERIFIED_PHONE },
  { label: '회원가입 중복 이메일', value: MOCK_DUPLICATE_EMAIL },
  { label: '관리자 등록 이메일', value: MOCK_ADMIN_REGISTERED_EMAIL },
  { label: '관리자 등록 판별 생년월일', value: MOCK_ADMIN_REGISTERED_BIRTH_DATE },
  { label: '비밀번호 찾기 — 미가입 이메일', value: 'ja@gmail.com' },
  { label: '이메일 찾기 결과 mock', value: 'Ja****@gmail.com' },
  { label: '이메일 ID 금칙어 예시', value: 'admin@test.com' },
  { label: '이메일 ID 공백 거부 예시', value: 'user name@test.com' },
  { label: '이메일 ID 형식 거부 예시', value: '.user@test.com' },
  {
    label: '관리자 등록 프로필 — 주소',
    value: `${MOCK_ADMIN_REGISTERED_PROFILE.address} ${MOCK_ADMIN_REGISTERED_PROFILE.addressDetail}`,
  },
] as const

type AuthGuideScenario = {
  title: string
  steps: readonly string[]
  href?: string
  buttonLabel?: string
}

const authGuideSections: { title: string; scenarios: readonly AuthGuideScenario[] }[] = [
  {
    title: '로그인 (/auth/sign-in)',
    scenarios: [
      {
        title: '일반 로그인 (Portal API)',
        steps: [
          '유효한 이메일 형식 입력 후 로그인하기 클릭 (validateEmailId 통과 필요)',
          '형식·금칙어·공백 오류 시 정책 안내 문구 표시 (예: admin@test.com, user name@test.com)',
          'VITE_API_SERVER 설정 후 Portal 로그인 API로 토큰 발급 → localStorage 토큰 저장',
          'URL에 ?redirect= 경로가 있으면 해당 경로로, 없으면 / 로 이동',
        ],
        href: '/auth/sign-in',
        buttonLabel: '로그인 화면',
      },
      {
        title: '관리자 등록 회원 — 최초 로그인',
        steps: [
          'Portal 로그인 응답의 registeredByAdmin 등 온보딩 플래그로 분기',
          '/auth/admin-registered/notice (최초 로그인 전용 UI)로 이동',
          '본인인증 후 비밀번호 변경하기 → birth → identity → change-password → confirm → (edit) → complete',
          'complete에서 온보딩 세션 종료 후 로그인 화면으로 이동',
        ],
        href: '/auth/sign-in',
        buttonLabel: '로그인 화면',
      },
      {
        title: '소셜 로그인',
        steps: [
          'Google / 네이버 / 카카오 아이콘 클릭',
          '/auth/social/error?reason=not-linked 로 이동 (연동 계정 없음 mock)',
        ],
      },
    ],
  },
  {
    title: '회원가입 (/auth/sign-up)',
    scenarios: [
      {
        title: '일반 회원가입',
        steps: [
          '스텝1~7 일반 플로우 (회원유형 → 생년월일·성별 → 본인인증 → 약관 → 이메일 → 비밀번호 → 프로필 → 확인)',
          '본인인증·프로필 단계 이름/휴대폰은 mock 고정값 표시',
          `이메일 중복확인(mock): ${MOCK_DUPLICATE_EMAIL} → "이미 가입된 이메일이에요."`,
          '금칙어: admin@test.com → "사용할 수 없는 이메일이에요. 다른 이메일을 입력해 주세요."',
          '원격 API(VITE_API_*): 이메일·약관·학교검색·본인인증(NICE) 실API / 세션 없으면 가입 완료 단계에서 안내',
          '가입 완료(mock·로컬·본인인증 mock) → /auth/sign-up/complete',
        ],
        href: '/auth/sign-up',
        buttonLabel: '회원가입 시작',
      },
      {
        title: '관리자 등록 회원 — 스텝3 본인인증 감지',
        steps: [
          '스텝1~2 일반과 동일',
          `스텝2 생년월일 ${MOCK_ADMIN_REGISTERED_BIRTH_DATE} 입력 후 스텝3 본인인증하기`,
          '회원가입 전용 관리자 등록 안내 (안내 박스 + 비밀번호 변경하기 / 이메일 찾기)',
          '비밀번호 변경하기 → change-password → confirm → complete (birth·identity 생략)',
        ],
        href: '/auth/sign-up',
        buttonLabel: '회원가입 시작',
      },
      {
        title: '관리자 등록 회원 — 이메일 중복확인',
        steps: [
          `이메일 단계에서 ${MOCK_ADMIN_REGISTERED_EMAIL} 중복확인`,
          '회원가입 전용 관리자 등록 안내 화면으로 이동',
        ],
        href: '/auth/sign-up',
        buttonLabel: '회원가입 시작',
      },
    ],
  },
  {
    title: '이메일 찾기 (/auth/find-email)',
    scenarios: [
      {
        title: '이메일 찾기 mock',
        steps: [
          '"본인인증 후 이메일 찾기" 클릭',
          '/auth/find-email/complete — jakorea@gmail.com(전체) 표시',
        ],
        href: '/auth/find-email',
        buttonLabel: '이메일 찾기',
      },
    ],
  },
  {
    title: '비밀번호 찾기 (/auth/find-password)',
    scenarios: [
      {
        title: '미가입 이메일 에러',
        steps: [
          'ja@gmail.com 입력 → 본인인증 하기',
          '"가입한 이메일을 찾지 못했어요. 입력한 정보를 다시 확인해 주세요."',
        ],
        href: '/auth/find-password',
        buttonLabel: '비밀번호 찾기',
      },
      {
        title: '정상 플로우',
        steps: ['그 외 유효한 이메일 → reset (새 비밀번호 2필드) → complete → sign-in'],
        href: '/auth/find-password',
        buttonLabel: '비밀번호 찾기',
      },
    ],
  },
  {
    title: '관리자 등록 회원 — 비밀번호 변경 (change-password mock)',
    scenarios: [
      {
        title: '검증 규칙',
        steps: [
          '현재 비밀번호 = 로그인 이메일(초기 비밀번호)과 일치해야 함',
          '새 비밀번호 = 이메일과 동일하면 에러',
          '새/확인 불일치, isValidMemberPassword 미충족 시 에러',
        ],
      },
    ],
  },
  {
    title: '소셜 계정 연결 (/auth/sign-up/social-connect)',
    scenarios: [
      {
        title: '연결 mock',
        steps: [
          'Google 선택 → complete · 네이버 → connection-failed · 카카오 → already-linked',
          'complete / error 화면으로 이동',
        ],
        href: '/auth/sign-up/social-connect',
        buttonLabel: '소셜 연결',
      },
    ],
  },
]

const authRouteLinks = [
  { label: '로그인', href: '/auth/sign-in' },
  { label: '회원가입', href: '/auth/sign-up' },
  { label: '관리자 등록 안내', href: '/auth/admin-registered/notice' },
  { label: '이메일 찾기', href: '/auth/find-email' },
  { label: '비밀번호 찾기', href: '/auth/find-password' },
  { label: '로그인 필요', href: '/auth/required' },
  { label: '마이페이지', href: MYPAGE_PATH },
  { label: '소셜 오류', href: '/auth/social/error?reason=not-linked' },
] as const

export function DesignSystemPage() {
  const [numberedPage, setNumberedPage] = useState(1)
  const [compactPage, setCompactPage] = useState(1)
  const [underlineIsolatedTab, setUnderlineIsolatedTab] = useState('tab-1')
  const [underlineBorderedTab, setUnderlineBorderedTab] = useState('tab-1')
  const [pillLargeTab, setPillLargeTab] = useState('pill-1')
  const [pillMediumTab, setPillMediumTab] = useState('pill-1')
  const [categoryTab, setCategoryTab] = useState('pill-1')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFilterValue, setSearchFilterValue] = useState('all')
  const [searchFilterStatus, setSearchFilterStatus] = useState('all')
  const [searchDateFilterValue, setSearchDateFilterValue] = useState('all')
  const [selectValue, setSelectValue] = useState('')
  const [selectCompletedValue, setSelectCompletedValue] = useState('edit')
  const [toggleLarge, setToggleLarge] = useState(false)
  const [toggleSmall, setToggleSmall] = useState(true)
  const [toggleText, setToggleText] = useState(false)
  const [toggleSwitch, setToggleSwitch] = useState(true)
  const [layoutSearchQuery, setLayoutSearchQuery] = useState('')
  const [layoutFilterTarget, setLayoutFilterTarget] = useState('all')
  const [layoutFilterStatus, setLayoutFilterStatus] = useState('all')
  const [layoutFilterOrg, setLayoutFilterOrg] = useState('all')
  const [layoutSort, setLayoutSort] = useState<(typeof layoutSortOptions)[number]['key']>('latest')
  const [layoutPage, setLayoutPage] = useState(1)
  const [richTextPreview, setRichTextPreview] = useState('')
  const [richTextHtmlPreview, setRichTextHtmlPreview] = useState('')
  const [isSocialConnectConsentOpen, setIsSocialConnectConsentOpen] = useState(false)
  const [openTermsType, setOpenTermsType] = useState<TermsViewType | null>(null)
  const [termsModalWithConsent, setTermsModalWithConsent] = useState(true)
  const [termsModalAgreed, setTermsModalAgreed] = useState(false)
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isNewsletterSubscribeOpen, setIsNewsletterSubscribeOpen] = useState(false)
  const [isLargeModalOpen, setIsLargeModalOpen] = useState(false)
  const [isBottomModalOpen, setIsBottomModalOpen] = useState(false)
  const [isFullModalOpen, setIsFullModalOpen] = useState(false)
  const [isAddressSearchModalOpen, setIsAddressSearchModalOpen] = useState(false)
  const [selectedAddress, setSelectedAddress] = useState('')
  const [isSchoolSearchModalOpen, setIsSchoolSearchModalOpen] = useState(false)
  const [schoolSearchKindFilter, setSchoolSearchKindFilter] = useState<string | undefined>()
  const [selectedSchool, setSelectedSchool] = useState('')
  const [isElectronicSignatureOpen, setIsElectronicSignatureOpen] = useState(false)
  const [isElectronicSignatureEditConfirmOpen, setIsElectronicSignatureEditConfirmOpen] =
    useState(false)
  const [lastElectronicSignaturePreview, setLastElectronicSignaturePreview] = useState('')
  const [stepProgressCurrent, setStepProgressCurrent] = useState(3)
  const [devMemberProfile, setDevMemberProfileState] = useState<PlatformMemberProfile>(() =>
    getDevMemberProfile()
  )
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth)
  const [viewportPreset, setViewportPreset] = useState<ViewportPresetKey>('live')
  const [isViewportPreview] = useState(() => isViewportPreviewEmbed())

  useEffect(() => {
    const handleResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const handleDevMemberProfileChange = (profile: PlatformMemberProfile) => {
    setDevMemberProfile(profile)
    setDevMemberProfileState(profile)
  }

  const activeViewportPreset =
    VIEWPORT_PRESETS.find(preset => preset.key === viewportPreset) ?? VIEWPORT_PRESETS[3]
  const isFramedViewport = !isViewportPreview && viewportPreset !== 'live'
  const effectiveViewportWidth = isViewportPreview
    ? viewportWidth
    : (activeViewportPreset.width ?? viewportWidth)
  const isMobileHeader = effectiveViewportWidth <= platformBreakpoints.belowPcMax
  const isPcFull = effectiveViewportWidth >= platformBreakpoints.pcFullMin
  const layoutBandLabel = isMobileHeader
    ? `Mobile (≤${platformBreakpoints.belowPcMax})`
    : isPcFull
      ? `PC full (≥${platformBreakpoints.pcFullMin})`
      : `PC compact (${platformBreakpoints.pcMin}–${platformBreakpoints.pcCompactMax})`
  const headerModeLabel = isMobileHeader
    ? `모바일 헤더 (≤${platformBreakpoints.belowPcMax})`
    : `PC 헤더 (≥${platformBreakpoints.pcMin})`

  const { editor, api } = useRichTextEditor({
    enabled: true,
    initialContent: '**Platform** rich text 데모',
    contentFormat: 'markdown',
    placeholder: '내용을 입력해 주세요.',
  })

  const viewportToolbar = !isViewportPreview ? (
    <div
      className={isFramedViewport ? styles.viewportToolbarOverlay : styles.viewportToolbar}
    >
      <div className={styles.viewportToolbarTop}>
        <div className={styles.viewportToolbarInfo}>
          <PFText as="div" typo="bd-sm-sb" color="black">
            반응형 프리뷰
          </PFText>
          <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
            {activeViewportPreset.rangeLabel}
            {activeViewportPreset.width != null ? ` · ${activeViewportPreset.width}px` : ` · ${viewportWidth}px`}
            {' · '}
            {layoutBandLabel}
            {' · '}
            {headerModeLabel}
            {' · '}
            {activeViewportPreset.description}
          </PFText>
        </div>
      </div>
      <PFTabs
        items={viewportTabItems}
        value={viewportPreset}
        onChange={key => setViewportPreset(key as ViewportPresetKey)}
        variant="pill"
        size="medium"
        ariaLabel="반응형 프리셋"
        className={styles.viewportTabs}
      />
    </div>
  ) : null

  if (isFramedViewport) {
    return (
      <div className={styles.viewportShell}>
        {viewportToolbar}
        <div className={styles.viewportStage}>
          <iframe
            className={styles.viewportFrame}
            title={`반응형 프리뷰 ${activeViewportPreset.label}`}
            src={`/design-system?${VIEWPORT_PREVIEW_QUERY}=1`}
            style={{ width: activeViewportPreset.width ?? undefined }}
          />
        </div>
      </div>
    )
  }

  return (
    <section className={styles.page}>
      {viewportToolbar}

      {isViewportPreview ? (
        <div className={styles.viewportPreviewBadge}>
          <PFText as="div" typo="bd-sm-sb" color="black">
            Viewport preview embed
          </PFText>
          <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
            {viewportWidth}px · {layoutBandLabel} · {headerModeLabel}
          </PFText>
        </div>
      ) : null}

      <div className={styles.header}>
        <PFText as="div" typo="hd-lg" color="black">
          Platform Design System
        </PFText>
        <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
          shared/ui 공통 컴포넌트와 스타일 토큰 쇼케이스입니다. (`/design-system`) 상단 탭으로
          반응형 3구간(Mobile · PC compact · PC full)을 확인할 수 있습니다.
        </PFText>
        <nav className={styles.dsNav} aria-label="디자인 시스템 섹션">
          {designSystemNav.map(item => (
            <a key={item.id} className={styles.dsNavLink} href={`#${item.id}`}>
              {item.label}
            </a>
          ))}
        </nav>
      </div>

      <div className={styles.section} id="breakpoints">
        <PFText as="div" typo="hl-sm" color="black">
          Breakpoints
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          토큰: <code>shared/styles/breakpoints.css</code> · JS:{' '}
          <code>shared/lib/breakpoints.ts</code> · CSS custom media
        </PFText>
        <div className={styles.breakpointGrid}>
          {BREAKPOINT_RULES.map(rule => (
            <article key={rule.key} className={styles.breakpointCard} data-range={rule.key}>
              <PFText as="div" typo="bd-md-sb" color="black">
                {rule.label}
              </PFText>
              <PFText as="p" typo="hl-sm" color="primary-500">
                {rule.range}
              </PFText>
              <code className={styles.breakpointCode}>{rule.media}</code>
              <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
                {rule.query}
              </PFText>
              <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
                {rule.description}
              </PFText>
            </article>
          ))}
        </div>
        <div className={styles.usageCard}>
          <PFText as="div" typo="bd-sm-sb" color="black">
            CSS · JS 사용 예시
          </PFText>
          <code className={styles.codeBlock}>
            {`@media (--bp-below-pc) { /* mobile ~1079 */ }
@media (--bp-pc-up) { /* 1080+ shared PC */ }
@media (--bp-pc-compact) { /* 1080~1599 only */ }
@media (--bp-pc-full-up) { /* 1600+ */ }

platformMediaQueries.belowPc | pcUp | pcCompact | pcFullUp`}
          </code>
          <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
            현재 폭: {effectiveViewportWidth}px · {layoutBandLabel}
          </PFText>
        </div>
      </div>

      <div className={styles.section} id="typography">
        <PFText as="div" typo="hl-sm" color="black">
          Typography
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          토큰 파일: <code>shared/styles/typography.css</code> · PFText{' '}
          <code>typo</code> prop · 형식: typo-&#123;분류&#125;-&#123;크기&#125;-&#123;굵기&#125;
        </PFText>

        <div className={styles.usageCard}>
          <PFText as="div" typo="bd-sm-sb" color="black">
            프로그램 목록 · 상단 타이틀
          </PFText>
          <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
            Figma Pagetitle/Large · Primary_GR_01 (text gradient fill)
          </PFText>
          <code className={styles.codeBlock}>
            {'<PFText as="h1" typo="page-title" color="gradient-primary-01">'}
          </code>
          <PFText as="p" typo="page-title" color="gradient-primary-01" className={styles.pageTitleSample}>
            나에게 맞는
            <br />
            프로그램을 찾아볼까요?
          </PFText>
        </div>

        <div className={styles.usageCard}>
          <PFText as="div" typo="bd-sm-sb" color="black">
            참여하기 리스트 · 운영 일정
          </PFText>
          <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
            Figma Body/Medium/medium · primary-500 · text-align right
          </PFText>
          <code className={styles.codeBlock}>
            {
              '<p className={styles.operatingPeriod}><PFText typo="bd-md-md" color="primary-500">'
            }
          </code>
          <p className={styles.scheduleSample}>
            <PFText as="span" typo="bd-md-md" color="primary-500">
              2026.04.03(금) – 2026.11.20(금)
            </PFText>
          </p>
        </div>

        <div className={styles.tokenTableWrap}>
          <table className={styles.tokenTable}>
            <thead>
              <tr>
                <th>CSS token</th>
                <th>PFText</th>
                <th>Figma</th>
                <th>Size</th>
                <th>Weight</th>
                <th>LH</th>
                <th>Tracking</th>
                <th>Sample</th>
              </tr>
            </thead>
            <tbody>
              {typographyTokenSpecs.map(item => (
                <tr key={item.token} className={'note' in item ? styles.tokenRowHighlight : undefined}>
                  <td>
                    <code>{item.token}</code>
                    {'note' in item ? (
                      <span className={styles.tokenNote}>{item.note}</span>
                    ) : null}
                  </td>
                  <td>
                    <code>{item.pfText}</code>
                  </td>
                  <td>{item.figma}</td>
                  <td>{item.size}</td>
                  <td>{item.weight}</td>
                  <td>{item.lineHeight}</td>
                  <td>{item.letterSpacing}</td>
                  <td>
                    <PFText as="span" typo={item.pfText} color="black">
                      가나다 Aa 12
                    </PFText>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={styles.section} id="color">
        <PFText as="div" typo="hl-sm" color="black">
          Color
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          토큰 파일: <code>shared/styles/color.css</code> · 교육 대상/상태:{' '}
          <code>shared/lib/education-level-colors.ts</code> · 그라디언트 텍스트 유틸:{' '}
          <code>shared/styles/text-gradient.css</code> · PFText <code>color</code> prop은 솔리드 +
          gradient-primary-0* 텍스트 필을 노출합니다.
        </PFText>

        {colorTokenGroups.map(group => (
          <div key={group.id} className={styles.colorGroup}>
            <PFText as="div" typo="bd-md-sb" color="black">
              {group.label}
            </PFText>
            <div className={styles.colorSwatchGrid}>
              {group.tokens.map(token => {
                const isLight =
                  token.hex.toUpperCase() === '#FFFFFF' ||
                  token.hex.toUpperCase().startsWith('#F') ||
                  token.hex.toUpperCase().startsWith('#E') ||
                  token.hex.toUpperCase().startsWith('#D') ||
                  token.hex.toUpperCase().startsWith('#C') ||
                  ('isGradient' in token && token.isGradient)
                return (
                  <div
                    key={token.cssVar}
                    className={[
                      styles.colorSwatch,
                      'note' in token ? styles.colorSwatchHighlight : undefined,
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div
                      className={[styles.colorSwatchChip, isLight ? styles.colorSwatchChipBordered : undefined]
                        .filter(Boolean)
                        .join(' ')}
                      style={{ background: `var(${token.cssVar})` }}
                    />
                    <div className={styles.colorSwatchMeta}>
                      <code className={styles.colorSwatchVar}>{token.cssVar}</code>
                      <span className={styles.colorSwatchHex}>{token.hex}</span>
                      {'figma' in token && token.figma ? (
                        <span className={styles.tokenNote}>{token.figma}</span>
                      ) : null}
                      {'utility' in token && token.utility ? (
                        <span className={styles.tokenNote}>
                          utility: .{token.utility}
                        </span>
                      ) : null}
                      {'pfText' in token && token.pfText ? (
                        <span className={styles.tokenNote}>PFText color=&quot;{token.pfText}&quot;</span>
                      ) : null}
                      {'pfText' in token && token.pfText ? (
                        <PFText as="span" typo="hl-sm" color={token.pfText} className={styles.gradientTextSample}>
                          가나다 Gradient
                        </PFText>
                      ) : null}
                      {'note' in token && token.note ? (
                        <span className={styles.tokenNote}>{token.note}</span>
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
            {group.id === 'education-level' ? (
              <div className={styles.educationLevelDemo}>
                <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
                  교재 디렉터리 리스트 용법 — <code>getEducationLevelColor(key)</code> → 좌측 보더 +
                  우측 라벨
                </PFText>
                <div className={styles.educationLevelList}>
                  {EDUCATION_LEVEL_KEYS.map(key => {
                    const levelColor = getEducationLevelColor(key)
                    return (
                      <div
                        key={key}
                        className={styles.educationLevelRow}
                        style={{ borderLeftColor: levelColor, color: levelColor }}
                      >
                        <PFText as="span" typo="bd-lg-sb" color="black">
                          샘플 콘텐츠 · {key}
                        </PFText>
                        <span className={styles.educationLevelLabel}>
                          <span className="typo-bd-md-sb">{EDUCATION_LEVEL_LABELS[key]}</span>
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <div className={styles.section} id="spacing">
        <PFText as="div" typo="hl-sm" color="black">
          Spacing
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          토큰 파일: <code>shared/styles/size.css</code> · gap / padding / margin에{' '}
          <code>var(--spacing-*)</code> 사용
        </PFText>
        <div className={styles.tokenTableWrap}>
          <table className={styles.tokenTable}>
            <thead>
              <tr>
                <th>Token</th>
                <th>Value</th>
                <th>Preview</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {spacingTokenSpecs.map(item => (
                <tr
                  key={item.cssVar}
                  className={'note' in item ? styles.tokenRowHighlight : undefined}
                >
                  <td>
                    <code>{item.cssVar}</code>
                  </td>
                  <td>{item.value}</td>
                  <td>
                    <div className={styles.spacingBarTrack}>
                      <span
                        className={styles.spacingBarMark}
                        style={{ width: `var(${item.cssVar})` }}
                      />
                    </div>
                  </td>
                  <td>{'note' in item ? item.note : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={styles.section} id="buttons">
        <PFText as="div" typo="hl-sm" color="black">
          PFArrowButton
        </PFText>
        <div className={styles.buttonStack}>
          {arrowButtonVariants.map(variant => (
            <div className={styles.buttonRow} key={variant}>
              <PFText typo="label-md" color="neutral-cool-500">
                {variant}
              </PFText>
              <div className={styles.buttonList}>
                {arrowButtonSizes.map(size => (
                  <PFArrowButton
                    key={`${variant}-${size}`}
                    size={size}
                    variant={variant}
                    aria-label={`${variant} ${size} arrow`}
                  />
                ))}
                <PFArrowButton variant={variant} disabled aria-label={`${variant} disabled`} />
                <PFArrowButton
                  variant={variant}
                  decorative
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFChevronButton
        </PFText>
        <div className={styles.buttonStack}>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              large (default)
            </PFText>
            <div className={styles.buttonList}>
              <PFChevronButton direction="left" aria-label="이전 large" />
              <PFChevronButton direction="right" aria-label="다음 large" />
              <PFChevronButton direction="left" disabled aria-label="이전 large disabled" />
              <PFChevronButton direction="right" disabled aria-label="다음 large disabled" />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              small
            </PFText>
            <div className={styles.buttonList}>
              <PFChevronButton size="small" direction="left" aria-label="이전 small" />
              <PFChevronButton size="small" direction="right" aria-label="다음 small" />
              <PFChevronButton
                size="small"
                direction="left"
                disabled
                aria-label="이전 small disabled"
              />
              <PFChevronButton
                size="small"
                direction="right"
                disabled
                aria-label="다음 small disabled"
              />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              decorative
            </PFText>
            <div className={styles.buttonList}>
              <PFChevronButton direction="left" decorative />
              <PFChevronButton direction="right" decorative />
              <PFChevronButton size="small" direction="left" decorative />
              <PFChevronButton size="small" direction="right" decorative />
            </div>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFCircleIconButton
        </PFText>
        <div className={styles.buttonStack}>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              forward (Page)
            </PFText>
            <div className={styles.buttonList}>
              <PFCircleIconButton icon="forward" aria-label="이동" />
              <PFCircleIconButton icon="forward" disabled aria-label="이동 disabled" />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              search (More)
            </PFText>
            <div className={styles.buttonList}>
              <PFCircleIconButton icon="search" aria-label="검색" />
              <PFCircleIconButton icon="search" disabled aria-label="검색 disabled" />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              refresh
            </PFText>
            <div className={styles.buttonList}>
              <PFCircleIconButton icon="refresh" aria-label="새로고침" />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              delete
            </PFText>
            <div className={styles.buttonList}>
              <PFCircleIconButton icon="delete" aria-label="삭제" />
              <PFCircleIconButton icon="delete" disabled aria-label="삭제 disabled" />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              eventCalendar (Class)
            </PFText>
            <div className={styles.buttonList}>
              <PFCircleIconButton icon="eventCalendar" aria-label="일정" />
              <PFCircleIconButton icon="eventCalendar" disabled aria-label="일정 disabled" />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              scrollTop (FAB)
            </PFText>
            <div className={styles.buttonList}>
              <PFCircleIconButton icon="scrollTop" aria-label="맨 위로" />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              decorative
            </PFText>
            <div className={styles.buttonList}>
              <PFCircleIconButton icon="forward" decorative />
              <PFCircleIconButton icon="refresh" decorative />
            </div>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFCarouselButton
        </PFText>
        <div className={styles.buttonStack}>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              large
            </PFText>
            <div className={styles.buttonList}>
              <PFCarouselButton size="large" direction="left" aria-label="이전 large" />
              <PFCarouselButton size="large" direction="right" aria-label="다음 large" />
              <PFCarouselButton
                size="large"
                direction="left"
                disabled
                aria-label="이전 large disabled"
              />
              <PFCarouselButton
                size="large"
                direction="right"
                disabled
                aria-label="다음 large disabled"
              />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              small
            </PFText>
            <div className={styles.buttonList}>
              <PFCarouselButton size="small" direction="left" aria-label="이전 small" />
              <PFCarouselButton size="small" direction="right" aria-label="다음 small" />
              <PFCarouselButton
                size="small"
                direction="left"
                disabled
                aria-label="이전 small disabled"
              />
              <PFCarouselButton
                size="small"
                direction="right"
                disabled
                aria-label="다음 small disabled"
              />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              decorative
            </PFText>
            <div className={styles.buttonList}>
              <PFCarouselButton size="large" direction="left" decorative />
              <PFCarouselButton size="large" direction="right" decorative />
              <PFCarouselButton size="small" direction="left" decorative />
              <PFCarouselButton size="small" direction="right" decorative />
            </div>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFPageButton
        </PFText>
        <div className={styles.buttonStack}>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              large
            </PFText>
            <div className={styles.buttonList}>
              <PFPageButton size="large" direction="left" aria-label="이전 large" />
              <PFPageButton size="large" direction="right" aria-label="다음 large" />
              <PFPageButton size="large" direction="left" disabled aria-label="이전 large disabled" />
              <PFPageButton size="large" direction="right" disabled aria-label="다음 large disabled" />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText typo="label-md" color="neutral-cool-500">
              small
            </PFText>
            <div className={styles.buttonList}>
              <PFPageButton size="small" direction="left" aria-label="이전 small" />
              <PFPageButton size="small" direction="right" aria-label="다음 small" />
              <PFPageButton size="small" direction="left" disabled aria-label="이전 small disabled" />
              <PFPageButton size="small" direction="right" disabled aria-label="다음 small disabled" />
            </div>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFButton
        </PFText>
        <div className={styles.buttonStack}>
          {buttonVariants.map(variant => (
            <div className={styles.buttonRow} key={variant}>
              <PFText as="span" typo="label-md" color="neutral-cool-500">
                {variant}
              </PFText>
              <div className={styles.buttonList}>
                {buttonSizes.map(size => (
                  <PFButton size={size} variant={variant} key={`${variant}-${size}`}>
                    {size}
                  </PFButton>
                ))}
                <PFButton variant={variant} selected>
                  selected
                </PFButton>
                <PFButton variant={variant} disabled>
                  disabled
                </PFButton>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFFileDownload
        </PFText>
        <div className={styles.buttonStack}>
          <PFFileDownload fileName="[명단] UJAT 36기 최종합격 명단.pdf" />
          <PFFileDownload fileName="[안내문] UJAT 36기 향후 일정 안내 아주_긴_파일명_말줄임_테스트.pdf" />
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFAttachmentDropdown
        </PFText>
        <div className={styles.buttonStack}>
          <PFAttachmentDropdown
            files={[{ fileName: '디지털 범죄예방 코믹북.pdf' }]}
          />
          <PFAttachmentDropdown
            files={[
              { fileName: '디지털 범죄예방 코믹북.pdf' },
              { fileName: '디지털 범죄예방 코믹북_2.pdf' },
            ]}
          />
        </div>
      </div>

      <ActionButtonSections />

      <div className={styles.section} id="badges">
        <PFText as="div" typo="hl-sm" color="black">
          PFCategoryBadge
        </PFText>
        <div className={styles.buttonStack}>
          {categoryBadgeVariants.map(variant => (
            <div className={styles.buttonRow} key={variant}>
              <PFText as="span" typo="label-md" color="neutral-cool-500">
                {variant}
              </PFText>
              <div className={styles.buttonList}>
                {badgeSizes.map(size => (
                  <PFCategoryBadge key={`${variant}-${size}`} size={size} variant={variant}>
                    카테고리
                  </PFCategoryBadge>
                ))}
              </div>
            </div>
          ))}
          {categoryBadgeIconVariants.map(iconVariant => (
            <div className={styles.buttonRow} key={`icon-${iconVariant}`}>
              <PFText as="span" typo="label-md" color="neutral-cool-500">
                icon / {iconVariant}
              </PFText>
              <div className={styles.buttonList}>
                {badgeSizes.map(size => (
                  <PFCategoryBadge
                    key={`icon-${iconVariant}-${size}`}
                    size={size}
                    iconVariant={iconVariant}
                    icon={
                      <img
                        src={searchMintIconUrl}
                        alt=""
                        width={16}
                        height={16}
                        aria-hidden="true"
                      />
                    }
                  >
                    카테고리
                  </PFCategoryBadge>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFStateBadge
        </PFText>
        <div className={styles.buttonStack}>
          {stateBadgeTones.map(tone => (
            <div className={styles.buttonRow} key={tone}>
              <PFText as="span" typo="label-md" color="neutral-cool-500">
                {tone}
              </PFText>
              <div className={styles.buttonList}>
                {badgeSizes.map(size => (
                  <PFStateBadge key={`${tone}-${size}`} size={size} tone={tone}>
                    상태
                  </PFStateBadge>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFMetaBadge
        </PFText>
        <div className={styles.buttonList}>
          <PFMetaBadge
            icon={<img src={searchMintIconUrl} alt="" width={16} height={16} aria-hidden="true" />}
            primary="text"
            secondary="text"
          />
          <PFMetaBadge
            icon={<img src={searchMintIconUrl} alt="" width={16} height={16} aria-hidden="true" />}
            primary="학교"
            secondary="서울"
          />
        </div>
      </div>

      <EmploymentBadgeSection />

      <div className={styles.section} id="forms">
        <PFText as="div" typo="hl-sm" color="black">
          PFInfoReview
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          읽기 전용 확인 목록. 세로 행(라벨 120px + 값), 첫 행만 민트 보더. 회원가입 확인·설정 보기에서
          사용합니다.
        </PFText>
        <PFInfoReview
          rows={[
            { label: '이름', value: '홍길동' },
            { label: '연락처', value: '010-1234-5678' },
            { label: '이메일', value: 'hong@example.com' },
          ]}
        />
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFFormFieldTable
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          입력 폼 테이블 셸. 회색 라벨 칸 + 흰 값 칸. <code>PFFormFieldRow</code> +{' '}
          <code>PFFormField</code>와 함께 씁니다. <code>radius=&quot;rounded&quot;</code>는 24px 라운드(정산 정보
          등). 강사신청·동의서 작성은 기본 16px입니다.
        </PFText>
        <div className={styles.stack}>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              Row type=&quot;single&quot;
            </PFText>
            <PFFormFieldTable>
              <PFFormFieldRow>
                <PFFormField label="이름" required>
                  <PFTextInput placeholder="이름을 입력해 주세요" defaultValue="홍길동" />
                </PFFormField>
              </PFFormFieldRow>
              <PFFormFieldRow>
                <PFFormField label="연락처">
                  <PFTextInput placeholder="연락처" defaultValue="010-1234-5678" />
                </PFFormField>
              </PFFormFieldRow>
            </PFFormFieldTable>
          </div>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              Row type=&quot;double&quot; · radius=&quot;rounded&quot;
            </PFText>
            <PFFormFieldTable radius="rounded">
              <PFFormFieldRow type="double">
                <PFFormField label="지급조서 처리 현황">확인진행중</PFFormField>
                <PFFormField label="프로그램 진행 회차">3/7 건 (강의 진행 회차 기준)</PFFormField>
              </PFFormFieldRow>
            </PFFormFieldTable>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFDataTable
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          다행 목록용 그리드. <code>PFFormFieldTable</code>의 형제이며 양식 라벨/값 셸이 아닙니다. 제목·건수는
          호출부에서 둡니다.
        </PFText>
        <div className={styles.usageCard}>
          <PFDataTable
            rowKey={row => String(row.no)}
            columns={[
              { key: 'no', label: 'No.', width: '72px', render: row => row.no },
              { key: 'name', label: '기관명', align: 'left', render: row => row.name },
              { key: 'region', label: '기관 소재지', align: 'left', render: row => row.region },
            ]}
            rows={[
              { no: 1, name: '서울초등학교', region: '서울 종로구' },
              { no: 2, name: '한강중학교', region: '서울 마포구' },
            ]}
          />
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFTextInput
        </PFText>
        <div className={styles.inputStack}>
          {inputSizes.map(size => (
            <div className={styles.inputRow} key={size}>
              <PFText as="span" typo="label-md" color="neutral-cool-500">
                {size}
              </PFText>
              <PFTextInput size={size} label="Label" placeholder="text" required />
              <PFTextInput size={size} label="Label" placeholder="text" defaultValue="text" />
              <PFTextInput size={size} label="Label" placeholder="text" hasIcon />
              <PFTextInput
                size={size}
                label="Label"
                placeholder="text"
                defaultValue="text"
                disabled
              />
              <PFTextInput size={size} label="Label" placeholder="text" defaultValue="text" error />
              <PFTextInput
                size={size}
                label="Label"
                placeholder="text"
                message="안내 메시지"
                messageStatus="neutral"
              />
              <PFTextInput
                size={size}
                label="Label"
                placeholder="text"
                defaultValue="text"
                message="사용 가능한 값입니다."
                messageStatus="success"
              />
              <PFTextInput
                size={size}
                label="Label"
                placeholder="text"
                defaultValue="text"
                error
                message="오류 메시지"
                messageStatus="error"
              />
            </div>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFTextarea
        </PFText>
        <div className={styles.inputStack}>
          {inputSizes.map(size => (
            <div className={styles.inputRow} key={size}>
              <PFText as="span" typo="label-md" color="neutral-cool-500">
                {size}
              </PFText>
              <PFTextarea size={size} label="Label" placeholder="text" required />
              <PFTextarea size={size} label="Label" placeholder="text" defaultValue="text" />
              <PFTextarea
                size={size}
                label="Label"
                placeholder="text"
                defaultValue="text"
                disabled
              />
              <PFTextarea size={size} label="Label" placeholder="text" defaultValue="text" error />
              <PFTextarea
                size={size}
                label="Label"
                placeholder="text"
                message="안내 메시지"
                messageStatus="neutral"
              />
              <PFTextarea
                size={size}
                label="Label"
                placeholder="text"
                defaultValue="text"
                message="사용 가능한 값입니다."
                messageStatus="success"
              />
              <PFTextarea
                size={size}
                label="Label"
                placeholder="text"
                defaultValue="text"
                error
                message="오류 메시지"
                messageStatus="error"
              />
            </div>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFDateInput
        </PFText>
        <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
          선택 가능 연도: {DATE_INPUT_MIN_YEAR}년 ~ {getDateInputMaxYear()}년 (당일 + 10년). `picker`로
          일·월·년 단위를 지정합니다.
        </PFText>
        <div className={styles.inputStack}>
          {inputSizes.map(size => (
            <div className={styles.inputRow} key={size}>
              <PFText as="span" typo="label-md" color="neutral-cool-500">
                {size}
              </PFText>
              <PFDateInput size={size} label="Label" placeholder="text" required />
              <PFDateInput size={size} label="Label" placeholder="text" defaultValue="2026-03-21" />
              <PFDateInput
                size={size}
                label="Label"
                placeholder="text"
                defaultValue="2026-03-21"
                disabled
              />
              <PFDateInput
                size={size}
                label="Label"
                placeholder="text"
                defaultValue="2026-03-21"
                error
                message="오류 메시지"
                messageStatus="error"
              />
            </div>
          ))}
          <div className={styles.inputRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              picker
            </PFText>
            <PFDateInput picker="date" label="일" placeholder="YYYY-MM-DD" defaultValue="2026-03-21" />
            <PFDateInput picker="month" label="월" placeholder="YYYY-MM" defaultValue="2026-03" />
            <PFDateInput picker="year" label="년" placeholder="YYYY" defaultValue="2026" />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFSelect
        </PFText>
        <div className={styles.inputStack}>
          {inputSizes.map(size => (
            <div className={styles.inputRow} key={size}>
              <PFText as="span" typo="label-md" color="neutral-cool-500">
                {size}
              </PFText>
              <PFSelect
                size={size}
                label="Label"
                placeholder="text"
                options={selectDemoOptions}
                value={selectValue}
                onValueChange={setSelectValue}
                required
              />
              <PFSelect
                size={size}
                label="Label"
                placeholder="text"
                options={selectDemoOptions}
                value={selectCompletedValue}
                onValueChange={setSelectCompletedValue}
              />
              <PFSelect
                size={size}
                label="Label"
                placeholder="text"
                options={selectDemoOptions}
                value="edit"
                onValueChange={() => undefined}
                disabled
              />
              <PFSelect
                size={size}
                label="Label"
                placeholder="text"
                options={selectDemoOptions}
                value="edit"
                onValueChange={() => undefined}
                error
                message="오류 메시지"
                messageStatus="error"
              />
            </div>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFSearchInput
        </PFText>
        <div className={styles.searchStack}>
          <PFSearchInput value={searchQuery} onValueChange={setSearchQuery} />
          <PFSearchInput defaultValue="기업가 정신" />
          <PFSearchInput disabled placeholder="disabled" />
          <PFSearchInput
            variant="outlined"
            placeholder="제목, 내용으로 검색해 보세요"
            value={searchQuery}
            onValueChange={setSearchQuery}
          />
          <PFSearchInput variant="outlined" defaultValue="기업가 정신" />
          <PFSearchInput variant="outlined" disabled placeholder="disabled" />
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFSearchFilter
        </PFText>
        <div className={styles.searchStack}>
          <div className={styles.searchFilterRow}>
            <PFSearchFilter
              label="교육대상"
              options={educationTargetFilterOptions}
              value={searchFilterValue}
              onChange={setSearchFilterValue}
            />
            <PFSearchFilter
              label="모집현황"
              options={recruitmentStatusFilterOptions}
              value={searchFilterStatus}
              onChange={setSearchFilterStatus}
            />
            <PFSearchFilter
              label="모집현황"
              options={recruitmentStatusFilterOptions}
              value="all"
              onChange={() => undefined}
              disabled
            />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFSearchDateFilter
        </PFText>
        <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
          목록 필터용 날짜 범위 선택. `PFSearchFilter`와 동일한 트리거 스타일이며, 팝오버에서
          `PFDatePickerCalendar` range 모드를 사용합니다.
        </PFText>
        <div className={styles.searchStack}>
          <div className={styles.searchFilterRow}>
            <PFSearchDateFilter
              label="기간"
              value={searchDateFilterValue}
              onChange={setSearchDateFilterValue}
            />
            <PFSearchDateFilter
              label="기간"
              value="2026-01-01~2026-03-31"
              onChange={() => undefined}
            />
            <PFSearchDateFilter
              label="기간"
              value="all"
              onChange={() => undefined}
              disabled
            />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFCheckbox
        </PFText>
        <div className={styles.checkboxStack}>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              large
            </PFText>
            <div className={styles.buttonList}>
              <PFCheckbox size="large">text</PFCheckbox>
              <PFCheckbox size="large" defaultChecked>
                text
              </PFCheckbox>
              <PFCheckbox size="large" disabled>
                text
              </PFCheckbox>
              <PFCheckbox size="large" defaultChecked disabled>
                text
              </PFCheckbox>
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              small
            </PFText>
            <div className={styles.buttonList}>
              <PFCheckbox size="small">text</PFCheckbox>
              <PFCheckbox size="small" defaultChecked>
                text
              </PFCheckbox>
              <PFCheckbox size="small" disabled>
                text
              </PFCheckbox>
              <PFCheckbox size="small" defaultChecked disabled>
                text
              </PFCheckbox>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFToggle
        </PFText>
        <div className={styles.toggleStack}>
          <PFToggle variant="check-large" checked={toggleLarge} onChange={setToggleLarge}>
            <PFText typo="bd-lg-sb" color="inherit">
              전체 동의하기
            </PFText>
          </PFToggle>
          <PFToggle variant="check-small" checked={toggleSmall} onChange={setToggleSmall}>
            <PFText typo="bd-md-md" color="black">
              서비스 이용약관
            </PFText>
          </PFToggle>
          <PFToggle
            variant="text"
            checked={toggleText}
            onChange={setToggleText}
            offLabel="선택"
            onLabel="필수"
          />
          <PFToggle
            variant="text"
            checked={!toggleText}
            onChange={checked => setToggleText(!checked)}
            offLabel="오름차순"
            onLabel="내림차순"
          />
          <PFToggle variant="switch" checked={toggleSwitch} onChange={setToggleSwitch} aria-label="스위치" />
        </div>
      </div>

      <PickerSections />

      <FormComposeSections />

      <div className={styles.section} id="navigation">
        <PFText as="div" typo="hl-sm" color="black">
          PFStepProgress
        </PFText>
        <div className={styles.buttonStack}>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              step {stepProgressCurrent} / 7
            </PFText>
            <div className={styles.buttonList}>
              <PFButton
                size="small"
                variant="tertiary"
                onClick={() => setStepProgressCurrent(step => Math.max(1, step - 1))}
              >
                이전
              </PFButton>
              <PFButton
                size="small"
                variant="tertiary"
                onClick={() => setStepProgressCurrent(step => Math.min(7, step + 1))}
              >
                다음
              </PFButton>
            </div>
          </div>
          <PFStepProgress currentStep={stepProgressCurrent} totalSteps={7} />
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFPagination
        </PFText>
        <div className={styles.paginationStack}>
          <div className={styles.paginationRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              numbered
            </PFText>
            <div className={styles.paginationList}>
              {paginationSizes.map(size => (
                <PFPagination
                  currentPage={numberedPage}
                  totalPages={8}
                  onPageChange={setNumberedPage}
                  size={size}
                  key={`numbered-${size}`}
                />
              ))}
            </div>
          </div>

          <div className={styles.paginationRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              compact
            </PFText>
            <div className={styles.paginationList}>
              {paginationSizes.map(size => (
                <PFPagination
                  currentPage={compactPage}
                  totalPages={8}
                  onPageChange={setCompactPage}
                  variant="compact"
                  size={size}
                  key={`compact-${size}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFSort
        </PFText>
        <PFSort
          options={[...layoutSortOptions]}
          value={layoutSort}
          onChange={key => setLayoutSort(key as (typeof layoutSortOptions)[number]['key'])}
        />
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFDivider
        </PFText>
        <div className={styles.buttonStack}>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              default
            </PFText>
            <PFDivider />
          </div>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              focus (결과 확인)
            </PFText>
            <PFDivider variant="focus" />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFTabs
        </PFText>
        <div className={styles.tabsStack}>
          <div className={styles.tabsRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              underline / isolated
            </PFText>
            <PFTabs
              items={tabItems}
              value={underlineIsolatedTab}
              onChange={setUnderlineIsolatedTab}
              variant="underline"
              underlineStyle="isolated"
            />
          </div>

          <div className={styles.tabsRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              underline / bordered
            </PFText>
            <PFTabs
              items={tabItems}
              value={underlineBorderedTab}
              onChange={setUnderlineBorderedTab}
              variant="underline"
              underlineStyle="bordered"
            />
          </div>

          <div className={styles.tabsRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              pill / large
            </PFText>
            <PFTabs
              items={pillItems}
              value={pillLargeTab}
              onChange={setPillLargeTab}
              variant="pill"
              size="large"
            />
          </div>

          <div className={styles.tabsRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              pill / medium
            </PFText>
            <PFTabs
              items={pillItems}
              value={pillMediumTab}
              onChange={setPillMediumTab}
              variant="pill"
              size="medium"
            />
          </div>

          <div className={styles.tabsRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              category (카테고리 배지 탭)
            </PFText>
            <PFTabs
              items={[
                { key: 'pill-1', label: '전체' },
                { key: 'pill-2', label: '결과발표' },
                { key: 'pill-3', label: '서류 심사' },
                { key: 'pill-4', label: '심사결과' },
              ]}
              value={categoryTab}
              onChange={setCategoryTab}
              variant="category"
              ariaLabel="카테고리"
            />
          </div>
        </div>
      </div>

      <ContentNavigationSections />

      <div className={styles.section} id="layout">
        <PFText as="div" typo="hl-sm" color="black">
          SearchListLayout
        </PFText>
        <SearchListLayout
          search={<PFSearchInput value={layoutSearchQuery} onValueChange={setLayoutSearchQuery} />}
          filters={
            <>
              <PFSearchFilter
                label="교육대상"
                options={educationTargetFilterOptions}
                value={layoutFilterTarget}
                onChange={setLayoutFilterTarget}
              />
              <PFSearchFilter
                label="모집현황"
                options={recruitmentStatusFilterOptions}
                value={layoutFilterStatus}
                onChange={setLayoutFilterStatus}
              />
              <PFSearchFilter
                label="운영기관"
                options={mockOrgFilterOptions}
                value={layoutFilterOrg}
                onChange={setLayoutFilterOrg}
              />
            </>
          }
          onFilterReset={() => {
            setLayoutFilterTarget('all')
            setLayoutFilterStatus('all')
            setLayoutFilterOrg('all')
          }}
          toolbarTitle="총 32개 프로그램"
          sort={
            <PFSort
              options={[...layoutSortOptions]}
              value={layoutSort}
              onChange={key => setLayoutSort(key as (typeof layoutSortOptions)[number]['key'])}
            />
          }
          pagination={
            <PFPagination currentPage={layoutPage} totalPages={8} onPageChange={setLayoutPage} />
          }
        >
          <div className={styles.listSlotPlaceholder} />
        </SearchListLayout>
      </div>

      <ContentListSections />

      <FeedbackSections />

      <div className={styles.section} id="terms-modals">
        <PFText as="div" typo="hl-sm" color="black">
          약관 동의 모달 (TermsViewModal)
        </PFText>
        <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
          가입 약관은 하단 동의 라디오가 있고, 푸터·마이페이지 열람은 본문만 보여 줍니다.
        </PFText>
        <div className={styles.modalStack}>
          {TERMS_VIEW_TYPES.map(type => (
            <PFButton
              key={`consent-${type}`}
              variant="secondary"
              onClick={() => {
                setTermsModalWithConsent(true)
                setTermsModalAgreed(false)
                setOpenTermsType(type)
              }}
            >
              {TERMS_VIEW_TITLES[type]} (동의)
            </PFButton>
          ))}
          <PFButton
            variant="tertiary"
            onClick={() => {
              setTermsModalWithConsent(false)
              setOpenTermsType('privacyNotice')
            }}
          >
            개인정보처리방침 (열람)
          </PFButton>
          <PFButton variant="secondary" onClick={() => setIsSocialConnectConsentOpen(true)}>
            {SOCIAL_CONNECT_CONSENT_MODAL_TITLE}
          </PFButton>
        </div>
      </div>

      <div className={styles.section} id="modals">
        <PFText as="div" typo="hl-sm" color="black">
          PFModal
        </PFText>
        <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
          size: sm(440) · md(600, 기본) · lg(960). mobilePlacement: center · bottom · full.
        </PFText>
        <div className={styles.modalStack}>
          <PFButton variant="secondary" onClick={() => setIsModalOpen(true)}>
            size md
          </PFButton>
          <PFButton variant="secondary" onClick={() => setIsNewsletterSubscribeOpen(true)}>
            뉴스레터 신청하기
          </PFButton>
          <PFButton variant="secondary" onClick={() => setIsLargeModalOpen(true)}>
            size lg
          </PFButton>
          <PFButton variant="secondary" onClick={() => setIsBottomModalOpen(true)}>
            bottom
          </PFButton>
          <PFButton variant="secondary" onClick={() => setIsFullModalOpen(true)}>
            full
          </PFButton>
        </div>
      </div>

      <div className={styles.section} id="electronic-signature">
        <PFText as="div" typo="hl-sm" color="black">
          전자서명 팝업 (PFElectronicSignatureModal)
        </PFText>
        <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
          PFModal size=&quot;lg&quot; 셸 + 서명 그리기 / 서명 만들기 탭. 수정 확인은
          PFElectronicSignatureEditConfirm.
        </PFText>
        <div className={styles.modalStack}>
          <PFButton variant="secondary" onClick={() => setIsElectronicSignatureOpen(true)}>
            전자서명하기 열기
          </PFButton>
          <PFButton
            variant="secondary"
            onClick={() => setIsElectronicSignatureEditConfirmOpen(true)}
          >
            전자서명 수정 확인
          </PFButton>
          {lastElectronicSignaturePreview ? (
            <div className={styles.modalStack}>
              <PFText as="p" typo="bd-sm-md" color="black">
                최근 서명 미리보기
              </PFText>
              <img
                src={lastElectronicSignaturePreview}
                alt="전자서명 미리보기"
                style={{ maxWidth: 320, maxHeight: 120, objectFit: 'contain' }}
              />
            </div>
          ) : null}
        </div>
      </div>

      <div className={styles.section} id="address-search-modal">
        <PFText as="div" typo="hl-sm" color="black">
          주소 검색창 팝업 (AddressSearchModal)
        </PFText>
        <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
          회원가입 프로필 등과 동일한 도로명 주소 검색 모달입니다. Juso API · PC 중앙 / 1080 미만
          바텀시트.
        </PFText>
        <div className={styles.specCompareRow}>
          <div className={styles.specCompareDemo}>
            <div className={styles.modalStack}>
              <PFButton variant="secondary" onClick={() => setIsAddressSearchModalOpen(true)}>
                주소 검색 팝업 열기
              </PFButton>
              {selectedAddress ? (
                <PFText as="p" typo="bd-sm-md" color="black">
                  선택 주소: {selectedAddress}
                </PFText>
              ) : null}
            </div>
          </div>
          <aside className={styles.specCompareGaps} aria-label="기획 대비 불일치">
            <PFText as="p" typo="bd-sm-sb" color="error">
              기획 대비 불일치
            </PFText>
            <ul className={styles.specCompareGapsList}>
              <li className={styles.specCompareGapsItem}>
                <PFText as="span" typo="bd-sm-rg" color="neutral-cool-600">
                  미입력 시 빨간 스트로크 + 검색 차단 미구현 (`error` prop 미사용, 빈 검색도 API 호출)
                </PFText>
              </li>
              <li className={styles.specCompareGapsItem}>
                <PFText as="span" typo="bd-sm-rg" color="neutral-cool-600">
                  「영문보기」 토글 미구현 (`engAddr` 데이터는 있으나 UI 없음)
                </PFText>
              </li>
            </ul>
          </aside>
        </div>
      </div>

      <div className={styles.section} id="school-search-modal">
        <PFText as="div" typo="hl-sm" color="black">
          학교 검색창 팝업 (SchoolSearchModal)
        </PFText>
        <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
          회원가입·강사 신청 등에서 공통 사용. NEIS(초·중·고) + CareerNet(대학·전문대) 통합 검색.
          1행: 학교급 · 시/도 · 시/군/구(선택) · 2행: 학교명 + 검색. 학교명 미입력 시 빨간 스트로크.
          `schoolKindFilter`로 학교급 고정 시 해당 API만 호출합니다.
        </PFText>
        <div className={styles.specCompareRow}>
          <div className={styles.specCompareDemo}>
            <div className={styles.modalStack}>
              <div className={styles.buttonList}>
                <PFButton
                  variant="secondary"
                  onClick={() => {
                    setSchoolSearchKindFilter(undefined)
                    setIsSchoolSearchModalOpen(true)
                  }}
                >
                  전체 학교급
                </PFButton>
                <PFButton
                  variant="secondary"
                  onClick={() => {
                    setSchoolSearchKindFilter('고등학교')
                    setIsSchoolSearchModalOpen(true)
                  }}
                >
                  고등학교 고정
                </PFButton>
                <PFButton
                  variant="secondary"
                  onClick={() => {
                    setSchoolSearchKindFilter('전문대학')
                    setIsSchoolSearchModalOpen(true)
                  }}
                >
                  전문대학 고정
                </PFButton>
                <PFButton
                  variant="secondary"
                  onClick={() => {
                    setSchoolSearchKindFilter('대학교')
                    setIsSchoolSearchModalOpen(true)
                  }}
                >
                  대학교 고정
                </PFButton>
              </div>
              {selectedSchool ? (
                <PFText as="p" typo="bd-sm-md" color="black">
                  선택 학교: {selectedSchool}
                </PFText>
              ) : null}
            </div>
          </div>
          <aside className={styles.specCompareGaps} aria-label="기획 대비 불일치">
            <PFText as="p" typo="bd-sm-sb" color="error">
              기획 대비 불일치
            </PFText>
            <ul className={styles.specCompareGapsList}>
              <li className={styles.specCompareGapsItem}>
                <PFText as="span" typo="bd-sm-rg" color="neutral-cool-600">
                  결과 항목에 학교급(`schulKndScNm`) 미표시 — 학교명·소재지만 노출
                </PFText>
              </li>
            </ul>
          </aside>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFAlertModal
        </PFText>
        <div className={styles.modalStack}>
          <PFButton variant="secondary" onClick={() => setIsAlertModalOpen(true)}>
            PFAlertModal 열기
          </PFButton>
        </div>
      </div>

      <div className={styles.section} id="icons">
        <PFText as="div" typo="hl-sm" color="black">
          Social Login Icons
        </PFText>
        <div className={styles.buttonList}>
          <GoogleSocialLoginIcon />
          <NaverSocialLoginIcon />
          <KakaoSocialLoginIcon />
        </div>
      </div>

      <div className={styles.section} id="youtube-reveal">
        <PFText as="div" typo="hl-sm" color="black">
          ScrollRevealYoutubeVideo
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          컴포넌트: <code>shared/ui/scroll-reveal-youtube-video</code> · 뷰포트 진입 시 중앙에서
          좌우로 열리는 커튼 리빌(border-radius 유지). 홈 소개 영상과 동일 mock URL을 사용합니다.
        </PFText>
        <div className={styles.youtubeRevealDemo}>
          <ScrollRevealYoutubeVideo
            youtubeUrl={HOME_YOUTUBE_URL}
            title={
              <>
                JA Korea와 함께
                <br />
                청소년의 가능성을 넓혀주세요
              </>
            }
            iframeTitle="JA Korea 소개 영상"
            animateOnce
            className={styles.youtubeReveal}
          />
        </div>
      </div>

      <div className={styles.section} id="rich-text">
        <PFText as="div" typo="hl-sm" color="black">
          PfRichTextEditor
        </PFText>
        <div className={styles.richTextDemo}>
          <PfRichTextEditor editor={editor} />
          <div className={styles.richTextActions}>
            <PFButton
              size="medium"
              variant="secondary"
              onClick={() => setRichTextPreview(api?.getMarkdown() ?? '')}
            >
              Markdown 미리보기
            </PFButton>
            <PFButton
              size="medium"
              variant="secondary"
              onClick={() => setRichTextHtmlPreview(api?.getHTML() ?? '')}
            >
              HTML 미리보기
            </PFButton>
          </div>
          {richTextPreview ? (
            <div className={styles.richTextPreview}>
              <PFText as="div" typo="label-md" color="neutral-cool-500">
                Markdown 미리보기
              </PFText>
              <RichTextViewer markdown={richTextPreview} maxHeight="240px" />
            </div>
          ) : null}
          {richTextHtmlPreview ? (
            <div className={styles.richTextPreview}>
              <PFText as="div" typo="label-md" color="neutral-cool-500">
                HTML 미리보기
              </PFText>
              <pre className={styles.richTextHtmlPreview}>{richTextHtmlPreview}</pre>
            </div>
          ) : null}
        </div>
      </div>

      <div className={styles.section} id="form-template">
        <PFText as="div" typo="hl-sm" color="black">
          FormTemplate (CMS embed)
        </PFText>
        <FormTemplateSmokeDemo />
      </div>

      <div className={styles.section} id="dev-tools">
        <PFText as="div" typo="hl-sm" color="black">
          Mypage Dev Tools
        </PFText>
        <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
          마이페이지 유형 분기를 localStorage 프로필 mock으로 확인합니다. 로그인은 Portal API 토큰 세션만
          사용합니다.
        </PFText>

        <div className={styles.guideBlock}>
          <PFText as="div" typo="bd-md-sb" color="black">
            회원 프로필 (platform:dev:member-profile)
          </PFText>
          <div className={styles.guideLinkRow}>
            {DEV_MEMBER_PROFILE_OPTIONS.map(option => (
              <PFButton
                key={option.value}
                size="medium"
                variant={devMemberProfile === option.value ? 'primary' : 'tertiary'}
                onClick={() => handleDevMemberProfileChange(option.value)}
              >
                {option.label}
              </PFButton>
            ))}
            <PFButton
              size="medium"
              variant="secondary"
              onClick={() => window.location.assign(MYPAGE_PATH)}
            >
              마이페이지 열기
            </PFButton>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          Platform Auth 화면 테스트 가이드 (Mock)
        </PFText>
        <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
          API 연동 전 인증 관련 화면의 mock 동작·분기 조건·테스트 데이터입니다. 이메일 ID는
          shared/lib/email-id 정책(형식·길이·금칙어·소문자 정규화)을 따르며, 관리자 등록 회원은 최초
          로그인과 회원가입에서 서로 다른 안내 UI로 분기합니다.
        </PFText>

        <div className={styles.guideBlock}>
          <PFText as="div" typo="bd-md-sb" color="black">
            Mock 데이터
          </PFText>
          <div className={styles.guideTable}>
            {authMockDataRows.map(row => (
              <div className={styles.guideTableRow} key={row.label}>
                <PFText as="span" typo="bd-sm-md" color="neutral-cool-500">
                  {row.label}
                </PFText>
                <PFText as="span" typo="bd-sm-sb" color="black">
                  {row.value}
                </PFText>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.guideBlock}>
          <PFText as="div" typo="bd-md-sb" color="black">
            화면 바로가기
          </PFText>
          <div className={styles.guideLinkRow}>
            {authRouteLinks.map(link => (
              <PFButton
                key={link.href}
                size="medium"
                variant="tertiary"
                onClick={() => window.location.assign(link.href)}
              >
                {link.label}
              </PFButton>
            ))}
          </div>
        </div>

        {authGuideSections.map(section => (
          <div className={styles.guideBlock} key={section.title}>
            <PFText as="div" typo="bd-md-sb" color="black">
              {section.title}
            </PFText>
            <div className={styles.guideScenarioStack}>
              {section.scenarios.map(scenario => (
                <div className={styles.guideCard} key={scenario.title}>
                  <PFText as="div" typo="bd-md-sb" color="black">
                    {scenario.title}
                  </PFText>
                  <ol className={styles.guideList}>
                    {scenario.steps.map(step => (
                      <li key={step}>
                        <PFText as="span" typo="bd-sm-rg" color="neutral-cool-600">
                          {step}
                        </PFText>
                      </li>
                    ))}
                  </ol>
                  {scenario.href ? (
                    <PFButton
                      size="medium"
                      variant="primary"
                      onClick={() => window.location.assign(scenario.href!)}
                    >
                      {scenario.buttonLabel}
                    </PFButton>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ))}

        <div className={styles.guideNote}>
          <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
            마이페이지 프로필:{' '}
            <PFText as="span" typo="bd-sm-sb" color="black">
              platform:dev:member-profile
            </PFText>
            . 관리자 등록 wizard:{' '}
            <PFText as="span" typo="bd-sm-sb" color="black">
              platform:dev:admin-registered-wizard
            </PFText>
            .
          </PFText>
        </div>
      </div>

      <PFModal open={isModalOpen} title="모달 제목" size="md" onClose={() => setIsModalOpen(false)}>
        <PFText as="p" typo="bd-md-rg" color="neutral-warm-600">
          PFModal size=&quot;md&quot; (600px). X 버튼과 자유로운 children 콘텐츠를 가집니다.
        </PFText>
      </PFModal>

      <NewsletterSubscribeModal
        open={isNewsletterSubscribeOpen}
        onClose={() => setIsNewsletterSubscribeOpen(false)}
      />

      <PFModal
        open={isLargeModalOpen}
        title="교육 콘텐츠 안내"
        size="lg"
        onClose={() => setIsLargeModalOpen(false)}
      >
        <PFText as="p" typo="bd-md-rg" color="neutral-warm-600">
          PFModal size=&quot;lg&quot; (960px, max-height 960). Thumbnail&amp;Popup 그림자·패딩·gap 28px.
        </PFText>
      </PFModal>

      <PFModal
        open={isBottomModalOpen}
        title="바텀시트 모달"
        mobilePlacement="bottom"
        onClose={() => setIsBottomModalOpen(false)}
      >
        <PFText as="p" typo="bd-md-rg" color="neutral-warm-600">
          mobilePlacement=&quot;bottom&quot; — PC 미만에서 바텀시트로 표시됩니다.
        </PFText>
      </PFModal>

      <PFModal
        open={isFullModalOpen}
        title="전체 화면 모달"
        mobilePlacement="full"
        onClose={() => setIsFullModalOpen(false)}
      >
        <PFText as="p" typo="bd-md-rg" color="neutral-warm-600">
          mobilePlacement=&quot;full&quot; — PC 미만에서 전체 화면으로 표시됩니다.
        </PFText>
      </PFModal>

      <AddressSearchModal
        open={isAddressSearchModalOpen}
        onClose={() => setIsAddressSearchModalOpen(false)}
        onSelect={selection => setSelectedAddress(selection.address)}
      />

      <SchoolSearchModal
        open={isSchoolSearchModalOpen}
        onClose={() => setIsSchoolSearchModalOpen(false)}
        schoolKindFilter={schoolSearchKindFilter}
        onSelect={school => {
          const detail = [school.name, school.address].filter(Boolean).join(' · ')
          setSelectedSchool(detail)
        }}
      />

      <PFElectronicSignatureModal
        open={isElectronicSignatureOpen}
        onClose={() => setIsElectronicSignatureOpen(false)}
        onSign={result => setLastElectronicSignaturePreview(result.dataUrl)}
      />

      <PFElectronicSignatureEditConfirm
        open={isElectronicSignatureEditConfirmOpen}
        onCancel={() => setIsElectronicSignatureEditConfirmOpen(false)}
        onConfirm={() => {
          setIsElectronicSignatureEditConfirmOpen(false)
          setIsElectronicSignatureOpen(true)
        }}
      />

      <SocialConnectConsentModal
        open={isSocialConnectConsentOpen}
        onCancel={() => setIsSocialConnectConsentOpen(false)}
        onConfirm={() => setIsSocialConnectConsentOpen(false)}
      />

      <TermsViewModal
        open={openTermsType != null}
        type={openTermsType ?? 'serviceTerms'}
        onClose={() => setOpenTermsType(null)}
        agreed={termsModalWithConsent ? termsModalAgreed : undefined}
        onAgreedChange={termsModalWithConsent ? setTermsModalAgreed : undefined}
      />

      <PFAlertModal
        open={isAlertModalOpen}
        title="본인인증을 완료하지 못했어요."
        description="정보를 확인한 뒤 다시 시도해 주세요."
        onConfirm={() => setIsAlertModalOpen(false)}
      />
    </section>
  )
}

export default DesignSystemPage
