import { useState, type ReactNode } from 'react'
import {
  PFButton,
  PFDateInput,
  PFFormControlCluster,
  PFFormControlSuffix,
  PFFormDraftSignatureProvider,
  PFFormDraftSignatureTitleAsideBridge,
  PFFormField,
  PFFormFieldHintText,
  PFFormFieldRow,
  PFFormFieldTable,
  PFFormFieldValueText,
  PFFormFileAttach,
  PFFormHomeAddressFields,
  PFFormInlineJoinedValues,
  PFFormInlineRow,
  PFFormInlineSegment,
  PFFormInlineSeparatedFields,
  PFFormInlineSeparator,
  PFFormPage,
  PFFormPeriodHyphen,
  PFFormPeriodPair,
  PFFormPeriodTilde,
  PFFormResidentNumberInput,
  PFFormSection,
  PFFormSignatureBlock,
  PFText,
  PFTextInput,
  type FormSignatureValue,
} from '@/shared/ui'
import styles from './page.module.css'

/** 양식 페이지 셸 · 단락 · 인라인 조각 · 첨부 · 주소 · 주민등록번호 · 서명 */
export function FormComposeSections() {
  const [titleAside, setTitleAside] = useState<ReactNode | null>(null)
  const [signature, setSignature] = useState<FormSignatureValue | null>(null)
  const [guardianSignature, setGuardianSignature] = useState<FormSignatureValue | null>(null)
  const [residentFront, setResidentFront] = useState('')
  const [residentBack, setResidentBack] = useState('')
  const [roadAddress, setRoadAddress] = useState('')
  const [detailAddress, setDetailAddress] = useState('')
  const [attachedFileName, setAttachedFileName] = useState<string | null>(null)

  return (
    <>
      <div className={styles.section} id="form-compose">
        <PFText as="div" typo="hl-sm" color="black">
          PFFormPage · PFFormSection
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          양식 작성 화면 셸. <code>back</code> · <code>title</code> · <code>step</code> ·{' '}
          <code>titleAside</code> · <code>description</code> · <code>programSummary</code>를 받고,
          본문은 <code>PFFormSection</code> 단락으로 나눕니다. 제목 행 전자서명 버튼은{' '}
          <code>PFFormDraftSignatureProvider</code> + <code>PFFormDraftSignatureTitleAsideBridge</code>
          가 등록하며, 본문 <code>PFFormSignatureBlock</code>의 「서명하기」가 그 서명을 칸에 찍습니다.
        </PFText>
        <PFFormDraftSignatureProvider onClearAllSignatureSlots={() => setSignature(null)}>
          <PFFormDraftSignatureTitleAsideBridge onTitleAside={setTitleAside} />
          <PFFormPage
            back={
              <PFButton size="small" variant="tertiary">
                이전으로
              </PFButton>
            }
            title="양식 제목"
            step="1 / 2"
            titleAside={titleAside}
            description="양식 설명 문구가 들어가는 자리입니다."
            programSummary={{ title: '프로그램명', period: '2026.03.02 ~ 2026.06.30' }}
            aria-label="양식 페이지 데모"
          >
            <PFFormSection
              id="ds-form-section-basic"
              title="단락 제목"
              required
              description="단락 설명 문구입니다."
              footer="단락 하단 안내 문구입니다."
            >
              <PFFormFieldTable>
                <PFFormFieldRow>
                  <PFFormField label="읽기 전용 값">
                    <PFFormFieldValueText>홍길동</PFFormFieldValueText>
                  </PFFormField>
                </PFFormFieldRow>
                <PFFormFieldRow>
                  <PFFormField label="보조 안내">
                    <PFTextInput variant="formPage" size="large" placeholder="입력해 주세요" />
                    <PFFormFieldHintText>PFFormFieldHintText — 입력 칸 아래 안내</PFFormFieldHintText>
                  </PFFormField>
                </PFFormFieldRow>
                <PFFormFieldRow>
                  <PFFormField label="주민등록번호" required>
                    <PFFormResidentNumberInput
                      frontValue={residentFront}
                      backValue={residentBack}
                      onFrontChange={setResidentFront}
                      onBackChange={setResidentBack}
                    />
                  </PFFormField>
                </PFFormFieldRow>
                <PFFormFieldRow>
                  <PFFormField label="자택 주소">
                    <PFFormHomeAddressFields
                      roadValue={roadAddress}
                      detailValue={detailAddress}
                      onRoadChange={setRoadAddress}
                      onDetailChange={setDetailAddress}
                    />
                  </PFFormField>
                </PFFormFieldRow>
                <PFFormFieldRow>
                  <PFFormField label="파일 첨부">
                    <PFFormFileAttach
                      fileName={attachedFileName}
                      onFileSelect={file => setAttachedFileName(file.name)}
                      onRemove={() => setAttachedFileName(null)}
                    />
                  </PFFormField>
                </PFFormFieldRow>
              </PFFormFieldTable>
            </PFFormSection>

            <PFFormSection title="서명">
              <PFFormSignatureBlock
                signerName="홍길동"
                signature={signature}
                onSignatureChange={setSignature}
              />
            </PFFormSection>
          </PFFormPage>
        </PFFormDraftSignatureProvider>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFFormSignatureBlock (independentSigner)
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          회원이 아닌 사람(보호자 등)이 서명하는 칸. 제목 행 서명을 불러오지 않고 이 칸에서 새로
          만듭니다. <code>contentAlign=&quot;end&quot;</code>는 날짜·성명을 우측 정렬합니다.
        </PFText>
        <PFFormSignatureBlock
          independentSigner
          contentAlign="end"
          signerName="홍보호"
          signature={guardianSignature}
          onSignatureChange={setGuardianSignature}
        />
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFForm 인라인 조각
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          값 칸 안에서 컨트롤·글자를 한 줄로 묶는 조각들. 폭이 모자라면 세로 구분선 위치에서만
          줄바꿈합니다.
        </PFText>
        <PFFormFieldTable>
          <PFFormFieldRow>
            <PFFormField label="InlineRow">
              <PFFormInlineRow>
                <PFFormInlineSegment>
                  <PFFormFieldValueText>PFFormInlineSegment</PFFormFieldValueText>
                </PFFormInlineSegment>
                <PFFormInlineSeparator />
                <PFFormInlineSegment>
                  <PFFormFieldValueText>PFFormInlineSeparator 뒤 세그먼트</PFFormFieldValueText>
                </PFFormInlineSegment>
              </PFFormInlineRow>
            </PFFormField>
          </PFFormFieldRow>
          <PFFormFieldRow>
            <PFFormField label="SeparatedFields">
              <PFFormInlineSeparatedFields>
                <PFTextInput variant="formPage" size="large" width={200} placeholder="은행명" />
                <PFTextInput variant="formPage" size="large" width={200} placeholder="계좌번호" />
              </PFFormInlineSeparatedFields>
            </PFFormField>
          </PFFormFieldRow>
          <PFFormFieldRow>
            <PFFormField label="JoinedValues">
              <PFFormInlineJoinedValues parts={['서울초등학교', '3학년', null, '2반']} />
            </PFFormField>
          </PFFormFieldRow>
          <PFFormFieldRow>
            <PFFormField label="JoinedValues (빈 값)">
              <PFFormInlineJoinedValues parts={[null, '']} />
            </PFFormField>
          </PFFormFieldRow>
          <PFFormFieldRow>
            <PFFormField label="ControlCluster">
              <PFFormControlCluster>
                <PFTextInput
                  variant="formPage"
                  size="large"
                  width={120}
                  placeholder="0"
                  aria-label="학생 수"
                />
                <PFFormControlSuffix>명</PFFormControlSuffix>
              </PFFormControlCluster>
            </PFFormField>
          </PFFormFieldRow>
          <PFFormFieldRow>
            <PFFormField label="PeriodPair + Tilde">
              <PFFormPeriodPair>
                <PFDateInput variant="formPage" size="large" placeholder="시작일" aria-label="시작일" />
                <PFFormPeriodTilde />
                <PFDateInput variant="formPage" size="large" placeholder="종료일" aria-label="종료일" />
              </PFFormPeriodPair>
            </PFFormField>
          </PFFormFieldRow>
          <PFFormFieldRow>
            <PFFormField label="PeriodPair + Hyphen">
              <PFFormPeriodPair>
                <PFTextInput variant="formPage" size="large" placeholder="앞자리" aria-label="앞자리" />
                <PFFormPeriodHyphen />
                <PFTextInput variant="formPage" size="large" placeholder="뒷자리" aria-label="뒷자리" />
              </PFFormPeriodPair>
            </PFFormField>
          </PFFormFieldRow>
        </PFFormFieldTable>
      </div>
    </>
  )
}
