/**
 * 서버가 내려 준 기관 학급 배정 동의서 경로만 허용한다.
 * 파일 암호를 다른 주소(외부 URL·query·hash 포함)로 보내지 않기 위해서다.
 */
const CLASS_ASSIGNMENT_CONSENT_DOWNLOAD_PATH =
  /^\/api\/portal\/me\/program-applications\/ORGANIZATION\/\d+\/class-assignments\/\d+\/consent-documents$/

export function isUjatClassAssignmentConsentDownloadPath(path: string): boolean {
  return CLASS_ASSIGNMENT_CONSENT_DOWNLOAD_PATH.test(path.trim())
}
