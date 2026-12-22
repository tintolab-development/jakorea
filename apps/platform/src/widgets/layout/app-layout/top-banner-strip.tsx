import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import arrowForwardCool200Url from '@/shared/assets/icons/arrow-forward-cool-200.svg'
import { useHomeMain } from '@/features/home/api/use-home-main'
import type { HomeStripBanner } from '@/features/home/lib/view'
import { SkeletonBlock } from '@/features/home/ui/skeleton-block'
import styles from './top-banner-strip.module.css'

/** 흐르는 속도(px/s) — 길이와 상관없이 같은 속도로 읽히게 */
const STRIP_MARQUEE_SPEED = 40
const STRIP_MARQUEE_MIN_SECONDS = 8

/** 띠 폭보다 긴 문구만 한 줄로 흐르게 한다. 짧으면 가운데 정렬 그대로. */
function StripBannerLabel({ label }: { label: string }) {
  const viewportRef = useRef<HTMLSpanElement | null>(null)
  const labelRef = useRef<HTMLSpanElement | null>(null)
  const [overflowWidth, setOverflowWidth] = useState<number | null>(null)

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const text = labelRef.current
    if (!viewport || !text) return

    const measure = () => {
      const textWidth = text.scrollWidth
      setOverflowWidth(textWidth > viewport.clientWidth + 1 ? textWidth : null)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    observer.observe(text)
    return () => observer.disconnect()
  }, [label])

  const overflowing = overflowWidth != null
  const trackStyle = overflowing
    ? ({
        '--strip-marquee-duration': `${Math.max(
          STRIP_MARQUEE_MIN_SECONDS,
          (overflowWidth + 48) / STRIP_MARQUEE_SPEED,
        )}s`,
      } as CSSProperties)
    : undefined

  return (
    <span
      ref={viewportRef}
      className={[styles['label-viewport'], overflowing ? styles['label-viewport-overflow'] : '']
        .filter(Boolean)
        .join(' ')}
    >
      <span
        className={[styles['label-track'], overflowing ? styles['label-track-playing'] : '']
          .filter(Boolean)
          .join(' ')}
        style={trackStyle}
      >
        <span ref={labelRef} className={styles.label}>
          {label}
        </span>
        {overflowing ? (
          <span className={[styles.label, styles['label-duplicate']].join(' ')} aria-hidden="true">
            {label}
          </span>
        ) : null}
      </span>
    </span>
  )
}

function StripBannerItem({ banner }: { banner: HomeStripBanner }) {
  const href = banner.href?.trim()
  const body = (
    <>
      <StripBannerLabel label={banner.label} />
      {href ? (
        <img
          className={styles.arrow}
          src={arrowForwardCool200Url}
          alt=""
          width={20}
          height={20}
          aria-hidden="true"
        />
      ) : null}
    </>
  )
  const style = { backgroundColor: banner.backgroundColor }

  if (!href) {
    return (
      <div className={styles.banner} style={style}>
        {body}
      </div>
    )
  }

  if (banner.external) {
    return (
      <a
        className={styles.banner}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        style={style}
      >
        {body}
      </a>
    )
  }

  return (
    <Link className={styles.banner} to={href} style={style}>
      {body}
    </Link>
  )
}

/** 홈 전용 상단 띠배너 — Admin `/main/strip-banners`. 원격 빈 배열이면 숨김 */
const STRIP_SKELETON_KEYS = [0, 1] as const

export function TopBannerStrip() {
  const { strips, isPending } = useHomeMain()
  if (!isPending && strips.length === 0) return null

  return (
    <div className={styles.strip} aria-busy={isPending || undefined}>
      {isPending
        ? STRIP_SKELETON_KEYS.map(key => (
            <div
              className={[styles.banner, styles.bannerPending].join(' ')}
              key={key}
              aria-hidden="true"
            >
              <SkeletonBlock className={styles.bannerBone} />
            </div>
          ))
        : strips.map(banner => <StripBannerItem banner={banner} key={banner.id} />)}
    </div>
  )
}
