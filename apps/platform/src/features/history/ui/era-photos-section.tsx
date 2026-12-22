import { PFText } from '@/shared/ui'
import patternLeftUrl from '../image/illustration/pattern-era-left.svg'
import patternRightUrl from '../image/illustration/pattern-era-right.svg'
import year1920Url from '../image/illustration/year-1920.svg'
import year1950Url from '../image/illustration/year-1950.svg'
import year1960Url from '../image/illustration/year-1960.svg'
import year1980Url from '../image/illustration/year-1980.svg'
import type { HistoryPageView } from '../model/view'
import { PreservedLines } from './preserved-lines'
import styles from './era-photos-section.module.css'

type EraPhotosSectionProps = {
  eras: HistoryPageView['eras']
}

/**
 * 배경 연도 — 시안 글꼴(JA Stencil Font)이 웹 글꼴로 없어 Figma 글자를 SVG로 받아 쓴다(1919 표기와 같은 방식).
 * 그림 틀은 Figma 글자 상자(높이 200)와 같아서 글자 크기(1em)에 맞춰 놓는다. 연도는 Admin에서 수정 불가.
 */
const YEAR_MARK: Record<string, { url: string; width: number }> = {
  '1920': { url: year1920Url, width: 490 },
  '1950': { url: year1950Url, width: 494 },
  '1960': { url: year1960Url, width: 505 },
  '1980': { url: year1980Url, width: 503 },
}

function yearClass(year: string) {
  if (year === '1920') return styles.y1920
  if (year === '1950') return styles.y1950
  if (year === '1960') return styles.y1960
  if (year === '1980') return styles.y1980
  return undefined
}

export function EraPhotosSection({ eras }: EraPhotosSectionProps) {
  return (
    <section className={styles.section} aria-label="연도별 JA 역사 사진">
      <img
        className={styles.patternLeft}
        src={patternLeftUrl}
        alt=""
        aria-hidden="true"
        width={1225}
        height={1107}
      />
      <img
        className={styles.patternRight}
        src={patternRightUrl}
        alt=""
        aria-hidden="true"
        width={727}
        height={557}
      />

      <div className={styles.list}>
        {eras.map((item, index) => (
          <article
            key={`${item.year}-${index}`}
            className={[styles.item, styles[item.align], yearClass(item.year)].filter(Boolean).join(' ')}
          >
            <p className={styles.year} aria-hidden="true">
              {YEAR_MARK[item.year] ? (
                <img
                  className={styles.yearMark}
                  src={YEAR_MARK[item.year].url}
                  alt=""
                  width={YEAR_MARK[item.year].width}
                  height={200}
                />
              ) : (
                item.year
              )}
            </p>
            <div className={styles.media}>
              {item.image.url ? (
                <img className={styles.photo} src={item.image.url} alt={item.image.alt} />
              ) : (
                <div className={styles.photo} role="img" aria-label={item.image.alt || undefined} />
              )}
            </div>
            <PFText as="p" typo="bd-lg-rg" color="white" className={styles.caption}>
              <PreservedLines text={item.caption} />
            </PFText>
          </article>
        ))}
      </div>
    </section>
  )
}
