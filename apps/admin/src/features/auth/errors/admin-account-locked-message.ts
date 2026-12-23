import { OTP_POLICY } from '@/shared/constants/mfa-policy'

/**
 * 계정 잠금(423 ACCOUNT_LOCKED) 안내 — Figma 로그인 프로세스 Alert(16909:166301) 문구.
 * 백엔드 `ACCOUNT_LOCKED` 문구와 같다(JABACK PR #303).
 * 로그인 화면은 서버 문구를 그대로 쓰고, 2단계 인증 팝업은 5회째 실패처럼 서버가 잠금 문구를 주지 않는 경우에도 이 문구를 쓴다.
 */
export const ADMIN_ACCOUNT_LOCKED_MESSAGE = `계정이 일시적으로 잠겼습니다. 비밀번호를 찾거나 ${OTP_POLICY.lockoutDurationMinutes}분 후 다시 시도해 주세요.`
