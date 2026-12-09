# [BE] 어드민 입력 형식 검증 — 프론트 반영분에 맞춰 요청 검증 정리

## 배경
어드민(`apps/admin`)에서 입력란을 형식별로 정리했다.
- 숫자: 세 자리 콤마
- 전화·팩스: 하이픈 자동
- 사업자번호: `000-00-00000`
- 우편번호: 숫자 5자리
- 이메일: 공백 제거
- 수입·지출 비율: 0~100, 소수 4자리

잘못된 값은 저장 전에 프론트에서 막는다. 하지만 백엔드 요청 검증은 대부분 길이(`@Size`)만 보고 있어서, 프론트를 거치지 않은 요청은 그대로 저장된다. 같은 규칙을 서버에도 둔다.

- 대상 저장소: `JAHOMEADMINBACK`
- API 응답 형식: 바뀌지 않는다. 요청 검증만 좁아진다(잘못된 값은 400 + 필드명).
- 기존 로컬 데이터: 아래 규칙을 모두 통과한다(확인함).

| 항목 | 현재 값 |
|---|---|
| 오시는 길 phone / fax / email | `02-783-2367` / `070-4275-5115` / `jakorea@jakorea.org` |
| 푸터 phone / fax | `02-783-2367` / `070-4275-5115` |
| 푸터 postalCode / businessRegistrationNumber | `07788` / `107-82-10367` |
| 수입·지출 금액 | 모두 정수 |

---

## 1. 수입·지출 금액 — 원 단위 정수 (필수)
- 파일: `src/main/java/com/jakorea/homepage/jakorea/JaTransparencyDtos.java`
- 대상: `FinanceCreateRequest.amount`, `FinanceUpdateItem.amount`
- 현재: `@NotNull @DecimalMin("0") @Digits(integer = 19, fraction = 4) BigDecimal`
- 변경: `@Digits(integer = 19, fraction = 0)`. `@NotNull`, `@DecimalMin("0")`은 유지한다.
- 이유:
  - 프론트 금액 입력은 원 단위 정수만 받고, 목록 표시도 반올림한다(`formatAmount`).
  - 지금은 소수 금액이 API로 들어오면 화면에 보이는 값과 저장된 값이 달라진다.
- 비율(`ratio`, 0~100, 소수 4자리)은 **바꾸지 않는다**. 프론트가 같은 규칙으로 맞춰져 있다.
- 기존 데이터: 금액에 소수가 있는 행이 있는지 확인해서 결과만 알려 준다. 데이터와 컬럼 타입은 바꾸지 않는다.

## 2. 기관 연락처 전화·팩스 형식 (권장)
- 대상
  - `JaKoreaDtos.DirectionsUpdateRequest.phone`, `.fax`: 지금은 `@Size(max=100)`만 있다.
  - `FooterDtos.FooterOrganizationUpdateRequest.phone`, `.fax`: 지금은 `@NotBlank @Size(max = 50)`만 있다.
- 허용 형식은 프론트와 같게 한다. 하이픈을 빼고 숫자 기준으로 판정한다.

| 구분 | 숫자 패턴 | 저장 예 |
|---|---|---|
| 서울 | `02` + 7~8자리 | `02-783-2367`, `02-1234-5678` |
| 지역번호 | `031~033, 041~044, 051~055, 061~064` + 7~8자리 | `031-123-4567` |
| 휴대폰·인터넷전화 | `010`, `070` + 8자리 | `070-4275-5115` |
| 대표번호 | `15xx`, `16xx`, `18xx` 8자리 (`^1[568]\d{6}$`) | `1588-0000` |
| 050 안심번호 | `0502~0508` + 7~8자리 (`^050[2-8]\d{7,8}$`) | `0505-123-4567`, `0505-1234-5678` |

- 프론트 기준 구현
  - `apps/admin/src/shared/lib/org-contact-phone.ts`의 `isValidOrgContactPhone`
  - 일반 번호는 `packages/domain/src/shared/korean-phone.ts`의 `isValidKoreanPhoneNumber`
- 저장값은 프론트가 보내는 하이픈 형식 그대로 둔다. 서버에서 형식을 바꿔 저장하지 않는다.
- 오시는 길 phone·fax는 지금 서버에서 선택값이다. 값이 있을 때만 형식을 검사한다. 필수 여부는 바꾸지 않는다.
- 공용 검증 클래스로 만든다면 `global/validation`에 두고 두 DTO가 같이 쓰게 한다(예: `@OrgContactPhone`).

## 3. 푸터 우편번호·사업자번호 형식 (권장)
- 대상: `FooterDtos.FooterOrganizationUpdateRequest`
  - `postalCode`: `^\d{5}$` (지금은 `@NotBlank @Size(max = 20)`)
  - `businessRegistrationNumber`: `^\d{3}-\d{2}-\d{5}$` (지금은 `@NotBlank @Size(max = 50)`). 프론트는 하이픈 형식으로 보낸다.
- 사업자번호 검증번호(체크섬) 계산은 하지 않는다. 프론트도 자리수만 본다.

## 4. 오류 응답
- 잘못된 값은 400으로 응답하고, 기존 오류 형식대로 **필드명**을 담는다.
  - 오시는 길: `phone`, `fax`
  - 푸터: `phone`, `fax`, `postalCode`, `businessRegistrationNumber`
  - 수입·지출: `amount`
- 프론트는 저장 전에 같은 규칙으로 막고 있어서 정상 흐름에서는 400이 나지 않는다.

## 5. 확인 요청 — JA Worldwide 수치 이상값 (조사만)
- 로컬에서 `ja_worldwide_setting.stat_number`가 `1514080011111`로 바뀌어 있었다(2026-11-20, `settingVersion` 4). 프론트 검증 중 발견했고 지금은 `15140800`으로 되돌렸다.
- 누가·언제 바꿨는지 프론트에서는 확인할 수 없다. `homepage.homepage_admin_audit_log`에서 `JA_WORLDWIDE` 대상 `UPDATE` 기록(`JaKoreaOrganizationService` 220행 `auditIfChanged`)을 조회해 시각·관리자·변경 전후 값을 알려 달라.
- 코드 수정은 필요 없다. 원인이 API 쪽이면(예: 중복 요청) 따로 알려 달라.

## 6. 테스트
- 금액 `1234.5`로 생성·수정하면 400(`amount`). 정수는 지금처럼 저장된다.
- 오시는 길·푸터 phone/fax:
  - 위 표의 예시는 모두 통과한다.
  - `02-7832-36`, `1588-000`, `0505-123`, `abc`는 400.
  - 오시는 길에서 빈 값은 지금처럼 허용한다.
- 푸터 `postalCode`: `0778`, `077881`은 400. `07788`은 통과.
- 푸터 `businessRegistrationNumber`: `107-82-1036`, `1078210367`(하이픈 없음)은 400. `107-82-10367`은 통과.
  - 하이픈 없는 값을 허용할지는 기존 데이터를 보고 정해 달라. 허용한다면 프론트와 맞춰야 하니 알려 달라.

## 범위 밖
- 회원(platform) 휴대폰 검증, 공용 `korean-phone` 규칙은 바꾸지 않는다.
- 메인 성과 수치(`Long @PositiveOrZero`)와 JA Worldwide `statNumber`(0~9007199254740991)는 지금 검증으로 충분하다.
