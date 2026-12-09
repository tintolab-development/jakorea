import { useEffect, useRef, useState } from 'react'
import { useIntersectionObserver } from '@/shared/hooks/use-intersection-observer'
import { usePrefersReducedMotion } from '@/shared/hooks/use-prefers-reduced-motion'
import { useHomeMain } from '../api/use-home-main'
import { AnimatedStatNumber } from './animated-stat-number'
import { DESIGNED_PERFORMANCE_BOTTOM_TEXT, splitPerformanceBottomText } from '../lib/map-public-main'
import styles from './achievement-section.module.css'

export function AchievementSection() {
  const { performanceTitle, stats, highlight, performanceBottomText } = useHomeMain()
  const sectionRef = useRef<HTMLElement>(null)
  const prefersReducedMotion = usePrefersReducedMotion()
  const isInView = useIntersectionObserver(sectionRef, {
    threshold: 0.25,
    rootMargin: '0px 0px -8% 0px',
  })
  const [hasStarted, setHasStarted] = useState(false)

  useEffect(() => {
    if (isInView) setHasStarted(true)
  }, [isInView])

  const countEnabled = prefersReducedMotion || hasStarted

  return (
    <section className={styles.section} ref={sectionRef}>
      <div className={styles.inner}>
        <div className={styles.header}>
          <p className={styles.eyebrow}>ACHIEVEMENTS</p>
          <h2 className={styles.title}>{performanceTitle}</h2>
        </div>

        <dl className={styles.statGrid}>
          {stats.flatMap((stat, index) => {
            const nodes = []
            if (index > 0) {
              nodes.push(
                <span
                  className={styles.statDivider}
                  key={`divider-${stat.label}`}
                  aria-hidden="true"
                />
              )
            }
            nodes.push(
              <div className={styles.stat} key={stat.label}>
                <dt className={styles.statLabel}>{stat.label}</dt>
                <dd className={styles.statValue}>
                  <AnimatedStatNumber
                    value={stat.value}
                    className={styles.statNumber}
                    enabled={countEnabled}
                    immediate={prefersReducedMotion}
                  />
                  <span className={styles.statUnit}>{stat.unit}</span>
                </dd>
              </div>
            )
            return nodes
          })}
        </dl>

        {highlight ? (
          <div className={styles.highlight}>
            <p className={styles.highlightLabel}>{highlight.label}</p>
            <p className={styles.highlightValue}>
              <AnimatedStatNumber
                value={highlight.value}
                className={styles.highlightNumber}
                enabled={countEnabled}
                immediate={prefersReducedMotion}
              />
              <span className={styles.highlightUnit}>{highlight.unit}</span>
            </p>
          </div>
        ) : null}

        {performanceBottomText && performanceBottomText !== DESIGNED_PERFORMANCE_BOTTOM_TEXT ? (
          <p className={`${styles.closing} ${styles.closingRemote}`}>
            {splitPerformanceBottomText(performanceBottomText).map(part =>
              part.emphasized ? <strong key={part.text}>{part.text}</strong> : part.text
            )}
          </p>
        ) : (
          <p className={styles.closing}>
            학생들이 <strong>스스로 미래를 설계</strong>하도록
            <br />
            전국 200여개 지역의 <strong>JA 네트워크가 함께</strong>합니다
          </p>
        )}
      </div>
    </section>
  )
}
