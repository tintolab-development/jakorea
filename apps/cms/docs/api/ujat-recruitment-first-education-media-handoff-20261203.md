# UJAT 모집 정보 연동 — 미디어 동시 수정 보호 (2026-12-03)

- BE 기준 후보: `9fb17db9ba0d7e484a4e2b7b0d9dd10df92a4ca1` / JABACK #249.
- FE PR #243. MAIN 및 QA/운영 배포 전 후보. DB migration 없음.

## 기능 탐지 및 수정 기간

기존 프로그램 상세 `recruitments[]`의 `ujatRecruitmentInfoWindow`: `firstEducationDate` (서울 날짜 또는 null), `editable`, 신규 `mediaPreconditionsSupported` (true일 때만 새 미디어 편집).
상·하반기는 recruitTerm 및 실제 row ID로 구분. 시작 후 구버전/누락 응답은 잠금 유지. 첫 본교육일 당일 00:00 KST부터 서버가 차단. 참여기관은 전체 반기, 봉사자는 해당 반기.

## 미디어 전용 API

| 메서드 | 경로(기준: /api/admin/programs/{programId}/recruitments/{recruitmentId}) | 요청 |
|---|---|---|
| GET | /attachments | 성공 data 배열, 실패는 빈 배열로 취급 금지 |
| PUT | /attachments | JSON {"fileObjectIds":[501,502]}, If-Match: "ujat-attachments:501" |
| PUT | /thumbnail | JSON {"fileObjectId":701}, If-Match: "ujat-thumbnail:700" |
| PUT | /thumbnail | JSON {"fileObjectId":null}, If-Match: "ujat-thumbnail:701" |
| DELETE | /thumbnail | If-Match: "ujat-thumbnail:701" |

If-Match는 요청 직전에 무작정 재조회하여 교체하지 않고, **사용자가 실제 본 현재 행 스냅샷**의 ID를 사용한다. 첨부는 표시 순서의 전체 목록(빈 값은 `"ujat-attachments:"`), 썸네일이 없으면 `"ujat-thumbnail:0"`. UJAT 모집 시작 이후 필수이며, 제공되면 시작 전에도 검증한다. 다른 유형의 기존 계약은 유지한다. 서버는 DB 원본 연결과 트랜잭션 안에서 비교한다. 409 `UJAT_RECRUITMENT_MEDIA_CONFLICT`은 새 GET 후 사용자가 다시 선택해야 하며 자동 PUT 재시도 금지.

업로드 owner: PROGRAM_CONTENT / PROGRAM_RECRUITMENT / 해당 recruitmentId. filePurpose는 PROGRAM_THUMBNAIL 또는 PROGRAM_DETAIL_ATTACHMENT. AVAILABLE/CLEAN 확정 이후 연결 PUT. 기존 모집행 일반 PATCH에는 thumbnailFileObjectId, attachmentFileObjectIds 포함 금지. 파일 변경은 즉시 저장(정보 수정 취소와 독립). 실패 시 기존 확인된 표시 유지, 다음 변경 전 명시적 재조회. 서버가 승인한 응답으로만 현재 행 캐시 갱신; 다른 행/문구/contentRevision 유지.

## 본문 이미지 (인라인 이미지)

`ujatRecruitmentInfoWindow.inlineImageBindingSupported === true`일 때만 모집 시작 후 본문 변경/비우기 저장을 수행한다. 누락·false·잘못된 값은 지원하지 않는 서버로 처리하며 PATCH 전에 중단한다. 썸네일/첨부의 `mediaPreconditionsSupported`와는 별도 기능 탐지값이다.

기존 모집행 PATCH는 `expectedRevision`을 유지하고 변경 필드만 보낸다. 서버는 실제로 저장된 본문 참조를 같은 DB 트랜잭션에서 연결하고, 다른 모집행 및 기존 숨겨진 파일 연결을 삭제하거나 재정렬하지 않는다. 연결 검증 실패 시 해당 행 본문과 revision도 롤백된다. 기존 파일의 owner·purpose·AVAILABLE/CLEAN 검사 정책을 유지한다.

모집 시작 후 프론트에서는 `syncInlineImages: false`로 호출하고 프로그램 전체 `PUT /inline-images`를 실행하거나 실패 후 재시도하지 않는다. 구버전 클라이언트의 프로그램 전체 교체 요청도 서버가 현재 저장된 UJAT 본문에서 여전히 참조하는 연결을 보호한다. 모집행 본문에서 이미지 참조를 제거하는 것은 허용하되, 기존 프로그램 공용 파일 연결을 해당 행 PATCH에서 자동 삭제하지 않는다. 정리 작업은 별도 검토 대상이다.

## 면접 일정

GET /interview-selected-slots (기준 경로 동일) 성공 data는 date/startTime/endTime/applicantCount만. 신청자 선택 집계는 면접 배정과 동일하게 보존기간 내 최신 제출 응답과 양쪽 기존 질문 키를 사용하며, 실제 슬롯과 응답의 중복 신청자를 제거한다. 조회 실패 시 일정 잠금. 신청자 선택 슬롯 제거는 409 UJAT_INTERVIEW_SELECTED_SLOT_REMOVED, error.details.removedSlots. 서버가 최종 검증하며 보호된 면접 기간/신청 구조 변경 금지.

## 출시 전 체크

- 최신 BE/FE HEAD CI 및 집중 회귀, 타입 검사/변경 파일 lint.
- 격리 QA에서 기관·상반기·하반기 미디어, 빈 목록, 업로드 실패, 스테일 목록과 삭제 인덱스, 두 관리자 충돌, 탭 전환/취소, 첫 교육일 경계, 409 후 재조회, 면접 슬롯 보호 확인.
- 백엔드 먼저 배포한 뒤 프론트 배포. 실제 배포는 별도 승인/절차.
- 전체 OpenAPI: https://github.com/tintolab-development/JABACK/blob/9fb17db9ba0d7e484a4e2b7b0d9dd10df92a4ca1/openapi/backend.openapi.json
