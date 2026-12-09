# [BE] 알림 메일 버튼 — 남은 템플릿 변환과 수동 발송 링크 기본값

## 배경
- 2026-11-15 요청서(`NOTIFICATION_MAIL_BUTTON_LINK_BACKEND_PROMPT.md`, 커밋 `daf816d63`, 이후 저장소에서 삭제)의 후속이다.
  - 그때 BE는 (B)안(`NotificationEmailButtonBody`·`NotificationEmailButtonMigrationRunner`)으로 일괄 교체하기로 회신했다.
  - 운영 APPLY는 기획 결정(위험 1: 경로를 못 구하면 발송 실패, 7번: 227 두 번째 버튼) 전까지 보류였다.
- 2026-12-02 로컬 QA에서 CMS 수동 발송 메일의 버튼이 또 `[수료증 발급하기]` 글자로 왔다.
  - 템플릿 269 `사용자_프로그램_수료_완료_안내`, 수신자 회원 190001, 배치 9 / delivery 2645.
  - 받은 메일, 발송 본문(`rendered_preview_json.renderedContent`), 템플릿 원본(`notification_template.content_template`)이 모두 글자 `[수료증 발급하기]`였다.
  - 발송 과정에서 버튼이 빠진 것이 아니라, **템플릿이 아직 변환되지 않았다.**
- 메일 버튼은 발송할 때 자동으로 바뀌지 않는다. 변환하기 전까지 수동·자동 발송 모두 버튼이 글자로 나간다.

- 대상 저장소: `JABACK` (`main` `88868318a` 기준으로 코드 확인)
- FE 코드 변경 요청: 없음 (CMS 편집기·미리보기는 `table[data-mail-button]` 버튼을 그대로 읽고 저장한다)

---

## 현재 상태 (로컬 DB, 2026-12-03)
11-15 요청서의 적용 대상 37개(관리자 20, 회원 16, 추가 예정 260) 기준이다.

| 상태 | 개수 | 템플릿 |
|---|---|---|
| 버튼 들어감 | 4 | 228, 230, 235, 264 |
| 아직 `[버튼명]` 글자 | 33 | 아래 표 |

- 그 밖에 233·236·237(기업후원 상담·인재채용·재능기부 신청)도 버튼이 들어가 있다. 11-15 목록 밖이다.
- 실행기는 2026-11-25 커밋 `cf6a6978c` 이후 APPLY 때 **템플릿 ID 하나**(`ja.notification.email-button-migration.template-id`)를 지정해야만 쓴다. 33개를 바꾸려면 33번 실행해야 한다.

### 아직 글자인 템플릿 33개
관리자 대상 — `https://#{CMS 어드민 도메인}#{알림 링크 경로}`

| id | 템플릿 | 이벤트 |
|---|---|---|
| 225 | 관리자_강사비_확인_완료 | ADMIN_PAYMENT_STATEMENT_CONFIRMED |
| 227 | 관리자_관리자_권한_승인_안내 (버튼 2개, 11-15 요청 7번 결정 대기) | ADMIN_ACCOUNT_APPROVED |
| 231 | 관리자_신규_게시글_안내 | ADMIN_PROGRAM_NOTICE_CREATED |
| 232 | 관리자_신규_관리자_권한_요청 | ADMIN_SIGNUP_APPROVAL_REQUESTED |
| 234 | 관리자_신규_댓글_안내 | ADMIN_PROGRAM_POST_COMMENT_CREATED |
| 238 | 관리자_신규_정산_신청 | ADMIN_SETTLEMENT_APPLICATION_SUBMITTED |
| 239 | 관리자_영수증_확인_완료 | ADMIN_EXPENSE_RECEIPT_CONFIRMED |
| 240 | 관리자_정산_재신청 | ADMIN_SETTLEMENT_APPLICATION_RESUBMITTED |
| 242 | 관리자_초상권_동의서_미제출 | ADMIN_PORTRAIT_CONSENT_UNSUBMITTED |
| 243 | 관리자_프로그램_신규_신청_강사 | ADMIN_INSTRUCTOR_APPLICATION_SUBMITTED |
| 244 | 관리자_프로그램_신규_신청_기관 | ADMIN_ORGANIZATION_APPLICATION_SUBMITTED |
| 245 | 관리자_프로그램_신규_신청_봉사자 | ADMIN_VOLUNTEER_APPLICATION_SUBMITTED |
| 246 | 관리자_프로그램_신규_신청자 | ADMIN_PROGRAM_APPLICATION_SUBMITTED |
| 247 | 관리자_프로그램_신청_취소 | ADMIN_PROGRAM_APPLICATION_CANCELLED |
| 248 | 관리자_학생_명단_미제출 | ADMIN_STUDENT_ROSTER_UNSUBMITTED |
| 249 | 관리자_학생_명단_수정_제출 | ADMIN_STUDENT_ROSTER_UPDATED |
| 250 | 관리자_학생_명단_제출_완료 | ADMIN_STUDENT_ROSTER_SUBMITTED |

회원 대상 — `https://#{홈페이지 도메인}#{알림 링크 경로}`

| id | 템플릿 | 이벤트 |
|---|---|---|
| 215 | 공통_필수_동의_항목_만료_예정 | MEMBER_CONSENT_EXPIRING |
| 251 | 사용자_UJAT_진행_일정_수정_요청 | UJAT_ORGANIZATION_SCHEDULE_REVISION_REQUESTED |
| 252 | 사용자_UJAT_진행_일정_승인_완료 | UJAT_ORGANIZATION_SCHEDULE_APPROVED |
| 253 | 사용자_UJAT_진행_일정_제출_완료 | UJAT_ORGANIZATION_SCHEDULE_SUBMITTED |
| 254 | 사용자_UJAT_프로그램_신청_반려 | UJAT_ORGANIZATION_APPLICATION_REJECTED |
| 255 | 사용자_강사_권한_승인_취소 | INSTRUCTOR_ROLE_APPROVAL_CANCELLED |
| 256 | 사용자_강사_권한_종료 | INSTRUCTOR_ROLE_TERMINATED |
| 259 | 사용자_강의보고서_제출_마감일_안내 | LECTURE_REPORT_SUBMISSION_DEADLINE_NOTICE |
| 260 | 사용자_교육_일정_변경_배정_전 | EDUCATION_SCHEDULE_CHANGED_BEFORE_ASSIGNMENT |
| 262 | 사용자_교육_일정_확정 | EDUCATION_SCHEDULE_CONFIRMED |
| 267 | 사용자_초상권_동의서_제출_마감일_안내 | PORTRAIT_CONSENT_SUBMISSION_DEADLINE_NOTICE |
| 268 | 사용자_프로그램_수료_불가_안내 | PROGRAM_PARTICIPANT_COMPLETION_NOT_COMPLETED |
| 269 | 사용자_프로그램_수료_완료_안내 | PROGRAM_PARTICIPANT_COMPLETION_COMPLETED |
| 270 | 사용자_프로그램_시작_안내 | PROGRAM_START_NOTICE |
| 271 | 사용자_프로그램_준비_안내 | PROGRAM_PREPARATION_NOTICE |
| 272 | 사용자_학생_명단_제출_마감일_안내 | STUDENT_ROSTER_SUBMISSION_DEADLINE_NOTICE |

- 11-15 요청서의 "제외 10개"(EMAIL 발송 연결 없음: 216, 217, 224, 241, 257, 258, 261, 263, 265, 266)는 그대로 제외다. 이 중 216, 217, 224, 258, 266은 본문에 `[버튼명]` 글자가 있다.

---

## 요청 사항

### 1. 11-15 보류 항목의 현재 결정을 알려 주세요 (필수, 먼저)
남은 33개 변환은 아래가 정해져야 진행할 수 있다. 상태를 회신해 주세요.

| 11-15 항목 | 회신 필요 |
|---|---|
| 위험 1 | 경로를 못 구한 버튼 메일이 발송 실패(fail-closed)하는 것을 받아들이기로 했는지 |
| 3번 | 로컬과 운영(스테이징)이 같은 NHN 앱 키를 쓰는지 |
| 1·2번 | 링크 도메인 환경변수 3개 운영 설정, 링크 경로·도메인 반영분 운영 배포 여부 |
| 7번 | 227 두 번째 버튼 처리 (a) 같은 경로 / (b) 별도 경로 변수 / (c) CMS 버튼만 |

### 2. 남은 33개 템플릿을 변환해 주세요 (필수)
- 1번이 정해지면 `NotificationEmailButtonMigrationRunner`로 변환한다.
- 실행 순서 제안
  1. `DRY_RUN`으로 33개 판정을 확인한다(인스턴스 1대). 로그의 `skipped=` 사유를 FE에 공유해 주세요.
  2. `APPLY` + `template-id`로 하나씩 바꾼다. NHN 템플릿이 먼저 바뀌므로 외부 반영이다.
  3. 끝나면 `MODE=OFF`로 되돌린다.
- 템플릿 ID를 하나씩 넣어 33번 재시작하는 방식이 부담되면, 여러 ID를 받도록 실행기를 바꿀지 BE가 정해 주세요.
- 227은 7번 결정 전까지 건너뛴다(`MULTIPLE_BUTTONS_ON_LINE`).

### 3. CMS 수동 발송 메일의 버튼 링크 기본값을 정해 주세요 (필수, 신규)
- CMS 수동 발송에서 `#{알림 링크 경로}`를 비워 보내면, BE는 템플릿 코드별 기본 경로를 채운다.
  - `NotificationTemplateParameterResolver` → `NotificationManualLinkPath.cmsManualDefault(eventType, sourceDomain, templateCode)`
- 그런데 기본 경로 표 `CMS_MANUAL_DEFAULT_BY_TEMPLATE_CODE`의 50개 코드(`26-JA-0000xx`)는 **모두 알림톡 템플릿**이다.
  - 메일 템플릿 코드(예: 269 `사용자_프로그램_수료_완료_안내`)는 표에 없다.
- 그래서 메일 템플릿을 버튼으로 바꾼 뒤 CMS에서 수동 발송하면
  - 운영자가 알림 링크 경로를 직접 입력해야 한다. FE는 이 칸을 수신자별 입력으로 받는다.
  - 비워 보내면 발송 시 `#{알림 링크 경로}` 누락으로 실패한다(버튼 href fail-closed).
- 아래 중 하나로 정해 주세요.
  - (a) 메일 템플릿도 기본 경로 표에 넣는다(알림톡과 같은 화면 경로). FE는 그대로 두고, 운영자가 비워도 발송된다.
  - (b) 메일은 수동 발송 때 항상 직접 입력받는다. FE 변경 없음.
- 참고: `template-variables` 카탈로그는 알림 링크 경로를 템플릿과 관계없이 `manualInputRequired=false`로 내려 준다. 템플릿별로 기본 경로가 있는지는 FE가 알 수 없어서, FE는 이 칸을 계속 입력받는다.

---

## 확인 근거 (로컬, 2026-12-02~03)
- 배치 9(EMAIL, 템플릿 269, 대상 프로그램 없음) → outbox 3097 `SUCCEEDED`, delivery 2645, NHN 메시지 ID 받음, 실제 수신 확인.
  - `templateParameters`: `회원명`=서버 값, `프로그램명`·`프로그램 수료 현황`=CMS 직접 입력값. 버튼 관련 변수(`#{홈페이지 도메인}`, `#{알림 링크 경로}`)는 템플릿에 없어 쓰이지 않았다.
- 템플릿 상태 조회: `notification_template.content_template`에서 `data-mail-button` 포함 여부와 `[버튼명]` 줄 여부로 분류했다. 이벤트는 `notification_event_channel_template`(EMAIL, 사용 중) 기준이다.
- 참고(로컬 환경): 로컬 `.env.local`에는 `JA_NOTIFICATION_DISPATCH_CREATED_AFTER`가 없어 발송 처리기가 꺼져 있다. 이번 검증은 이 값을 배치 9 직전 시각으로 잠시 넣어 재기동해 보냈고, 끝난 뒤 원래대로 되돌렸다. 기준 시각 이전 대기 건 53건은 발송되지 않았다.

## 확인 기준 (BE 반영 후)
- 위 33개 템플릿 메일에 CMS primary 버튼이 보이고, 누르면 해당 화면으로 이동한다.
- CMS에서 템플릿을 열고 다시 저장해도 버튼이 유지된다(FE 반영분).
- 3번 결정대로 CMS 수동 발송이 동작한다. (a)면 링크 경로를 비워도 발송되고, (b)면 입력한 경로로 버튼이 연결된다.
