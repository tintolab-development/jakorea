import { describe, expect, it } from 'vitest'
import { createSubmittedDocumentDraft } from './ujat-document-volunteer-draft'

function sessionAnswer(session: number) {
  const id = `ujat-edu-plan-session-${session}`
  return {
    questionKeySnapshot: id,
    answerDisplayText: `${session}차시 도입`,
    answerValueJson: JSON.stringify({
      bodyText: `${session}차시 도입`,
      items: [
        { id: `${id}-intro`, bodyText: `${session}차시 도입` },
        { id: `${id}-body`, bodyText: `${session}차시 전개` },
        { id: `${id}-outro`, bodyText: `${session}차시 마무리` },
      ],
    }),
  }
}

describe('UJAT 교육계획서 제출본 미리보기', () => {
  it('차시 문단의 items(도입·전개·마무리)를 항목 칸에 채운다', () => {
    const draft = createSubmittedDocumentDraft({
      docType: 'plan',
      answers: [sessionAnswer(1), sessionAnswer(4)],
    })
    const session1 = draft.paragraphs.find(p => p.id === 'ujat-edu-plan-session-1') as unknown as {
      items: Array<{ id: string; bodyText: string }>
    }
    expect(session1.items.map(item => item.bodyText)).toEqual([
      '1차시 도입',
      '1차시 전개',
      '1차시 마무리',
    ])
    const session2 = draft.paragraphs.find(p => p.id === 'ujat-edu-plan-session-2') as unknown as {
      items: Array<{ id: string; bodyText: string }>
    }
    expect(session2.items.every(item => item.bodyText === '')).toBe(true)
  })
})
