import { useEffect, useRef } from 'react'
import gsap from 'gsap'

type FallingPetalsProps = {
  count?: number
}

/** Soft pink petals — same feel as the opening call screen, page-wide */
export function FallingPetals({ count = 16 }: FallingPetalsProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const petals = root.querySelectorAll('.falling-petal')
    if (!petals.length) return

    const tweens = [...petals].map((petal, i) =>
      gsap.fromTo(
        petal,
        {
          y: gsap.utils.random(-80, -20),
          x: 0,
          rotation: gsap.utils.random(-40, 40),
          opacity: gsap.utils.random(0.55, 0.9),
        },
        {
          y: '110vh',
          x: gsap.utils.random(-60, 60),
          rotation: gsap.utils.random(-240, 240),
          duration: gsap.utils.random(8, 14),
          delay: i * 0.22,
          repeat: -1,
          ease: 'none',
        },
      ),
    )

    const onVis = () => {
      tweens.forEach((t) => (document.hidden ? t.pause() : t.resume()))
    }
    document.addEventListener('visibilitychange', onVis)

    return () => {
      document.removeEventListener('visibilitychange', onVis)
      tweens.forEach((t) => t.kill())
    }
  }, [count])

  return (
    <div className="falling-petals" ref={rootRef} aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className={`falling-petal falling-petal--${(i % 3) + 1}`}
          style={{ left: `${3 + ((i * 6.1) % 94)}%` }}
        />
      ))}
    </div>
  )
}
